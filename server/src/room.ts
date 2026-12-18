import { randomBytes, randomInt, randomUUID } from 'node:crypto';
import {
  applyAction, candleOut, cleanChat, MAX_CHAT_LINES, STEPS, CODE_LENGTH, CODE_LETTERS, MAX_PLAYERS, newCake, recordEdit, undoLast,
  type Bake, type BakeChange, type BakeState, type CakeAction, type CandleStyle, type ChatLine, type Keepsake, type SharedView, type View, type Edit, type FlagAction, type PhaseMove, type PlayerColor,
  type RoomInfo, type RoomPlayer,
} from '@sweet/shared';

/** A player plus what only the server knows about them. */
export interface Seated extends RoomPlayer {
  /** Lets their browser take the seat back after a reload or a dropped connection. */
  token: string;
  lastN: number;
}

const HISTORY = 400;
const starting: PlayerColor[] = ['pink', 'mint'];

export const newCode = (): string =>
  Array.from({ length: CODE_LENGTH }, () => CODE_LETTERS[randomInt(CODE_LETTERS.length)]).join('');

const newBake = (): Bake => ({ cake: newCake(randomInt(1e6)), flags: [] });

/** One shared kitchen. Knows the rules but nothing about sockets. */
export class Room {
  readonly code: string;
  /** When the last player went away, or null while someone is here. */
  emptySince: number | null = null;
  private players: Seated[] = [];
  private phase: RoomInfo['phase'] = 'lobby';
  private bakeId: string = randomUUID();
  private bake: Bake = newBake();
  private history: Edit[] = [];
  private reached = 0;
  private step = 0;
  rev = 0;
  view: SharedView | null = null;
  private views = 0;
  /** Seats in a reopened room whose players haven't come back yet, by id. */
  private expected = new Set<string>();
  private candle: CandleStyle = 'numbers';
  private together = false;
  private done: string[] = [];
  private again: string[] = [];
  private blows: Record<string, number> = {};
  /** Kept only while the room is open. */
  chat: ChatLine[] = [];

  constructor(code: string) {
    this.code = code;
  }

  /** Reopen a room from a player's copy, for when this server has restarted since. */
  static reopen({ code, room, cake, flags }: Keepsake): Room {
    const next = new Room(code);
    next.players = room.players.map((p) => ({ ...p, token: '', lastN: 0 }));
    next.expected = new Set(room.players.map((p) => p.id));
    next.phase = room.phase;
    next.step = room.step;
    next.bakeId = room.bakeId;
    next.reached = room.reached;
    next.candle = room.candle;
    next.together = room.together;
    next.bake = { cake, flags };
    return next;
  }

  /** Give a returning player their seat in a reopened room. Only the two who were there know the ids. */
  reclaim(id: string): Seated | null {
    const player = this.player(id);
    if (!player || !this.expected.delete(id)) return null;
    player.token = randomBytes(18).toString('base64url');
    player.connected = true;
    this.emptySince = null;
    return player;
  }

  get info(): RoomInfo {
    const { code, phase, step: at, bakeId, reached, candle, together, done, again, blows } = this;
    const players = this.players.map(({ id, name, color, ready, connected, step }) => ({ id, name, color, ready, connected, step }));
    return { code, players, phase, step: at, bakeId, reached, candle, together, done, again, blows };
  }

  get state(): BakeState {
    return { ...this.bake, rev: this.rev, undos: this.undos };
  }

  get tiers(): number {
    return this.bake.cake.tiers.length;
  }

  get size(): number {
    return this.players.length;
  }

  private get undos(): Record<string, number> {
    return Object.fromEntries(this.players.map((p) => [p.id, this.history.filter((h) => h.playerId === p.id).length]));
  }

  player(id: string): Seated | undefined {
    return this.players.find((p) => p.id === id);
  }

  /** Take an open seat, or one whose player has gone away. Null when the room is full. */
  join(name: string): Seated | null {
    const token = randomBytes(18).toString('base64url');
    if (this.players.length >= MAX_PLAYERS) {
      const away = this.players.find((p) => !p.connected);
      if (!away) return null;
      this.expected.delete(away.id);
      Object.assign(away, { name, token, connected: true });
      // Whoever takes over a seat doesn't get to read what was said before.
      this.chat = [];
      this.emptySince = null;
      return away;
    }
    const color = starting.find((c) => !this.players.some((p) => p.color === c))!;
    const player: Seated = { id: randomUUID(), name, color, ready: false, connected: true, step: this.step, token, lastN: 0 };
    this.players.push(player);
    this.emptySince = null;
    return player;
  }

  resume(token: string): Seated | null {
    const player = token ? this.players.find((p) => p.token === token) : undefined;
    if (!player) return null;
    player.connected = true;
    this.emptySince = null;
    return player;
  }

  /** The connection dropped. Their seat and their work stay. */
  away(id: string, now: number): void {
    const player = this.player(id);
    if (!player) return;
    player.connected = false;
    if (this.phase === 'lobby') player.ready = false;
    if (!this.players.some((p) => p.connected)) this.emptySince = now;
  }

  /** They chose to go. In the lobby that frees the seat; later on their work stays on the cake. */
  leave(id: string, now: number): void {
    this.away(id, now);
    if (this.phase === 'lobby') this.players = this.players.filter((p) => p.id !== id);
    else this.player(id)!.token = '';
  }

  setColor(id: string, color: PlayerColor): void {
    const player = this.player(id);
    if (!player || this.phase !== 'lobby' || this.players.some((p) => p.color === color)) return;
    player.color = color;
    player.ready = false;
  }

  /** Baking starts once everyone is here and ready. */
  setReady(id: string, ready: boolean): void {
    const player = this.player(id);
    if (!player || this.phase !== 'lobby') return;
    player.ready = ready;
    if (this.players.length === MAX_PLAYERS && this.players.every((p) => p.ready && p.connected)) this.phase = 'build';
  }

  /** Moves both players, so they're always looking at the same thing. */
  setStep(id: string, step: number): void {
    if (!this.player(id) || this.phase !== 'build') return;
    if (step !== this.step) {
      // There's more to do after all, so nobody is finished.
      this.done = [];
      this.view = null;
    }
    this.step = step;
    for (const p of this.players) p.step = step;
    this.reached = Math.max(this.reached, step);
  }

  setView(id: string, view: View): SharedView | null {
    if (!this.player(id) || this.phase === 'lobby') return null;
    this.view = { ...view, by: id, seq: ++this.views };
    return this.view;
  }

  /** Apply one change. Null when the rules don't allow it or it changes nothing. */
  change(id: string, n: number, action: CakeAction | FlagAction | null): BakeChange | null {
    if (!action) return null;
    const change = this.edit(id, n, action.type, (bake) => applyAction(bake, action, id));
    // A ready-made cake has something to show on every step.
    if (change && action.type === 'surprise') this.reached = Math.max(this.reached, STEPS.indexOf('toppings'));
    return change;
  }

  undo(id: string, n: number): BakeChange | null {
    if (this.phase !== 'build') return null;
    const { cake, flags, history } = undoLast(this.bake, this.history, id);
    const change = this.edit(id, n, 'undo', () => ({ cake, flags }));
    this.history = history;
    return change && { ...change, undos: this.undos };
  }

  private edit(id: string, n: number, kind: BakeChange['kind'], apply: (bake: Bake) => Bake): BakeChange | null {
    if (this.phase !== 'build' || !this.player(id)) return null;
    const after = apply(this.bake);
    const edit = recordEdit(id, this.bake, after);
    if (!edit.changes.length) return null;
    this.bake = after;
    this.history = [...this.history, edit].slice(-HISTORY);
    return { by: id, n, rev: ++this.rev, kind, changes: edit.changes.map((c) => ({ key: c.key, after: c.after })), undos: this.undos };
  }

  /** True when it started a new cake, which everyone needs sent in full. */
  move(id: string, to: PhaseMove): boolean {
    if (!this.player(id)) return false;
    const adding = (list: string[]) => [...new Set([...list, id])];
    const without = (list: string[]) => list.filter((x) => x !== id);
    if (this.phase === 'build') {
      if (to === 'done') this.done = adding(this.done);
      if (to === 'not-done') this.done = without(this.done);
      if (to === 'done' && this.everyone(this.done)) this.toWish();
      return false;
    }
    if (this.phase === 'lobby') return false;
    if (to === 'back') {
      this.view = null;
      this.phase = 'build';
      this.done = [];
      this.again = [];
      return false;
    }
    if (this.phase !== 'celebrate') return false;
    if (to === 'relight') this.toWish();
    if (to === 'not-again') this.again = without(this.again);
    if (to !== 'again') return false;
    this.again = adding(this.again);
    if (!this.everyone(this.again)) return false;
    this.startOver();
    return true;
  }

  private everyone(list: string[]): boolean {
    return this.players.filter((p) => p.connected).every((p) => list.includes(p.id));
  }

  private toWish(): void {
    this.phase = 'wish';
    this.view = null;
    this.blows = {};
    this.again = [];
  }

  private startOver(): void {
    this.phase = 'build';
    this.bakeId = randomUUID();
    this.bake = newBake();
    this.history = [];
    this.reached = 0;
    this.step = 0;
    this.view = null;
    this.rev++;
    this.done = [];
    this.again = [];
    this.blows = {};
    for (const p of this.players) p.step = 0;
  }

  setCandle(candle: CandleStyle): void {
    if (this.phase === 'wish') this.candle = candle;
  }

  setTogether(together: boolean): void {
    if (this.phase !== 'wish') return;
    this.together = together;
    this.blows = {};
  }

  say(id: string, text: string, now: number): ChatLine | null {
    const player = this.player(id);
    const said = cleanChat(text);
    if (!player || !said) return null;
    const line: ChatLine = { id: randomUUID(), by: id, name: player.name, text: said, at: now };
    this.chat = [...this.chat, line].slice(-MAX_CHAT_LINES);
    return line;
  }

  blow(id: string, now: number): void {
    if (this.phase !== 'wish' || !this.player(id)) return;
    this.blows = { ...this.blows, [id]: now };
    const here = this.players.filter((p) => p.connected).map((p) => p.id);
    if (candleOut(this.blows, here, this.together, now)) this.phase = 'celebrate';
  }
}
