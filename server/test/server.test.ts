import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import { io, type Socket } from 'socket.io-client';
import { applyChanges, STEPS, surpriseCake } from '@sweet/shared';
import type { BakeChange, ChatLine, Checkup, SharedView, ClientEvents, RoomInfo, Seat, SeatReply, ServerEvents } from '@sweet/shared';
import { parseOrigins, startGame } from '../src/server';

type Client = Socket<ServerEvents, ClientEvents>;
const http = createServer();
const game = startGame(http, []);
const clients: Client[] = [];
let url = '';

before(async () => {
  await new Promise<void>((done) => http.listen(0, '127.0.0.1', done));
  url = `http://127.0.0.1:${(http.address() as AddressInfo).port}`;
});
after(async () => {
  clients.forEach((c) => c.disconnect());
  await game.stop();
});

const connect = async (): Promise<Client> => {
  const client: Client = io(url, { transports: ['websocket'], forceNew: true, reconnection: false });
  clients.push(client);
  await new Promise<void>((done) => client.once('connect', done));
  return client;
};
const next = <T,>(client: Client, event: keyof ServerEvents, fits: (value: T) => boolean = () => true): Promise<T> =>
  new Promise((done, fail) => {
    const timer = setTimeout(() => fail(new Error(`never heard ${event}`)), 3000);
    const hear = (value: unknown) => {
      if (!fits(value as T)) return;
      clearTimeout(timer);
      client.off(event, hear as never);
      done(value as T);
    };
    client.on(event, hear as never);
  });
const ask = (client: Client, event: 'room:create' | 'room:join' | 'room:resume', q: object): Promise<SeatReply> =>
  new Promise((done) => client.emit(event as 'room:create', q as { name: string }, done));

async function baking() {
  const [a, b] = await Promise.all([connect(), connect()]);
  const seatA = (await ask(a, 'room:create', { name: ' Robin ' })) as Seat;
  const seatB = (await ask(b, 'room:join', { code: seatA.room.code.toLowerCase(), name: 'Sam' })) as Seat;
  const started = next<RoomInfo>(b, 'room:state', (r) => r.phase === 'build');
  a.emit('player:ready', true);
  b.emit('player:ready', true);
  await started;
  return { a, b, seatA, seatB, code: seatA.room.code };
}

test('wrong codes, missing names, and full rooms get a clear answer', async () => {
  const { code } = await baking();
  const c = await connect();
  assert.deepEqual(await ask(c, 'room:join', { code: 'ZZZZ', name: 'Jo' }), { ok: false, error: 'not-found' });
  assert.deepEqual(await ask(c, 'room:join', { code, name: 'Jo' }), { ok: false, error: 'full' });
  assert.deepEqual(await ask(c, 'room:create', { name: '   ' }), { ok: false, error: 'name' });
  assert.deepEqual(await ask(c, 'room:resume', { code, token: 'guess' }), { ok: false, error: 'gone' });
});

test('a change reaches both players, credited to whoever made it', async () => {
  const { a, b, seatA } = await baking();
  const heard = [next<BakeChange>(a, 'bake:changed'), next<BakeChange>(b, 'bake:changed')];
  a.emit('flag:add', 1, {
    type: 'flag:add', flag: { id: 'f1', text: '  Learned   to surf ', color: 'gold' as 'pink', playerId: 'someone-else', anchor: { tier: 0, face: 'top', u: 0.2, v: 0.5 } },
  });
  const [mine, theirs] = await Promise.all(heard);
  assert.deepEqual(mine, theirs);
  assert.deepEqual(mine!.changes[0]!.after, { id: 'f1', text: 'Learned to surf', color: 'pink', playerId: seatA.you, anchor: { tier: 0, face: 'top', u: 0.2, v: 0.5 } });
});

test('nonsense and forged messages are refused, and the server keeps going', async () => {
  const { a, b } = await baking();
  const refused = next<number>(b, 'bake:refused', (n) => n === 4);
  const raw = b as unknown as { emit: (event: string, ...args: unknown[]) => void };
  raw.emit('cake:update', 1, { type: 'plate', plate: 'cardboard' });
  raw.emit('cake:update', 'two', null);
  raw.emit('cake:update', 3, { type: 'topping:add', topping: { id: 't', type: 'cherry', anchor: { tier: 0, face: 'top', u: Number.NaN, v: 1 } } });
  raw.emit('flag:remove', 4, { type: 'flag:add' });
  raw.emit('room:join', null);
  raw.emit('phase:advance', { to: 'celebrate' });
  raw.emit('pointer', { tier: 'x' });
  await refused;
  const heard = next<BakeChange>(a, 'bake:changed');
  b.emit('cake:update', 5, { type: 'plate', plate: 'stand' });
  assert.equal((await heard).n, 5);
});

test('a dropped player gets the cake and their seat back, and nothing counts twice', async () => {
  const { a, b, seatB, code } = await baking();
  const first = next<BakeChange>(a, 'bake:changed');
  b.emit('cake:update', 1, { type: 'plate', plate: 'stand' });
  await first;
  const gone = next<RoomInfo>(a, 'room:state', (r) => !r.players[1]!.connected);
  b.disconnect();
  await gone;
  a.emit('cake:update', 1, { type: 'shape', shape: 'heart' });

  const again = await connect();
  const seat = (await ask(again, 'room:resume', { code, token: seatB.token })) as Seat;
  assert.equal(seat.you, seatB.you);
  assert.equal(seat.lastN, 1);
  assert.deepEqual([seat.bake.cake.plate, seat.bake.cake.shape], ['stand', 'heart']);
  const changes: number[] = [];
  a.on('bake:changed', (c) => { changes.push(c.n); });
  const last = next<BakeChange>(a, 'bake:changed', (c) => c.n === 2);
  again.emit('cake:update', 1, { type: 'plate', plate: 'doily' });
  again.emit('cake:update', 2, { type: 'plate', plate: 'board' });
  await last;
  assert.deepEqual(changes, [2]);
});

test('opening the same seat in a second tab takes over from the first', async () => {
  const { b, seatB, code } = await baking();
  const replaced = next(b, 'room:replaced');
  const tab = await connect();
  const seat = await ask(tab, 'room:resume', { code, token: seatB.token });
  assert.ok(seat.ok);
  await replaced;
  assert.ok(seat.room.players.every((p) => p.connected));
});

test('pointers reach the other player only', async () => {
  const { a, b, seatA } = await baking();
  const anchor = { tier: 0, face: 'side' as const, u: 0.5, v: 0.5 };
  const seen = next<{ by: string; anchor: unknown }>(b, 'pointer');
  a.on('pointer', () => assert.fail('my own pointer came back'));
  a.emit('pointer', anchor);
  assert.deepEqual(await seen, { by: seatA.you, anchor });
});

test('allowed addresses can be pasted with spaces, slashes, and paths', () => {
  assert.deepEqual(parseOrigins(' https://a.example/ ,https://b.example/Sweet2026/,, '), ['https://a.example', 'https://b.example']);
});

const say = (client: Client, text: string) => new Promise<boolean>((done) => client.emit('chat:say', text, done));

test('chat reaches both players in order, tidied, and survives a reload', async () => {
  const { a, b, seatA, seatB, code } = await baking();
  const heard = next<ChatLine>(b, 'chat:line');
  assert.equal(await say(a, '  hi\n  Sam 💗 '), true);
  const line = await heard;
  assert.deepEqual([line.by, line.name, line.text], [seatA.you, 'Robin', 'hi Sam 💗']);
  assert.equal(await say(b, 'hi!'), true);
  assert.equal(await say(b, '   '), false);
  assert.equal(await say(b, 7 as never), false);
  const back = await connect();
  const again = (await ask(back, 'room:resume', { code, token: seatB.token })) as Seat;
  assert.deepEqual(again.chat.map((l) => l.text), ['hi Sam 💗', 'hi!']);
});

test('a flood of messages is turned down', async () => {
  const { a } = await baking();
  const sent = await Promise.all(Array.from({ length: 30 }, (_, i) => say(a, `message ${i}`)));
  assert.ok(sent.filter(Boolean).length < 12);
  assert.equal(sent[0], true);
});

test('someone who takes over a seat cannot read the old chat', async () => {
  const { a, b, code } = await baking();
  await say(a, 'our secret');
  const gone = next<RoomInfo>(a, 'room:state', (r) => r.players.some((p) => !p.connected));
  b.disconnect();
  await gone;
  const seat = (await ask(await connect(), 'room:join', { code, name: 'Jo' })) as Seat;
  assert.deepEqual(seat.chat, []);
});

test('reactions reach the buddy only, and made-up ones go nowhere', async () => {
  const { a, b, seatA } = await baking();
  const echoes: unknown[] = [];
  a.on('react', (r) => echoes.push(r));
  const heard = next<unknown>(b, 'react');
  a.emit('react', 'constructor' as never);
  a.emit('react', 'clap');
  assert.deepEqual(await heard, { by: seatA.you, reaction: 'clap' });
  assert.deepEqual(echoes, []);
});

test('a surprise cake lands whole on both sides and opens every step', async () => {
  const { a, b, seatA, seatB, code } = await baking();
  const heard = next<BakeChange>(b, 'bake:changed');
  a.emit('cake:update', 1, { type: 'surprise', seed: 42, by: 'nobody' });
  const change = await heard;
  const want = surpriseCake(42, seatA.you);
  const { cake } = applyChanges({ cake: seatB.bake.cake, flags: [] }, change.changes);
  assert.deepEqual({ plate: cake.plate, shape: cake.shape, tiers: cake.tiers, toppings: cake.toppings }, want);
  const again = (await ask(await connect(), 'room:resume', { code, token: seatB.token })) as Seat;
  assert.deepEqual(again.bake.cake, cake);
  assert.equal(again.room.reached, STEPS.indexOf('toppings'));
  const undone = next<BakeChange>(a, 'bake:changed', (c) => c.kind === 'undo');
  a.emit('bake:undo', 2);
  assert.deepEqual(applyChanges({ cake, flags: [] }, (await undone).changes).cake, seatB.bake.cake);
});

const checkUp = (client: Client, rev: number) => new Promise<Checkup | null>((done) => client.emit('room:check', rev, done));

test('a player who missed something gets the whole cake, and one who did not gets a short answer', async () => {
  const { a, b, seatB } = await baking();
  const heard = next<BakeChange>(b, 'bake:changed');
  a.emit('cake:update', 1, { type: 'plate', plate: 'stand' });
  const { rev } = await heard;
  assert.equal(rev, seatB.bake.rev + 1);
  assert.equal((await checkUp(b, rev))!.bake, null);
  assert.equal((await checkUp(b, seatB.bake.rev))!.bake!.cake.plate, 'stand');
});

test('both players share one step and one camera', async () => {
  const { a, b, seatA } = await baking();
  const moved = next<RoomInfo>(b, 'room:state', (r) => r.step === 3);
  a.emit('player:step', 3);
  assert.deepEqual((await moved).players.map((p) => p.step), [3, 3]);
  const turned = next<SharedView>(b, 'view', (v) => v.azimuth === 2);
  // A slow line can deliver a lot at once, and the last one still has to arrive.
  for (let i = 0; i <= 20; i++) a.emit('view', { azimuth: i / 10, polar: 1, zoom: 1 });
  assert.equal((await turned).by, seatA.you);
  a.emit('view', { azimuth: 'x' } as never);
  assert.equal((await checkUp(b, 0))!.view!.azimuth, 2);
});

test('a room the server forgot is reopened by its own players, and nobody else', async () => {
  const { a, b, seatA, seatB, code } = await baking();
  const heard = next<BakeChange>(b, 'bake:changed', (c) => c.kind === 'flag:add');
  a.emit('flag:add', 1, { type: 'flag:add', flag: { id: 'f', text: 'Ran a 10K', playerId: '', color: 'pink', anchor: { tier: 0, face: 'top', u: 0.1, v: 0.5 } } });
  await heard;
  const { room, bake } = (await checkUp(a, -1))!;
  game.rooms.delete(code);
  const kept = { code, room, cake: bake!.cake, flags: bake!.flags };
  const restore = async (you: string) => {
    const client = await connect();
    return { client, seat: await new Promise<SeatReply>((done) => client.emit('room:restore', { ...kept, you }, done)) };
  };
  assert.deepEqual((await restore('a stranger')).seat, { ok: false, error: 'gone' });
  const one = await restore(seatA.you);
  const two = await restore(seatB.you);
  assert.ok(one.seat.ok && two.seat.ok);
  assert.deepEqual(two.seat.bake.flags, bake!.flags);
  assert.deepEqual((await restore(seatA.you)).seat, { ok: false, error: 'gone' }, 'a seat can only be taken back once');
  const changed = next<BakeChange>(two.client, 'bake:changed');
  one.client.emit('cake:update', 2, { type: 'plate', plate: 'doily' });
  assert.equal((await changed).by, seatA.you);
});
