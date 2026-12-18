import { useState } from 'react';
import { motion } from 'framer-motion';
import { credit, fromLink, type SavedCake } from '@sweet/shared';
import { downloadCard, longDate } from '../lib/bakeryCard';
import { startGame } from '../lib/startGame';
import { loadCakes, removeCake } from '../lib/savedCakes';
import { useGame } from '../store/game';
import { Chip } from '../ui/Chip';
import { MacaronButton } from '../ui/MacaronButton';
import { MuteButton } from '../ui/MuteButton';
import { RoundButton } from '../ui/RoundButton';
import { ShareCake } from '../ui/ShareCake';
import { CameraFlash } from './Party';

const shortDate = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });
const tapes = ['bg-strawberry/80', 'bg-mint/90', 'bg-lavender/90', 'bg-butter/90'];

/** Instant-photo card taped to the bakery wall. */
function CakeCard({ saved, index }: { saved: SavedCake; index: number }) {
  const view = useGame((s) => s.view);
  const lean = [-2.2, 1.4, -0.8, 2][index % 4]!;
  return (
    <motion.li
      initial={{ opacity: 0, y: 40, rotate: lean * 3 }} animate={{ opacity: 1, y: 0, rotate: lean }}
      transition={{ type: 'spring', stiffness: 240, damping: 17, delay: 0.1 + Math.min(index * 0.06, 0.6) }}
    >
      <motion.button
        type="button" onClick={() => view(saved)}
        whileHover={{ y: -6, rotate: -lean, scale: 1.03 }} whileTap={{ scale: 0.96 }} transition={{ type: 'spring', stiffness: 400, damping: 15 }}
        className="relative block w-full rounded-[20px] bg-cream p-2.5 pb-3 text-center shadow-[0_14px_26px_-10px_rgb(92_58_46/0.5)]"
      >
        <span aria-hidden className={`absolute -top-2.5 left-1/2 h-5 w-16 -translate-x-1/2 -rotate-3 rounded-[3px] ${tapes[index % tapes.length]}`} />
        <span className="block aspect-square overflow-hidden rounded-[13px] bg-blush">
          {saved.thumbnail && <img src={saved.thumbnail} alt="" className="size-full object-cover" />}
        </span>
        <span className="mt-2 block truncate px-1 font-display text-lg leading-tight font-semibold">{credit(saved.bakers)}</span>
        <span className="block text-sm font-bold text-cocoa-soft">{shortDate.format(saved.savedAt)}</span>
      </motion.button>
    </motion.li>
  );
}

function Empty() {
  const { startBaking } = useGame();
  return (
    <div className="flex flex-col items-center gap-4 py-6 text-center">
      {/* An empty cake dome. */}
      <svg viewBox="0 0 140 100" className="w-36" aria-hidden>
        <path d="M25 78V58a45 45 0 0 1 90 0v20z" fill="#fff" opacity="0.7" stroke="#b9a2ea" strokeWidth="4" />
        <circle cx="70" cy="9" r="6" fill="#f78fb0" />
        <path d="M40 58a30 30 0 0 1 14-25" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
        <rect x="12" y="77" width="116" height="11" rx="5.5" fill="#85d2b3" />
      </svg>
      <h3 className="font-display text-2xl font-semibold">No cakes saved yet</h3>
      <p className="text-lg text-cocoa-soft">Cakes you save on this device will show up here.</p>
      <MacaronButton size="md" onClick={startBaking}>Bake a cake</MacaronButton>
    </div>
  );
}

function Shelf() {
  const goTo = useGame((s) => s.goTo);
  const [cakes] = useState(loadCakes);
  return (
    <motion.main key="shelf" className="pointer-events-auto absolute inset-0 grid place-items-center p-3 sm:p-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.section
        aria-labelledby="gallery-title" className="glass flex max-h-full w-full max-w-4xl flex-col overflow-hidden rounded-[36px]"
        initial={{ scale: 0.94, y: 20 }} animate={{ scale: 1, y: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 20 }}
      >
        <header className="flex items-center gap-3 p-4 pb-2 sm:px-6 sm:pt-5">
          <RoundButton big label="Home" icon="home" onClick={() => goTo('landing')} />
          <h2 id="gallery-title" className="flex-1 text-center font-display text-2xl font-semibold sm:text-3xl">Saved cakes</h2>
          <MuteButton />
        </header>
        {cakes.length ? (
          <ul className="grid grid-cols-2 gap-x-4 gap-y-7 overflow-y-auto p-5 pt-6 sm:grid-cols-[repeat(auto-fill,minmax(11.5rem,1fr))] sm:gap-x-6 sm:p-7">
            {cakes.map((c, i) => <CakeCard key={c.id} saved={c} index={i} />)}
          </ul>
        ) : <Empty />}
      </motion.section>
    </motion.main>
  );
}

/** One finished cake on the table, from the shelf or a friend's link. Drag to turn it; nothing can be changed. */
function Viewer({ saved }: { saved: SavedCake }) {
  const { view, goTo } = useGame();
  const visiting = fromLink(saved);
  const [removing, setRemoving] = useState(false);
  const [news, setNews] = useState<string | null>(null);
  const [shots, setShots] = useState(0);
  const download = async () => {
    setNews(null);
    try {
      await downloadCard(saved);
      setShots((n) => n + 1);
    } catch (e) {
      console.warn('The picture failed', e);
      setNews("The picture didn't turn out. Try once more.");
    }
  };
  return (
    <motion.main
      key="viewer" className="pointer-events-none absolute inset-0 flex flex-col items-center justify-between p-3 sm:p-5"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
    >
      <CameraFlash shots={shots} />
      <header className="flex w-full items-start gap-2">
        <span className="pointer-events-auto">{visiting
          ? <RoundButton big label="Home" icon="home" onClick={() => goTo('landing')} />
          : <RoundButton big label="Back to saved cakes" icon="back" onClick={() => view(null)} />}</span>
        <div className="flex min-w-0 flex-1 justify-center">
          <div className="glass min-w-0 rounded-[24px] px-5 py-2 text-center">
            <h2 className="font-display text-xl leading-tight font-semibold text-balance sm:text-2xl">Baked by {credit(saved.bakers)}</h2>
            <p className="text-sm font-bold text-cocoa-soft">{longDate(saved.savedAt)}</p>
          </div>
        </div>
        <span className="pointer-events-auto"><MuteButton /></span>
      </header>
      <section aria-label={visiting ? "A friend's cake" : 'Saved cake'} className="glass pointer-events-auto flex flex-col items-center gap-2.5 rounded-[28px] px-5 py-3.5">
        {removing ? (
          <>
            <p className="text-center font-display text-lg font-semibold">Remove this cake for good?</p>
            <div className="flex items-center gap-3">
              <MacaronButton size="sm" tone="lavender" onClick={() => setRemoving(false)}>Keep it</MacaronButton>
              <Chip onClick={() => { removeCake(saved.id); view(null); }}>Remove it</Chip>
            </div>
          </>
        ) : (
          <div className="flex items-center gap-3">
            {visiting && <MacaronButton size="sm" onClick={startGame}>Bake your own</MacaronButton>}
            <MacaronButton size="sm" tone="mint" onClick={() => void download()}>Get picture</MacaronButton>
            {!visiting && <ShareCake size="sm" cake={() => saved} onNews={setNews} />}
            {!visiting && <RoundButton label="Remove this cake" icon="bin" onClick={() => setRemoving(true)} />}
          </div>
        )}
        <p role="status" className="text-center text-sm font-bold text-strawberry-deep empty:hidden">{news}</p>
      </section>
    </motion.main>
  );
}

export function Gallery() {
  const viewing = useGame((s) => s.viewing);
  return viewing ? <Viewer saved={viewing} /> : <Shelf />;
}
