import { create } from 'zustand';

/** Sounds are made on the fly, so there are no audio files to load. */
const KEY = 'sweet2026-muted';
const stored = (() => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } })();

export const useSound = create<{ muted: boolean; toggle: () => void }>((set, get) => ({
  muted: stored,
  toggle: () => {
    const muted = !get().muted;
    try { localStorage.setItem(KEY, muted ? '1' : '0'); } catch { /* private window */ }
    if (out && ctx) out.gain.setTargetAtTime(muted ? 0 : LOUD, ctx.currentTime, 0.02);
    set({ muted });
  },
}));

const LOUD = 0.5;
let ctx: AudioContext | null = null;
let out: GainNode | null = null;
let hiss: AudioBuffer | null = null;

function ready(): { c: AudioContext; to: GainNode } | null {
  if (useSound.getState().muted || document.hidden) return null;
  // Browsers hold sound back until the first tap. Anything queued before that would all play at once.
  if (navigator.userActivation?.hasBeenActive === false) return null;
  if (!ctx) {
    ctx = new AudioContext();
    const limiter = ctx.createDynamicsCompressor();
    out = ctx.createGain();
    out.gain.value = LOUD;
    out.connect(limiter).connect(ctx.destination);
    hiss = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = hiss.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => { /* still not allowed */ });
  return { c: ctx, to: out! };
}

interface Note { freq: number; to?: number; at?: number; length: number; gain: number; type?: OscillatorType }

function note({ freq, to, at = 0, length, gain, type = 'sine' }: Note) {
  const r = ready();
  if (!r) return;
  const t = r.c.currentTime + at;
  const osc = r.c.createOscillator();
  const g = r.c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t + length);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(g).connect(r.to);
  osc.start(t);
  osc.stop(t + length + 0.05);
}

interface Puff { from: number; to: number; at?: number; length: number; gain: number; attack?: number; type?: BiquadFilterType }

function puff({ from, to, at = 0, length, gain, attack = 0.01, type = 'lowpass' }: Puff) {
  const r = ready();
  if (!r || !hiss) return;
  const t = r.c.currentTime + at;
  const src = r.c.createBufferSource();
  const filter = r.c.createBiquadFilter();
  const g = r.c.createGain();
  src.buffer = hiss;
  src.loop = true;
  filter.type = type;
  filter.frequency.setValueAtTime(from, t);
  filter.frequency.exponentialRampToValueAtTime(to, t + length);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  src.connect(filter).connect(g).connect(r.to);
  src.start(t, Math.random());
  src.stop(t + length + 0.05);
}

/** True unless the same sound just played, so a burst of changes doesn't pile up into noise. */
const last = new Map<string, number>();
function fresh(name: string, gap = 50): boolean {
  const now = performance.now();
  if (now - (last.get(name) ?? -Infinity) < gap) return false;
  last.set(name, now);
  return true;
}
/** A slightly different pitch each time, so repeats don't sound mechanical. */
const vary = (by = 0.12): number => 1 - by + Math.random() * by * 2;

const scale = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568];

export const sound = {
  /** Light pop for small buttons. */
  tap() {
    const p = vary(0.06);
    if (fresh('tap')) note({ freq: 430 * p, to: 820 * p, length: 0.07, gain: 0.1 });
  },
  /** Macaron shells pressing their filling. */
  squish() {
    if (!fresh('squish')) return;
    const p = vary(0.06);
    note({ freq: 250 * p, to: 470 * p, length: 0.12, gain: 0.2 });
    puff({ from: 700, to: 1500, length: 0.1, gain: 0.05, attack: 0.02, type: 'bandpass' });
  },
  /** A topping landing in frosting. */
  plop() {
    if (!fresh('plop')) return;
    const p = vary();
    note({ freq: 560 * p, to: 170 * p, length: 0.14, gain: 0.3 });
    note({ freq: 900 * p, to: 1250 * p, at: 0.05, length: 0.08, gain: 0.05 });
    puff({ from: 900, to: 250, length: 0.08, gain: 0.1 });
  },
  sprinkle() {
    if (!fresh('sprinkle')) return;
    for (let i = 0; i < 12; i++) {
      puff({ from: 5200 + Math.random() * 2600, to: 4200, at: Math.random() * 0.32, length: 0.035, gain: 0.17, attack: 0.003, type: 'bandpass' });
    }
  },
  /** A tier or stand settling on the table. */
  tier() {
    if (!fresh('tier')) return;
    note({ freq: 150, to: 62, length: 0.26, gain: 0.5 });
    note({ freq: 300, to: 150, length: 0.12, gain: 0.12, type: 'triangle' });
    puff({ from: 700, to: 140, length: 0.2, gain: 0.22 });
  },
  /** Frosting being spread. */
  frost() {
    if (!fresh('frost')) return;
    puff({ from: 480, to: 1500, length: 0.26, gain: 0.28, attack: 0.07, type: 'bandpass' });
    note({ freq: 240 * vary(), to: 390, length: 0.2, gain: 0.07 });
  },
  /** Something leaving the cake. */
  gone() {
    if (!fresh('gone')) return;
    note({ freq: 260, to: 700, length: 0.1, gain: 0.14 });
    puff({ from: 1800, to: 500, at: 0.03, length: 0.16, gain: 0.07 });
  },
  whoosh() {
    if (fresh('whoosh')) puff({ from: 380, to: 1900, length: 0.36, gain: 0.36, attack: 0.14, type: 'bandpass' });
  },
  sparkle() {
    if (!fresh('sparkle')) return;
    [1568, 2093, 2637, 3136].forEach((freq, i) => note({ freq, at: i * 0.055, length: 0.45, gain: 0.05 }));
  },
  /** Camera click for pictures and saved cakes. */
  shutter() {
    puff({ from: 3800, to: 2400, length: 0.035, gain: 0.25, attack: 0.003, type: 'bandpass' });
    puff({ from: 2600, to: 1700, at: 0.09, length: 0.05, gain: 0.2, attack: 0.003, type: 'bandpass' });
  },
  /** A buddy walking in. */
  hello() {
    if (!fresh('hello')) return;
    note({ freq: 659.25, length: 0.3, gain: 0.12, type: 'triangle' });
    note({ freq: 987.77, at: 0.13, length: 0.5, gain: 0.12, type: 'triangle' });
  },
  ready() {
    if (!fresh('ready')) return;
    note({ freq: 783.99, length: 0.18, gain: 0.1, type: 'triangle' });
    note({ freq: 1046.5, at: 0.09, length: 0.35, gain: 0.1, type: 'triangle' });
  },
  /** Both bakers are ready. */
  start() {
    if (fresh('start')) scale.slice(0, 4).forEach((freq, i) => note({ freq, at: i * 0.08, length: 0.4, gain: 0.11, type: 'triangle' }));
  },
  /** Candle catching light. */
  light() {
    puff({ from: 900, to: 3200, length: 0.35, gain: 0.12, attack: 0.08, type: 'bandpass' });
    note({ freq: 1046.5, at: 0.12, length: 0.9, gain: 0.07 });
    note({ freq: 1568, at: 0.2, length: 1.1, gain: 0.05 });
  },
  /** Breath putting the candle out. */
  blow() {
    puff({ from: 1400, to: 260, length: 0.7, gain: 0.5, attack: 0.07 });
  },
  rocket() {
    puff({ from: 700, to: 2600, length: 0.85, gain: 0.1, attack: 0.25, type: 'bandpass' });
    note({ freq: 520, to: 1500, length: 0.8, gain: 0.018 });
  },
  burst() {
    const pitch = 0.8 + Math.random() * 0.5;
    note({ freq: 150 * pitch, to: 42, length: 0.5, gain: 0.5 });
    puff({ from: 2600 * pitch, to: 180, length: 0.9, gain: 0.28 });
    for (let i = 0; i < 7; i++) {
      puff({ from: 5200, to: 3600, at: 0.25 + Math.random() * 0.8, length: 0.05, gain: 0.05, attack: 0.004, type: 'bandpass' });
    }
  },
  /** Little tune for the big moment. */
  celebrate() {
    scale.forEach((freq, i) => note({ freq, at: i * 0.1, length: 0.5, gain: 0.14, type: 'triangle' }));
    for (const freq of [523.25, 659.25, 783.99, 1046.5]) note({ freq, at: 0.66, length: 1.8, gain: 0.1, type: 'triangle' });
    for (let i = 0; i < 10; i++) note({ freq: scale[i % 6]! * 2, at: 0.8 + i * 0.09, length: 0.35, gain: 0.025 });
  },
};
