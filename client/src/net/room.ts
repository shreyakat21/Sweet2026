import { io, type Socket } from 'socket.io-client';
import { create } from 'zustand';
import {
  cleanCode, createMirror, POINTER_MS,
  type Anchor, type ClientEvents, type Reaction, type Mirror, type Pending, type PlayerColor, type SharedView, type View, type Checkup, type Keepsake, type Seat, type SeatError, type SeatReply, type ServerEvents,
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
let me = '';
/** Last change seen from the server. Null while it's too old to count them. */
let rev: number | null = null;
/** True between taking a seat and losing the connection. Changes made outside that wait for the next seat. */
let seated = false;

/** The other player's spot on the cake. `poke` goes up each time they add something. */
export const buddy: { anchor: Anchor | null; poke: number } = { anchor: null, poke: 0 };

/** Where the other player last turned the camera. The rig follows whenever `seq` changes. */
export const theirView: { now: SharedView | null } = { now: null };
const seeView = (view: SharedView | null) => {
  if (view && view.by !== me && view.seq !== theirView.now?.seq) theirView.now = view;
};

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
  // A different seat means a different player, whose old unsent changes don't belong here.
  if (me !== seat.you) mirror = null;
  me = seat.you;
  const returning = mirror !== null;
  mine = { code: seat.room.code, token: seat.token };
  keepSeat(mine);
  mirror ??= createMirror(seat.you, seat.bake, seat.lastN);
  const unheard = mirror.catchUp({ cake: seat.bake.cake, flags: seat.bake.flags }, seat.lastN);
  rev = seat.bake.rev ?? null;
  seated = true;
  setWire(wire);
  useLink.setState({ status: 'on', notice: null });
  // A server that hasn't been updated yet sends no chat.
  useSocial.getState().catchUp(seat.chat ?? [], returning);
  useGame.getState().enterRoom(seat.you, seat.room, seat.bake.undos, !returning);
  show();
  unheard.forEach(send);
  theirView.now = null;
  seeView(seat.view ?? null);
}

/** Forget the seat. The cake stays on the table when the kitchen closed by itself. */
function giveUp(notice: string | null, keepCake: boolean) {
  seated = false;
  mine = null;
  mirror = null;
  me = '';
  rev = null;
  buddy.anchor = null;
  theirView.now = null;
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
    else if (late || (reply && reply.error !== 'gone')) again();
    else reopen();
  });
}
/** One more try soon, unless the connection drops first, which brings its own. */
function again() {
  const s = socket;
  setTimeout(() => { if (s?.connected && !seated) resume(); }, 1500);
}

/** The server forgot this room, most likely because it restarted. Hand it our copy so baking carries on. */
function reopen() {
  const { room } = useGame.getState();
  const bake = mirror?.view;
  if (!room || !bake || room.phase === 'lobby' || !socket) {
    return giveUp(room && room.phase !== 'lobby' ? 'The shared kitchen closed, but your cake is still here.' : reasons.gone, true);
  }
  const { players, phase, step, bakeId, reached, candle, together, code } = room;
  const kept: Keepsake = { code, you: me, room: { players, phase, step, bakeId, reached, candle, together }, cake: bake.cake, flags: bake.flags };
  socket.timeout(8000).emit('room:restore', kept, (late: Error | null, reply?: SeatReply) => {
    if (!mine) return;
    if (reply?.ok) takeSeat(reply);
    else if (late || (reply && reply.error !== 'gone')) again();
    else giveUp('The shared kitchen closed, but your cake is still here.', true);
  });
}

const CHECK_MS = 2000;
let checking = false;
/** Ask whether anything was missed, and take the server's copy if so. A line that's gone quiet gets replaced. */
function checkUp() {
  if (!mine || !socket) return;
  if (!socket.connected) return void socket.connect();
  if (!seated || rev === null || checking) return;
  checking = true;
  const s = socket;
  const asked = me;
  s.timeout(2500).emit('room:check', rev, (late: Error | null, news?: Checkup | null) => {
    checking = false;
    if (!seated || me !== asked || !mirror) return;
    if (late) {
      s.disconnect().connect();
      return;
    }
    if (!news) return;
    if (news.bake && news.rev !== rev) {
      mirror.catchUp({ cake: news.bake.cake, flags: news.bake.flags }, news.lastN);
      rev = news.rev;
    } else mirror.heard(news.lastN);
    useGame.getState().hearRoom(news.room);
    show();
    if (!news.view) theirView.now = null;
    seeView(news.view);
  });
}
setInterval(checkUp, CHECK_MS);
// Phones and laptops wake up with a dead connection that still looks alive.
for (const event of ['online', 'focus', 'pageshow']) window.addEventListener(event, checkUp);
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkUp(); });

function open(): Socket<ServerEvents, ClientEvents> {
  if (socket) return socket;
  const options = { autoConnect: false, reconnectionDelay: 300, reconnectionDelayMax: 1500 };
  const s: Socket<ServerEvents, ClientEvents> = SERVER ? io(SERVER, options) : io(options);
  s.on('connect', resume);
  s.on('disconnect', (why) => {
    seated = false;
    checking = false;
    buddy.anchor = null;
    if (!mine) return;
    useLink.setState({ status: 'lost' });
    // The only kind of goodbye that isn't retried automatically.
    if (why === 'io server disconnect') setTimeout(() => { if (mine) s.connect(); }, 300);
  });
  s.on('room:state', (room) => {
    if (room.players.some((p) => !p.connected)) buddy.anchor = null;
    // A new step starts from its own camera angle, so an earlier one no longer counts.
    const was = useGame.getState().room;
    if (was?.step !== room.step || was?.phase !== room.phase) theirView.now = null;
    useGame.getState().hearRoom(room);
  });
  s.on('room:replaced', () => giveUp('This seat was opened in another tab, so this one stepped aside.', false));
  s.on('bake:changed', (change) => {
    if (!mirror) return;
    const missed = rev !== null && change.rev !== rev + 1;
    if (rev !== null) rev = missed ? -1 : change.rev;
    mirror.accept(change);
    show();
    const game = useGame.getState();
    game.hearChange(change);
    if (change.by !== game.me.id) {
      buddy.poke++;
      // Fingers don't hover, so what they just touched says where they are.
      const [only, more] = change.changes;
      const thing = only?.after;
      if (!more && typeof thing === 'object' && thing && 'anchor' in thing) buddy.anchor = thing.anchor as Anchor;
    }
    if (missed) checkUp();
  });
  s.on('bake:refused', (n) => {
    mirror?.refuse(n);
    show();
  });
  s.on('bake:reset', (bake) => {
    mirror?.reset({ cake: bake.cake, flags: bake.flags });
    rev = bake.rev ?? null;
    show();
  });
  s.on('pointer', ({ anchor }) => {
    if (anchor) buddy.anchor = anchor;
  });
  s.on('view', seeView);
  s.on('look', (flag) => {
    const game = useGame.getState();
    if (game.phase !== 'build' || game.card || game.holding || game.moving) return;
    heardLook = flag;
    useGame.setState({ focus: flag });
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

/** Sends at most 20 times a second. The last one always goes, so both screens stop in the same place. */
function steady<T>(emit: (value: T) => void) {
  let sentAt = 0;
  let later = 0;
  return (value: T): void => {
    if (!seated) return;
    clearTimeout(later);
    const go = () => {
      sentAt = performance.now();
      if (seated) emit(value);
    };
    const wait = sentAt + POINTER_MS - performance.now();
    if (wait <= 0) go();
    else later = window.setTimeout(go, wait);
  };
}
/** Show the other player where this one is pointing. */
export const pointAt = steady((anchor: Anchor) => socket?.emit('pointer', anchor));
/** Turn the other player's camera along with this one. */
export const shareView = steady((view: View) => socket?.emit('view', view));

let heardLook: string | null = null;
useGame.subscribe((s, was) => {
  if (s.focus === was.focus || !s.room || s.focus === heardLook) return;
  heardLook = s.focus;
  if (seated) socket?.emit('look', s.focus);
});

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
