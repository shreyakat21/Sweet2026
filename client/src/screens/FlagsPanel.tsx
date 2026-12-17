import { motion } from 'framer-motion';
import { MAX_FLAGS, playerColors } from '@sweet/shared';
import { press } from '../lib/touch';
import { useGame } from '../store/game';
import { MacaronButton } from '../ui/MacaronButton';
import { RoundButton } from '../ui/RoundButton';

/** Every flag on the cake, grouped by who planted it. */
export function FlagsPanel() {
  const { players, me, flags, focus, holding, done, lookAt, openCard, flagAction, putDown, setDone, setStep } = useGame();
  const full = flags.length >= MAX_FLAGS;
  const waiting = done.includes(me.id);
  const buddy = players.find((p) => p.id !== me.id);
  const away = buddy && !buddy.connected;

  if (holding) {
    return (
      <motion.section className="glass pointer-events-auto flex items-center gap-4 self-center rounded-full py-2 pr-2 pl-6" initial={{ y: 40 }} animate={{ y: 0 }}>
        <p className="font-bold">{press} the cake to plant your flag</p>
        <MacaronButton size="sm" tone="lavender" onClick={putDown}>Cancel</MacaronButton>
      </motion.section>
    );
  }

  return (
    <motion.section
      aria-label="Flags"
      className="docked glass pointer-events-auto flex max-h-[46vh] w-full flex-col gap-3 rounded-[30px] p-4 lg:max-h-[calc(100%-4.5rem)] lg:w-80 lg:self-end"
      initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} transition={{ type: 'spring', stiffness: 240, damping: 24 }}
    >
      <div className="flex items-baseline justify-between">
        <h2 className="font-display text-2xl font-semibold">2026 flags</h2>
        <span className="text-sm font-bold text-cocoa-soft tabular-nums">{flags.length} of {MAX_FLAGS}</span>
      </div>
      <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1 short:flex-none short:overflow-visible">
        {flags.length === 0 && (
          <p className="py-3 text-center text-cocoa-soft">No flags yet. Big or small, what are you proud of this year?</p>
        )}
        {players.map((p) => {
          const theirs = flags.filter((f) => f.playerId === p.id);
          if (!theirs.length) return null;
          return (
            <div key={p.id} className="mb-2">
              {players.length > 1 && <h3 className="mb-1 font-display font-semibold">{p.id === me.id ? 'Yours' : p.name}</h3>}
              <ul className="flex flex-col gap-1.5">
                {theirs.map((f) => (
                  <motion.li key={f.id} layout className={`flex items-center gap-1 rounded-2xl pr-1 transition-colors ${focus === f.id ? 'bg-white' : 'bg-white/60'}`}>
                    <button
                      type="button" aria-pressed={focus === f.id} onClick={() => lookAt(focus === f.id ? null : f.id)}
                      className="flex min-w-0 flex-1 items-center gap-2.5 px-3 py-2.5 text-left font-bold"
                    >
                      <svg viewBox="0 0 16 20" className="h-5 shrink-0" aria-hidden>
                        <path d="M2 1v18" stroke="#c98c55" strokeWidth="2.4" strokeLinecap="round" />
                        <path d="M3 2h12l-3 4 3 4H3z" fill={playerColors[f.color]} />
                      </svg>
                      <span className="min-w-0 break-words">{f.text}</span>
                    </button>
                    {p.id === me.id && focus === f.id && (
                      <>
                        <RoundButton label={`Reword "${f.text}"`} icon="pen" onClick={() => openCard(f.id)} />
                        <RoundButton label={`Remove "${f.text}"`} icon="bin" onClick={() => flagAction({ type: 'flag:remove', id: f.id })} />
                      </>
                    )}
                  </motion.li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
      {full && <p className="text-center text-sm font-bold text-cocoa-soft">The cake is full. Remove a flag to add another.</p>}
      <div className="flex flex-col items-center gap-3">
        <MacaronButton size="md" disabled={full} onClick={() => openCard()}>Add a flag</MacaronButton>
        <div className="flex gap-3">
          <MacaronButton size="sm" tone="lavender" onClick={() => setStep('toppings')}>Back</MacaronButton>
          <MacaronButton size="sm" tone="mint" onClick={() => setDone(!waiting)}>{waiting ? 'Not yet' : "We're done!"}</MacaronButton>
          {waiting && away && <MacaronButton size="sm" onClick={() => setDone(true)}>Finish now</MacaronButton>}
        </div>
      </div>
      {waiting && buddy && (
        <p role="status" className="text-center text-sm font-bold">{away ? `${buddy.name} stepped away. Wait, or finish without them.` : `Waiting for ${buddy.name} to say it's done…`}</p>
      )}
      {!waiting && buddy && done.includes(buddy.id) && <p role="status" className="text-center text-sm font-bold">{buddy.name} is done. Finish up when you're ready!</p>}
    </motion.section>
  );
}
