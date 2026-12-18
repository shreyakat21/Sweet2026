import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { colors, credit, MAX_NAME } from '@sweet/shared';
import { downloadCard, longDate } from '../lib/bakeryCard';
import { finishedCake, thumbnail } from '../lib/finished';
import { useRoomy } from '../lib/roomy';
import { storeCake } from '../lib/savedCakes';
import { sound } from '../lib/sound';
import { useGame, useKept } from '../store/game';
import { Chip } from '../ui/Chip';
import { MacaronButton } from '../ui/MacaronButton';
import { ShareCake } from '../ui/ShareCake';
import { HUSH } from '../wish/mood';

const tints = [colors.strawberryDeep, '#e59a1c', colors.mintDeep, colors.lavenderDeep];

/** "Happy 2026!" bouncing in a letter at a time. */
export function Banner() {
  return (
    <h2 aria-label="Happy 2026!" className="font-display text-[clamp(2.9rem,min(13vw,15vh),7rem)] leading-none font-bold whitespace-nowrap short:text-5xl">
      {[...'Happy 2026!'].map((letter, i) => (
        <motion.span
          key={i} aria-hidden className="inline-block whitespace-pre"
          style={{ color: tints[i % tints.length], WebkitTextStroke: `0.14em ${colors.cream}`, paintOrder: 'stroke fill', filter: 'drop-shadow(0 0.05em 0 rgb(60 30 30 / 0.35))' }}
          initial={{ y: -160, opacity: 0, rotate: i % 2 ? 14 : -14 }} animate={{ y: 0, opacity: 1, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 260, damping: 11, delay: HUSH + 0.5 + i * 0.06 }}
        >{letter}</motion.span>
      ))}
    </h2>
  );
}

/** "Baked by" line, with a blank to sign your own name on. */
function Signature() {
  const { players, me, setName, room } = useGame();
  const others = players.filter((p) => p.id !== me.id && p.name);
  return (
    <div className="text-center">
      <p className="flex flex-wrap items-baseline justify-center gap-x-2 font-display text-xl font-semibold sm:text-2xl">
        {room ? <span>Baked by {credit(players)}</span> : <><label htmlFor="signature">Baked by</label><input
          id="signature" value={me.name} maxLength={MAX_NAME} placeholder="your name" autoComplete="off" spellCheck={false}
          onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
          style={{ width: `${Math.max(me.name.length, 9) * 0.62 + 1}em` }}
          className="rounded-xl border-2 border-dashed border-strawberry bg-white/70 px-2 text-center text-strawberry-deep outline-none placeholder:text-cocoa-soft/60 focus:border-solid focus:bg-white"
        />
        {others.map((p) => <span key={p.id}>&amp; {p.name}</span>)}</>}
      </p>
      <p className="mt-0.5 text-sm font-bold text-cocoa-soft">{longDate(Date.now())}</p>
    </div>
  );
}

/** White blink of a camera flash. */
export function CameraFlash({ shots }: { shots: number }) {
  useEffect(() => { if (shots) sound.shutter(); }, [shots]);
  if (!shots) return null;
  return (
    <motion.div
      key={shots} aria-hidden className="pointer-events-none fixed inset-0 z-50 bg-white"
      initial={{ opacity: 0.85 }} animate={{ opacity: 0 }} transition={{ duration: 0.5, ease: 'easeOut' }}
    />
  );
}

export function PartyPanel() {
  const { relight, setDone, bakeAnother, notAgain, keep } = useGame();
  const kept = useKept();
  const { room, me, players } = useGame();
  const buddy = players.find((p) => p.id !== me.id && p.connected);
  const voted = room?.again.includes(me.id) ?? false;
  const asked = buddy && room?.again.includes(buddy.id);
  const size = useRoomy() ? 'md' : 'sm';
  const [shots, setShots] = useState(0);
  const [news, setNews] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    sound.blow();
    const timer = setTimeout(() => sound.celebrate(), (HUSH + 0.4) * 1000);
    return () => clearTimeout(timer);
  }, []);

  const save = (): boolean => {
    const cake = finishedCake();
    let trouble: string | null;
    try {
      trouble = storeCake({ ...cake, thumbnail: thumbnail(cake) });
    } catch (e) {
      console.warn('Saving failed', e);
      trouble = "That cake wouldn't save. Try once more.";
    }
    setNews(trouble);
    if (trouble) return false;
    keep();
    setShots((n) => n + 1);
    return true;
  };
  const download = async () => {
    setNews(null);
    try {
      await downloadCard(finishedCake());
      setShots((n) => n + 1);
    } catch (e) {
      console.warn('The picture failed', e);
      setNews("The picture didn't turn out. Try once more.");
    }
  };

  return (
    <motion.section
      aria-label="Your finished cake"
      className="docked glass pointer-events-auto flex w-full max-w-2xl flex-col items-center gap-3 rounded-[30px] p-4"
      initial={{ y: 120, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: HUSH + 1.8, type: 'spring', stiffness: 200, damping: 22 }}
    >
      <CameraFlash shots={shots} />
      {leaving ? (
        <>
          <h2 className="text-center font-display text-2xl font-semibold">Save this cake before you go?</h2>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <MacaronButton size="sm" onClick={() => { if (save()) bakeAnother(); setLeaving(false); }}>Save it first</MacaronButton>
            <Chip onClick={() => { setLeaving(false); bakeAnother(); }}>Leave it behind</Chip>
            <Chip onClick={() => setLeaving(false)}>Stay here</Chip>
          </div>
        </>
      ) : (
        <>
          <Signature />
          <div className="flex flex-wrap items-end justify-center gap-2 sm:gap-4">
            <MacaronButton size={size} disabled={kept} onClick={save}>{kept ? 'Saved ♥' : 'Save cake'}</MacaronButton>
            <MacaronButton size={size} tone="mint" onClick={() => void download()}>Get picture</MacaronButton>
            <ShareCake size={size} cake={finishedCake} onNews={setNews} />
          </div>
          <div className="flex flex-wrap justify-center gap-1.5">
            <Chip onClick={relight}>Wish again</Chip>
            <Chip onClick={() => setDone(false)}>Keep decorating</Chip>
            {voted
              ? <Chip on onClick={() => notAgain()}>Never mind, stay</Chip>
              : <Chip onClick={() => (kept ? bakeAnother() : setLeaving(true))}>Bake another</Chip>}
          </div>
        </>
      )}
      <p role="status" className="text-center text-sm font-bold text-strawberry-deep empty:hidden">
        {news ?? (voted && buddy ? `Waiting for ${buddy.name} to say yes to another cake…` : asked ? `${buddy.name} wants to bake another!` : null)}
      </p>
    </motion.section>
  );
}
