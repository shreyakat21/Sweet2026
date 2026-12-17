import { useEffect, useRef, useState, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { sound } from '../lib/sound';
import { useGame } from '../store/game';
import { BakeryFrame } from '../ui/BakeryFrame';
import { BlowMeter } from '../ui/BlowMeter';
import { MacaronButton } from '../ui/MacaronButton';
import { useBlow, type CameraState } from '../wish/useBlow';
import type { CandleStyle } from '../wish/stage';

const messages: Record<CameraState, string> = {
  off: 'Think of something sweet for next year.',
  asking: 'Say yes to the camera when your browser asks.',
  loading: 'Warming up the camera…',
  searching: "We can't see your face yet. Move into the light.",
  ready: 'Now purse your lips and blow!',
  denied: "Camera access is blocked. Allow it from your browser's address bar, or tap to blow.",
  missing: "We couldn't find a camera. You can still tap to blow.",
  busy: 'Another app is using your camera. Close it and try again, or tap to blow.',
  broken: "The camera isn't working here. You can still tap to blow.",
};
const working: CameraState[] = ['asking', 'loading', 'searching', 'ready'];

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <motion.button
      type="button" aria-pressed={on} onClick={onClick} whileTap={{ scaleY: 0.86, scaleX: 1.05 }}
      className={`rounded-full px-3.5 py-1.5 text-sm font-bold transition-colors ${on ? 'bg-strawberry text-cocoa' : 'bg-white/70 text-cocoa hover:bg-white'}`}
    >
      {children}
    </motion.button>
  );
}

const candles: [CandleStyle, string][] = [['numbers', '2026 candle'], ['striped', 'Striped candle']];

export function Wish() {
  const { candle, setCandle, together, setTogether, players, me, blows, setDone } = useGame();
  const video = useRef<HTMLVideoElement>(null);
  const [cameraAttempt, setCameraAttempt] = useState(0);
  const [micOn, setMicOn] = useState(false);
  const { camera, mic, tap } = useBlow(video, cameraAttempt, micOn);
  const watching = cameraAttempt > 0 && working.includes(camera);
  const wide = window.matchMedia('(min-width: 640px)').matches;
  const buddy = players.find((p) => p.id !== me.id && p.connected);

  useEffect(() => {
    const timer = setTimeout(() => sound.light(), 1500);
    return () => clearTimeout(timer);
  }, [candle]);

  const [waiting, setWaiting] = useState(false);
  const mine = blows[me.id];
  useEffect(() => {
    if (!mine || !together) return;
    setWaiting(true);
    const timer = setTimeout(() => setWaiting(false), 2000);
    return () => clearTimeout(timer);
  }, [mine, together]);

  const message = waiting && buddy ? `Great blow! ${buddy.name}, quick, blow now!`
    : mic === 'failed' ? "We couldn't use your microphone. Try the camera, or tap to blow."
    : micOn && !watching && mic === 'on' ? 'Blow toward your microphone!' : messages[camera];

  return (
    <motion.section
      aria-labelledby="wish-title"
      className={`glass pointer-events-auto grid w-full max-w-3xl items-center gap-3 rounded-[30px] p-4 sm:gap-x-6 sm:p-5 ${watching ? 'grid-cols-[auto_1fr]' : ''}`}
      initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 200, damping: 22, delay: 0.5 }}
    >
      {/* Stays mounted so the stream has somewhere to go the moment it's allowed. */}
      <div className={watching ? 'sm:row-span-2' : 'hidden'}>
        <BakeryFrame>
          <video ref={video} muted playsInline aria-label="Your camera" className="h-full w-full -scale-x-100 object-cover" />
          {camera !== 'ready' && (
            <span className="absolute inset-0 grid place-items-center bg-cocoa/40 text-3xl text-cream" aria-hidden>
              <motion.span animate={{ scale: [1, 1.25, 1] }} transition={{ repeat: Infinity, duration: 1.2 }}>♥</motion.span>
            </span>
          )}
        </BakeryFrame>
      </div>
      <div className="flex min-w-0 flex-col gap-2 text-center">
        <div>
          <h2 id="wish-title" className="font-display text-2xl font-semibold sm:text-3xl">Make a wish!</h2>
          <p role="status" className="leading-snug font-bold text-cocoa-soft">{message}</p>
        </div>
        {(watching || mic === 'on') && <BlowMeter />}
      </div>
      <div className={`flex min-w-0 flex-col items-center gap-3 text-center ${watching ? 'col-span-2 sm:col-span-1' : ''}`}>
        <div className="flex flex-wrap items-center justify-center gap-3">
          {!watching && <MacaronButton size="md" onClick={() => setCameraAttempt((n) => n + 1)}>Turn on camera</MacaronButton>}
          <MacaronButton size={watching ? 'sm' : 'md'} tone="mint" onClick={tap}>Tap to blow</MacaronButton>
        </div>
        <div className="flex flex-wrap justify-center gap-1.5">
          {candles.map(([style, label]) => (!watching || wide) && <Chip key={style} on={candle === style} onClick={() => setCandle(style)}>{label}</Chip>)}
          <Chip on={micOn} onClick={() => setMicOn(!micOn)}>Use microphone</Chip>
          {buddy && <Chip on={together} onClick={() => setTogether(!together)}>Blow together</Chip>}
          {watching && <Chip on={false} onClick={() => setCameraAttempt(0)}>Turn off camera</Chip>}
          <Chip on={false} onClick={() => setDone(false)}>Keep decorating</Chip>
        </div>
        {(watching || camera === 'off') && <p className="text-xs text-cocoa-soft">Your video and sound never leave this device.</p>}
      </div>
    </motion.section>
  );
}
