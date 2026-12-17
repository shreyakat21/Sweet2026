import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { blowConfig, createBreath, createStrength, faceScore } from '@sweet/shared';
import { useGame } from '../store/game';
import { breathLevel } from './breath';
import { faceTracker } from './faceTracker';
import { openMic } from './micMeter';

export type CameraState = 'off' | 'asking' | 'loading' | 'searching' | 'ready' | 'denied' | 'missing' | 'busy' | 'broken';
export type MicState = 'off' | 'asking' | 'on' | 'failed';

function reason(e: unknown): CameraState {
  const name = e instanceof DOMException ? e.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'denied';
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'missing';
  if (name === 'NotReadableError' || name === 'AbortError') return 'busy';
  console.warn('Camera blowing is unavailable:', e);
  return 'broken';
}

/** Blow strength right now from one source, 0..1. */
type Source = { current: (now: number) => number };
const silent = () => 0;

/** Runs the camera while `attempt` is above 0; a new number tries again. Frames are read here and never stored or sent. */
function useFace(video: RefObject<HTMLVideoElement | null>, attempt: number, strength: Source): CameraState {
  const [state, setState] = useState<CameraState>('off');
  useEffect(() => {
    if (!attempt) return;
    let live = true;
    let stream: MediaStream | null = null;
    const stop = () => {
      strength.current = silent;
      stream?.getTracks().forEach((t) => t.stop());
    };
    const fail = (why: CameraState) => {
      stop();
      if (live) setState(why);
      live = false;
    };
    void (async () => {
      setState('asking');
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
      });
      const el = video.current;
      if (!live || !el) return stop();
      stream.getVideoTracks()[0]?.addEventListener('ended', () => fail('busy'));
      el.srcObject = stream;
      await el.play();
      if (!live) return;
      setState('loading');
      const tracker = await faceTracker();
      if (!live) return;

      const measure = createStrength(blowConfig.face);
      let checked = 0;
      let reading = false;
      let missed = 0;
      let found: CameraState = 'searching';
      let latest = 0;
      setState(found);
      strength.current = (now) => {
        if (reading || now - checked < blowConfig.faceEveryMs || el.readyState < 2) return latest;
        checked = now;
        reading = true;
        void tracker.read(el).then((face) => {
          if (!live) return;
          latest = face ? measure(faceScore(face)) : 0;
          missed = face ? 0 : missed + 1;
          // Ignore a few lost frames so the message doesn't blink.
          const next: CameraState = face ? 'ready' : missed > 8 ? 'searching' : found;
          if (next !== found) setState(found = next);
        }).catch(() => { latest = 0; }).finally(() => { reading = false; });
        return latest;
      };
    })().catch((e: unknown) => fail(reason(e)));
    return () => {
      live = false;
      stop();
      setState('off');
    };
  }, [attempt, video, strength]);
  return state;
}

function useMic(on: boolean, strength: Source): MicState {
  const [state, setState] = useState<MicState>('off');
  useEffect(() => {
    if (!on) return;
    let live = true;
    let close = () => {};
    void (async () => {
      setState('asking');
      const meter = await openMic();
      close = meter.stop;
      if (!live) return close();
      const measure = createStrength(blowConfig.mic);
      strength.current = () => measure(meter.read());
      setState('on');
    })().catch(() => { if (live) setState('failed'); });
    return () => {
      live = false;
      strength.current = silent;
      close();
      setState('off');
    };
  }, [on, strength]);
  return state;
}

const TAP_MS = 650;

/** Everything that can blow out the candle. All of it stops when the wish screen closes. */
export function useBlow(video: RefObject<HTMLVideoElement | null>, cameraAttempt: number, micOn: boolean) {
  const face = useRef(silent) as Source;
  const voice = useRef(silent) as Source;
  const tapped = useRef(-Infinity);
  const camera = useFace(video, cameraAttempt, face);
  const mic = useMic(micOn, voice);

  useEffect(() => {
    const breath = createBreath();
    let frame = 0;
    let told = 0;
    const loop = () => {
      frame = requestAnimationFrame(loop);
      const now = performance.now();
      const since = now - tapped.current;
      const tap = since < TAP_MS ? Math.min(1, since / 250) : 0;
      const { level, blown } = breath(Math.max(tap, face.current(now), voice.current(now)), now);
      breathLevel.set(breathLevel.get() + (level - breathLevel.get()) * 0.35);
      if (blown && now - told > 200) {
        told = now;
        useGame.getState().blowCandle();
      }
    };
    loop();
    return () => {
      cancelAnimationFrame(frame);
      breathLevel.set(0);
    };
  }, []);

  // The breath above is only for show here, so tapping works even when frames are slow.
  const timer = useRef(0);
  const tap = useCallback(() => {
    tapped.current = performance.now();
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => useGame.getState().blowCandle(), TAP_MS);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);
  return { camera, mic, tap };
}
