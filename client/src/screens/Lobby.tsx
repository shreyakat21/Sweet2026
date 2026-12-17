import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { cleanCode, CODE_LENGTH, MAX_NAME, playerColors, type PlayerColor, type RoomPlayer } from '@sweet/shared';
import { createRoom, inviteLink, invitedTo, joinRoom, leaveRoom, setColor, setReady, stopAsking, useLink, wakeServer } from '../net/room';
import { touch } from '../lib/touch';
import { useGame } from '../store/game';
import { BakerFace } from '../ui/BakerFace';
import { Chip } from '../ui/Chip';
import { MacaronButton } from '../ui/MacaronButton';
import { MuteButton } from '../ui/MuteButton';
import { RoundButton } from '../ui/RoundButton';

const field = 'rounded-2xl border-[3px] border-white bg-white/80 text-center font-display font-semibold outline-none placeholder:font-normal placeholder:text-cocoa-soft/55 focus:border-strawberry';

/** Sign in, then open a kitchen or join a friend's. */
function Door() {
  const { me, setName, startBaking } = useGame();
  const { status, notice } = useLink();
  const [code, setCode] = useState(invitedTo);
  const [missing, setMissing] = useState(false);
  const name = me.name.trim();
  const busy = status !== 'off';
  const whole = code.length === CODE_LENGTH;
  useEffect(() => {
    wakeServer();
    return stopAsking;
  }, []);
  const enter = (go: () => Promise<void>) => {
    setMissing(!name);
    if (name) void go();
    else document.getElementById('baker-name')?.focus();
  };
  return (
    <>
      <h2 id="lobby-title" className="font-display text-3xl font-semibold">Who's baking?</h2>
      <input
        id="baker-name" aria-label="Your name" value={me.name} maxLength={MAX_NAME} placeholder="Your name" autoComplete="off" spellCheck={false}
        onChange={(e) => { setName(e.target.value); setMissing(false); }}
        className={`${field} w-full max-w-72 px-4 py-2 text-2xl`}
      />
      <MacaronButton disabled={busy} onClick={() => enter(() => createRoom(name))}>Create a room</MacaronButton>
      <div className="flex w-full max-w-72 items-center gap-3 text-sm font-bold text-cocoa-soft">
        <span className="h-0.5 flex-1 rounded bg-cocoa/15" />or join a friend<span className="h-0.5 flex-1 rounded bg-cocoa/15" />
      </div>
      <form className="flex items-center gap-3" onSubmit={(e) => { e.preventDefault(); if (whole && !busy) enter(() => joinRoom(code, name)); }}>
        <input
          aria-label="Room code" value={code} placeholder="CODE" autoComplete="off" autoCapitalize="characters" spellCheck={false}
          onChange={(e) => setCode(cleanCode(e.target.value))}
          className={`${field} w-36 py-2 text-2xl tracking-[0.22em]`}
        />
        <MacaronButton submit size="sm" tone="mint" disabled={!whole || busy}>Join</MacaronButton>
      </form>
      <p role="status" className="min-h-5 max-w-80 text-center text-sm font-bold text-strawberry-deep">
        {missing ? 'Add your name first, so your buddy knows who you are.' : busy ? notice ?? 'Opening the kitchen…' : notice}
      </p>
      <Chip onClick={startBaking}>Play solo</Chip>
    </>
  );
}

function Seat({ player, mine, taken }: { player: RoomPlayer | undefined; mine: boolean; taken: PlayerColor | undefined }) {
  if (!player) {
    return (
      <li className="flex flex-1 flex-col items-center justify-center gap-2 rounded-[26px] border-[3px] border-dashed border-cocoa/20 p-3 text-center">
        <motion.span animate={{ y: [0, -6, 0] }} transition={{ repeat: Infinity, duration: 1.8, ease: 'easeInOut' }}><BakerFace /></motion.span>
        <span className="text-sm leading-tight font-bold text-cocoa-soft">Waiting for your baking buddy…</span>
      </li>
    );
  }
  return (
    <motion.li
      initial={{ scale: 0.8 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 380, damping: 15 }}
      className={`flex min-w-0 flex-1 flex-col items-center gap-1.5 rounded-[26px] bg-white/65 p-3 text-center ${player.connected ? '' : 'opacity-55'}`}
    >
      <motion.span animate={player.ready ? { rotate: [0, -8, 8, 0], y: [0, -8, 0] } : {}} transition={{ duration: 0.5 }}><BakerFace color={player.color} happy={player.ready} /></motion.span>
      <span className="max-w-full truncate font-display text-lg leading-tight font-semibold">{player.name}</span>
      {mine ? (
        <span role="radiogroup" aria-label="Your color" className="grid grid-cols-3 gap-1.5">
          {(Object.keys(playerColors) as PlayerColor[]).map((c) => (
            <button
              key={c} type="button" role="radio" aria-checked={player.color === c} aria-label={c} disabled={taken === c} title={taken === c ? 'Your buddy has this one' : c}
              onClick={() => { if (player.color !== c) setColor(c); }}
              className={`size-6 rounded-full border-[3px] transition-transform hover:scale-115 disabled:pointer-events-none disabled:opacity-25 ${player.color === c ? 'border-cocoa' : 'border-white'}`}
              style={{ background: playerColors[c] }}
            />
          ))}
        </span>
      ) : null}
      <span className={`mt-auto rounded-full px-3 py-0.5 text-sm font-bold ${player.ready ? 'bg-mint' : 'text-cocoa-soft'}`}>
        {!player.connected ? 'Stepped away' : player.ready ? 'Ready ♥' : 'Not ready yet'}
      </span>
    </motion.li>
  );
}

/** Copies without the clipboard API, which browsers only offer on https and localhost. */
function oldCopy(text: string): boolean {
  const box = document.createElement('textarea');
  box.value = text;
  document.body.append(box);
  box.select();
  const worked = document.execCommand('copy');
  box.remove();
  return worked;
}

/** The room code on four cookies, with both seats underneath. */
function Kitchen() {
  const { room, me } = useGame();
  const [copied, setCopied] = useState<'code' | 'link' | null>(null);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(null), 2000);
    return () => clearTimeout(timer);
  }, [copied]);
  if (!room) return null;
  const { code, players } = room;
  const mine = players.find((p) => p.id === me.id)!;
  const buddy = players.find((p) => p.id !== me.id);
  const copy = (what: 'code' | 'link') => {
    const text = what === 'code' ? code : inviteLink(code);
    // Copying can be blocked; the code is on screen to read out either way.
    const copied = navigator.clipboard?.writeText(text) ?? Promise.reject(new Error('no clipboard'));
    copied.catch(() => { if (!oldCopy(text)) throw new Error('blocked'); }).then(() => setCopied(what), () => setCopied(null));
  };
  const share = () => {
    // Closing the share sheet counts as a failure too, and needs no reply.
    navigator.share({ title: 'Sweet 2026', text: `Come bake a cake with me! The code is ${code}.`, url: inviteLink(code) }).catch(() => {});
  };
  return (
    <>
      <h2 id="lobby-title" className="font-display text-2xl font-semibold">Your kitchen's code</h2>
      <p aria-label={`Room code ${[...code].join(' ')}`} className="flex gap-2 select-text">
        {[...code].map((letter, i) => (
          <motion.span
            key={i} aria-hidden initial={{ y: -40, opacity: 0, rotate: -20 }} animate={{ y: 0, opacity: 1, rotate: i % 2 ? 5 : -5 }}
            transition={{ type: 'spring', stiffness: 320, damping: 13, delay: 0.1 + i * 0.07 }}
            className="grid size-16 place-items-center rounded-full border-[5px] border-dotted border-[#c98442] bg-[#eab672] font-display text-4xl font-bold text-cocoa shadow-[inset_0_4px_0_rgb(255_255_255/0.4),0_5px_0_#c98442]"
          >{letter}</motion.span>
        ))}
      </p>
      <div className="flex gap-2">
        <Chip onClick={() => copy('code')}>{copied === 'code' ? 'Copied ♥' : 'Copy code'}</Chip>
        {touch && 'share' in navigator
          ? <Chip onClick={share}>Share invite link</Chip>
          : <Chip onClick={() => copy('link')}>{copied === 'link' ? 'Copied ♥' : 'Copy invite link'}</Chip>}
      </div>
      <ul className="flex w-full gap-3">
        <Seat player={players[0]} mine={players[0]?.id === me.id} taken={buddy?.color} />
        <Seat player={players[1]} mine={players[1]?.id === me.id} taken={buddy?.color} />
      </ul>
      <MacaronButton size="md" tone={mine.ready ? 'lavender' : 'pink'} onClick={() => setReady(!mine.ready)}>{mine.ready ? 'Wait, not yet' : "I'm ready!"}</MacaronButton>
      <p role="status" className="min-h-5 text-center text-sm font-bold text-cocoa-soft">
        {!buddy ? 'Send the code to a friend. Baking starts when you are both ready.' : mine.ready ? `Waiting for ${buddy.name} to be ready…` : buddy.ready ? `${buddy.name} is ready when you are!` : 'Baking starts when you are both ready.'}
      </p>
      <Chip onClick={leaveRoom}>Leave this room</Chip>
    </>
  );
}

export function Lobby() {
  const goTo = useGame((s) => s.goTo);
  const inside = useGame((s) => s.room !== null);
  return (
    <motion.main
      className="pointer-events-none absolute inset-0 flex flex-col justify-end-safe gap-3 overflow-y-auto p-3 sm:p-5 lg:items-start lg:justify-center-safe lg:pl-[7vw]"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.2 } }}
    >
      <span className="pointer-events-auto absolute top-3 left-3 sm:top-5 sm:left-5"><RoundButton big label="Home" icon="home" onClick={() => goTo('landing')} /></span>
      <span className="pointer-events-auto absolute top-3 right-3 sm:top-5 sm:right-5"><MuteButton /></span>
      <AnimatePresence mode="wait" initial={false}>
        <motion.section
          key={inside ? 'kitchen' : 'door'} aria-labelledby="lobby-title"
          className="glass pointer-events-auto mx-auto flex w-full max-w-md shrink-0 short:mx-0 short:ml-14 flex-col items-center gap-4 rounded-[36px] p-5 sm:p-7 lg:mx-0"
          initial={{ y: 40, opacity: 0, scale: 0.96 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }}
          transition={{ type: 'spring', stiffness: 260, damping: 22 }}
        >
          {inside ? <Kitchen /> : <Door />}
        </motion.section>
      </AnimatePresence>
    </motion.main>
  );
}
