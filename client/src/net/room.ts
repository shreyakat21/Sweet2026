import { io, type Socket } from 'socket.io-client';
import { create } from 'zustand';
import {
  cleanCode, createMirror, POINTER_MS, STEPS,
  type Anchor, type ClientEvents, type Reaction, type Mirror, type Pending, type PlayerColor, type Seat, type SeatError, type SeatReply, type ServerEvents,
} from '@sweet/shared';
import { setWire, useGame, type Wire } from '../store/game';
import { useSocial } from '../store/social';

/** Same address as the page unless the server lives somewhere else. */
const SERVER = (import.meta.env.VITE_SERVER_URL as string | undefined) || undefined;
/** False on a files-only host that hasn't been given a game server, where only solo baking works. */
export const canShare = SERVER !== undefined || import.meta.env.VITE_FILES_ONLY !== 'true';
const SEAT = 'sweet2026-seat';

interface Link {
  status: 'off' | 'connecting' | 'on' | 'lost';
  /** Something the player should know, in words. */
  notice: string | null;
}
export const useLink = create<Link>(() => ({ status: 'off', notice: null }));

const reasons: Record<SeatError, string> = {
  'not-found': "We can't find that kitchen. Check the code with your buddy.",
  full: 'That kitchen already has two bakers.',
  name: 'Add your name first, so your buddy knows who you are.',
  gone: 'That kitchen has closed.',
  'slow-down': 'That was a lot of tries. Wait a few seconds, then try again.',
  busy: 'The bakery is packed right now. Try again in a minute.',
};
const WAKING = 'Waking up the bakery. This can take a minute…';
/** Free hosts put a quiet server to sleep, and it needs most of a minute to come back. */
const PATIENCE_MS = SERVER ? 75_000 : 8000;
const UNREACHABLE = "We can't reach the bakery right now. Check your internet, or play solo.";

// Kept per tab, so two tabs can be two players and a reload takes the same seat back.
const keepSeat = (seat: { code: string; token: string } | null) => {
  try {
    if (seat) sessionStorage.setItem(SEAT, JSON.stringify(seat));
    else sessionStorage.removeItem(SEAT);
  } catch { /* private window */ }
};
const keptSeat = (): { code: string; token: string } | null => {
  try {
    const seat = JSON.parse(sessionStorage.getItem(SEAT) ?? 'null') as { code: string; token: string } | null;
    return seat && typeof seat.code === 'string' && typeof seat.token === 'string' ? seat : null;
  } catch { return null; }
};

let socket: Socket<ServerEvents, ClientEvents> | null = null;
let mine: { code: string; token: string } | null = null;
let mirror: Mirror | null = null;
/** True between taking a seat and losing the connection. Changes made outside that wait for the next seat. */
let seated = false;

/** The other player's spot on the cake. `poke` goes up each time they add something. */
export const buddy: { anchor: Anchor | null; at: number; poke: number } = { anchor: null, at: 0, poke: 0 };

function send({ n, action }: Pending) {
  if (!seated || !socket) return;
  if (action.type === 'undo') socket.emit('bake:undo', n);
  else if (action.type === 'flag:add' || action.type === 'flag:move' || action.type === 'flag:edit' || action.type === 'flag:remove') socket.emit(action.type, n, action);
  else socket.emit('cake:update', n, action);
}

const wire: Wire = {
  change: (action) => {
    const op = mirror?.make(action);
    if (!op) return null;
    send(op);
    return op.after;
  },
  undo: () => {
    const op = mirror?.make({ type: 'undo' });
    if (op) send(op);
  },
  move: (to) => { if (seated) socket?.emit('phase:advance', to); },
  step: (step) => { if (seated) socket?.emit('player:step', step); },
  candle: (candle) => { if (seated) socket?.emit('candle:style', candle); },
  together: (together) => { if (seated) socket?.emit('candle:together', together); },
  blow: () => { if (seated) socket?.emit('candle:blow'); },
};

function show() {
  if (mirror) useGame.getState().showBake(mirror.view);
}

function takeSeat(seat: Seat) {
  const returning = mirror !== null;
  mine = { code: seat.room.code, token: seat.token };
  keepSeat(mine);
  mirror ??= createMirror(seat.you, seat.bake, seat.lastN);
  const unheard = mirror.catchUp({ cake: seat.bake.cake, flags: seat.bake.flags }, seat.lastN);
  seated = true;
  setWire(wire);
  useLink.setState({ status: 'on', notice: null });
  // A server that hasn't been updated yet sends no chat.
  useSocial.getState().catchUp(seat.chat ?? [], returning);
  useGame.getState().enterRoom(seat.you, seat.room, seat.bake.undos, !returning);
  show();
  unheard.forEach(send);
  if (returning) wire.step(STEPS.indexOf(useGame.getState().step));
}

/** Forget the seat. The cake stays on the table when the kitchen closed by itself. */
function giveUp(notice: string | null, keepCake: boolean) {
  seated = false;
  mine = null;
  mirror = null;
  buddy.anchor = null;
  keepSeat(null);
  setWire(null);
  socket?.disconnect();
  useSocial.getState().clear();
  useGame.getState().leaveRoom(keepCake);
  useLink.setState({ status: 'off', notice });
}

function resume() {
  if (!mine || !socket) return;
  socket.timeout(8000).emit('room:resume', mine, (late: Error | null, reply?: SeatReply) => {
    if (!mine) return;
    if (reply?.ok) takeSeat(reply);
    else if (late || (reply && reply.error !== 'gone')) setTimeout(resume, 3000);
    else giveUp(useGame.getState().room && useGame.getState().room?.phase !== 'lobby'
      ? 'The shared kitchen closed, but your cake is still here.' : reasons.gone, true);
  });
}

function open(): Socket<ServerEvents, ClientEvents> {
  if (socket) return socket;
  const options = { autoConnect: false, reconnectionDelayMax: 4000 };
  const s: Socket<ServerEvents, ClientEvents> = SERVER ? io(SERVER, options) : io(options);
  s.on('connect', resume);
  s.on('disconnect', () => {
    seated = false;
    buddy.anchor = null;
    if (mine) useLink.setState({ status: 'lost' });
  });
  s.on('room:state', (room) => {
    if (room.players.some((p) => !p.connected)) buddy.anchor = null;
    useGame.getState().hearRoom(room);
  });
  s.on('room:replaced', () => giveUp('This seat was opened in another tab, so this one stepped aside.', false));
  s.on('bake:changed', (change) => {
    if (!mirror) return;
    mirror.accept(change);
    show();
    const game = useGame.getState();
    game.hearChange(change);
    if (change.by !== game.me.id) buddy.poke++;
  });
  s.on('bake:refused', (n) => {
    mirror?.refuse(n);
    show();
  });
  s.on('bake:reset', (bake) => {
    mirror?.reset({ cake: bake.cake, flags: bake.flags });
    show();
  });
  s.on('pointer', ({ anchor }) => {
    buddy.anchor = anchor;
    buddy.at = performance.now();
  });
  s.on('chat:line', (line) => useSocial.getState().hear(line, line.by === useGame.getState().me.id));
  s.on('react', ({ by, reaction }) => useSocial.getState().float(by, reaction));
  socket = s;
  return s;
}

/** Goes up with each request, so one that was given up on can't seat anybody later. */
let asking = 0;

/** Stop waiting for a seat, for players who picked something else meanwhile. */
export function stopAsking(): void {
  if (useLink.getState().status !== 'connecting') return;
  asking++;
  socket?.disconnect();
  useLink.setState({ status: 'off', notice: null });
}

/** Nudge a sleeping server awake while the player is still typing their name. */
export function wakeServer(): void {
  if (SERVER) fetch(new URL('/health', SERVER), { mode: 'no-cors' }).catch(() => { /* asking for a seat will say what's wrong */ });
}

/** Connect if needed, then ask for a seat. */
async function request(ask: (s: Socket<ServerEvents, ClientEvents>, reply: (late: Error | null, r?: SeatReply) => void) => void) {
  if (useLink.getState().status === 'connecting') return;
  useLink.setState({ status: 'connecting', notice: null });
  const me = ++asking;
  const slow = setTimeout(() => { if (asking === me) useLink.setState({ notice: WAKING }); }, 5000);
  const s = open();
  try {
    if (!s.connected) {
      await new Promise<void>((done, fail) => {
        const timer = setTimeout(() => finish(() => fail(new Error('timed out'))), PATIENCE_MS);
        const finish = (then: () => void) => {
          clearTimeout(timer);
          s.off('connect', good);
          s.off('connect_error', bad);
          then();
        };
        const good = () => finish(done);
        // A server that's waking up refuses a few times first.
        const bad = (e: Error) => { if (!SERVER || !navigator.onLine) finish(() => fail(e)); };
        s.on('connect', good);
        s.on('connect_error', bad);
        s.connect();
      });
    }
    const reply = await new Promise<SeatReply>((done, fail) => ask(s, (late, r) => (late || !r ? fail(late ?? new Error('no reply')) : done(r))));
    if (asking !== me) return;
    if (reply.ok) takeSeat(reply);
    else useLink.setState({ status: 'off', notice: reasons[reply.error] });
  } catch (e) {
    if (asking !== me) return;
    console.warn('No seat:', e);
    s.disconnect();
    useLink.setState({ status: 'off', notice: UNREACHABLE });
  } finally {
    clearTimeout(slow);
  }
}

export const createRoom = (name: string) => request((s, reply) => s.timeout(8000).emit('room:create', { name }, reply));
export const joinRoom = (code: string, name: string) => request((s, reply) => s.timeout(8000).emit('room:join', { code: cleanCode(code), name }, reply));
export const setColor = (color: PlayerColor): void => { if (seated) socket?.emit('player:color', color); };
export const setReady = (ready: boolean): void => { if (seated) socket?.emit('player:ready', ready); };

export function leaveRoom(): void {
  if (seated) socket?.emit('room:leave');
  giveUp(null, false);
}

export function react(reaction: Reaction): void {
  if (!seated) return;
  socket?.emit('react', reaction);
  useSocial.getState().float(useGame.getState().me.id, reaction);
}

/** True once the server has passed the message on. */
export function say(text: string): Promise<boolean> {
  return new Promise((done) => {
    if (!seated || !socket) return done(false);
    socket.timeout(5000).emit('chat:say', text, (late: Error | null, ok?: boolean) => done(!late && ok === true));
  });
}

let sentAt = 0;
let later = 0;
/** Show the other player where this one is pointing, about 20 times a second. */
export function pointAt(anchor: Anchor | null): void {
  if (!seated || !socket) return;
  clearTimeout(later);
  const wait = anchor ? sentAt + POINTER_MS - performance.now() : 0;
  const go = () => {
    sentAt = performance.now();
    if (seated) socket?.emit('pointer', anchor);
  };
  // The last move always gets sent, so the bag stops where the pointer did.
  if (wait <= 0) go();
  else later = window.setTimeout(go, wait);
}

/** Take the same seat back after a reload. True when there was one. */
export function returnToSeat(): boolean {
  const seat = keptSeat();
  if (!seat || mine) return mine !== null;
  mine = seat;
  useLink.setState({ status: 'lost', notice: null });
  open().connect();
  return true;
}

/** Room code from an invite link, kept after the # so it's never sent to a web server. Links to finished cakes have an = in them. */
export const invitedTo = (): string => (location.hash.includes('=') ? '' : cleanCode(location.hash.slice(1)));
export const inviteLink = (code: string): string => `${location.origin}${location.pathname}#${code}`;

// A hot-swapped copy of this file would open a second connection, so start over instead.
if (import.meta.hot) import.meta.hot.accept(() => location.reload());
