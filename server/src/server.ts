import type { Server as HttpServer } from 'node:http';
import { Server, type Socket } from 'socket.io';
import {
  cleanCode, CODE_LENGTH, cleanName, MAX_CHAT, parseAnchor, parseCakeAction, parseCandle, parseColor, parseFlagAction, parseKeepsake, parseMove, parseView, isId, parseReaction, parseStep,
  type Checkup, type ClientEvents, type SeatReply, type ServerEvents,
} from '@sweet/shared';
import { newCode, Room, type Seated } from './room';

const MAX_ROOMS = 2000;
/** How long an abandoned room waits for someone to come back. */
const KEEP_MS = 30 * 60_000;

/** Addresses allowed to connect, from a comma-separated list. Browsers leave out the path, so it's dropped here too. */
export const parseOrigins = (list: string): string[] =>
  list.split(',').map((o) => o.trim()).filter(Boolean).map((o) => (URL.canParse(o) ? new URL(o).origin : o));

/** Allows bursts of `size`, refilling at `perSecond`. */
function bucket(size: number, perSecond: number) {
  let left = size;
  let last = Date.now();
  return (): boolean => {
    const now = Date.now();
    left = Math.min(size, left + ((now - last) / 1000) * perSecond);
    last = now;
    if (left < 1) return false;
    left--;
    return true;
  };
}

type Connection = Socket<ClientEvents, ServerEvents>;
interface Place { room: Room; id: string }

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const short = (v: unknown, max: number): string => (typeof v === 'string' && v.length <= max ? v : '');

/** Adds the game to an HTTP server. The server holds the one true copy of every cake. */
export function startGame(http: HttpServer, origin: string[]) {
  const io = new Server<ClientEvents, ServerEvents>(http, {
    cors: { origin }, maxHttpBufferSize: 100_000, pingInterval: 10_000, pingTimeout: 8_000,
  });
  const rooms = new Map<string, Room>();
  /** The live connection for each player id. */
  const live = new Map<string, Connection>();

  const sweep = setInterval(() => {
    const old = Date.now() - KEEP_MS;
    for (const [code, room] of rooms) if (room.emptySince !== null && room.emptySince < old) rooms.delete(code);
  }, 60_000);
  sweep.unref();

  io.on('connection', (socket: Connection) => {
    let place: Place | null = null;
    const enough = bucket(150, 60);
    const knock = bucket(12, 0.5);
    const chatty = bucket(8, 1);
    const cheering = bucket(12, 5);
    // Bursts are fine: a slow line delivers a second's worth of movement at once, and the last one matters most.
    const moving = bucket(80, 45);

    const tell = (room: Room) => io.to(room.code).emit('room:state', room.info);

    /** Runs a handler for a seated player, ignoring floods and anything that breaks. */
    const seated = <A extends unknown[]>(handle: (place: Place, ...args: A) => void) => (...args: A): void => {
      if (!place || !enough()) return;
      try {
        handle(place, ...args);
      } catch (e) {
        console.error('A message could not be handled:', e);
      }
    };

    const stepOut = (chosen: boolean) => {
      if (!place) return;
      const { room, id } = place;
      place = null;
      void socket.leave(room.code);
      // Another tab may have taken this seat already.
      if (live.get(id) !== socket) return;
      live.delete(id);
      if (chosen) room.leave(id, Date.now());
      else room.away(id, Date.now());
      if (room.size) tell(room);
      else rooms.delete(room.code);
    };

    const seat = (room: Room, player: Seated | null): SeatReply => {
      if (!player) return { ok: false, error: 'full' };
      if (place?.id !== player.id) stepOut(true);
      const before = live.get(player.id);
      live.set(player.id, socket);
      if (before && before !== socket) {
        before.emit('room:replaced');
        before.disconnect();
      }
      place = { room, id: player.id };
      void socket.join(room.code);
      socket.to(room.code).emit('room:state', room.info);
      return { ok: true, you: player.id, token: player.token, lastN: player.lastN, room: room.info, bake: room.state, chat: room.chat, view: room.view };
    };

    /** Wraps a request that ends with a seat, or a reason why not. */
    const ask = (answer: (ask: Record<string, unknown>) => SeatReply) => (request: unknown, reply: unknown): void => {
      if (typeof reply !== 'function') return;
      const send = reply as (r: SeatReply) => void;
      if (!knock()) return send({ ok: false, error: 'slow-down' });
      try {
        send(answer(isObject(request) ? request : {}));
      } catch (e) {
        console.error('A request could not be answered:', e);
        send({ ok: false, error: 'busy' });
      }
    };

    socket.on('room:create', ask((q) => {
      const name = cleanName(short(q.name, 200));
      if (!name) return { ok: false, error: 'name' };
      if (rooms.size >= MAX_ROOMS) return { ok: false, error: 'busy' };
      let code = newCode();
      while (rooms.has(code)) code = newCode();
      const room = new Room(code);
      rooms.set(code, room);
      return seat(room, room.join(name));
    }));
    socket.on('room:join', ask((q) => {
      const name = cleanName(short(q.name, 200));
      if (!name) return { ok: false, error: 'name' };
      const room = rooms.get(cleanCode(short(q.code, 20)));
      return room ? seat(room, room.join(name)) : { ok: false, error: 'not-found' };
    }));
    socket.on('room:resume', ask((q) => {
      const room = rooms.get(cleanCode(short(q.code, 20)));
      const player = room?.resume(short(q.token, 64));
      return room && player ? seat(room, player) : { ok: false, error: 'gone' };
    }));
    socket.on('room:restore', ask((q) => {
      const kept = parseKeepsake(q);
      if (!kept || kept.code.length !== CODE_LENGTH) return { ok: false, error: 'gone' };
      let room = rooms.get(kept.code);
      if (!room) {
        if (rooms.size >= MAX_ROOMS) return { ok: false, error: 'busy' };
        room = Room.reopen(kept);
        rooms.set(kept.code, room);
      }
      const player = room.reclaim(kept.you);
      return player ? seat(room, player) : { ok: false, error: 'gone' };
    }));
    socket.on('room:check', (rev: unknown, reply: unknown) => {
      if (typeof reply !== 'function') return;
      const player = place?.room.player(place.id);
      const { room } = place ?? {};
      const answer: Checkup | null = room && player && enough()
        ? { rev: room.rev, lastN: player.lastN, room: room.info, view: room.view, bake: rev === room.rev ? null : room.state } : null;
      (reply as (c: Checkup | null) => void)(answer);
    });
    socket.on('view', seated(({ room, id }, v: unknown) => {
      const view = parseView(v);
      const shared = view && room.setView(id, view);
      if (shared) socket.to(room.code).emit('view', shared);
    }));
    socket.on('look', seated(({ room }, v: unknown) => {
      if (v === null || isId(v)) socket.to(room.code).emit('look', v);
    }));
    socket.on('room:leave', () => stepOut(true));
    socket.on('disconnect', () => stepOut(false));

    /** A handler that updates the room and then tells everyone. */
    const update = (apply: (place: Place, value: unknown) => void) => seated((at: Place, value?: unknown) => {
      apply(at, value);
      tell(at.room);
    });
    socket.on('player:color', update(({ room, id }, v) => {
      const color = parseColor(v);
      if (color) room.setColor(id, color);
    }));
    socket.on('player:ready', update(({ room, id }, v) => room.setReady(id, v === true)));
    socket.on('player:step', update(({ room, id }, v) => {
      const step = parseStep(v);
      if (step !== null) room.setStep(id, step);
    }));
    socket.on('candle:style', update(({ room }, v) => {
      const candle = parseCandle(v);
      if (candle) room.setCandle(candle);
    }));
    socket.on('candle:together', update(({ room }, v) => room.setTogether(v === true)));
    socket.on('candle:blow', update(({ room, id }) => room.blow(id, Date.now())));
    socket.on('phase:advance', update(({ room, id }, v) => {
      const to = parseMove(v);
      if (to && room.move(id, to)) io.to(room.code).emit('bake:reset', room.state);
    }));

    /** Each change is dealt with once, even if it's sent again after a reconnect. */
    const change = (make: (place: Place, action: unknown, n: number) => ReturnType<Room['change']>) =>
      (n: unknown, action?: unknown): void => {
        const player = place?.room.player(place.id);
        if (!place || !player || typeof n !== 'number' || !Number.isSafeInteger(n) || n <= player.lastN) return;
        player.lastN = n;
        let made: ReturnType<Room['change']> = null;
        try {
          // A flood is refused rather than ignored, so the sender's cake goes back to matching.
          if (enough()) made = make(place, action, n);
        } catch (e) {
          console.error('A change could not be made:', e);
        }
        if (made) io.to(place.room.code).emit('bake:changed', made);
        else socket.emit('bake:refused', n);
      };
    socket.on('cake:update', change(({ room, id }, action, n) => room.change(id, n, parseCakeAction(action, room.tiers, id))));
    for (const event of ['flag:add', 'flag:move', 'flag:edit', 'flag:remove'] as const) {
      socket.on(event, change(({ room, id }, action, n) => {
        const parsed = parseFlagAction(action, room.tiers, room.player(id)!);
        return room.change(id, n, parsed?.type === event ? parsed : null);
      }));
    }
    socket.on('bake:undo', change(({ room, id }, _, n) => room.undo(id, n)));

    socket.on('react', (v: unknown) => {
      const reaction = parseReaction(v);
      if (place && reaction && cheering()) socket.to(place.room.code).emit('react', { by: place.id, reaction });
    });
    socket.on('chat:say', (text: unknown, heard: unknown) => {
      const line = place && chatty() ? place.room.say(place.id, short(text, MAX_CHAT * 8), Date.now()) : null;
      if (place && line) io.to(place.room.code).emit('chat:line', line);
      if (typeof heard === 'function') (heard as (ok: boolean) => void)(line !== null);
    });

    socket.on('pointer', (v: unknown) => {
      if (!place || !moving()) return;
      const anchor = parseAnchor(v, place.room.tiers);
      socket.to(place.room.code).emit('pointer', { by: place.id, anchor });
    });
  });

  return { io, rooms, stop: () => { clearInterval(sweep); return io.close(); } };
}
