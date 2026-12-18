import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { cleanChat, MAX_CHAT, playerColors, reactions, type Reaction } from '@sweet/shared';
import { calm } from '../lib/calm';
import { touch } from '../lib/touch';
import { react, say, useLink } from '../net/room';
import { useGame } from '../store/game';
import { useSocial } from '../store/social';
import { RoundButton } from './RoundButton';

const names: Record<Reaction, string> = { heart: 'Love it', clap: 'Clap', ooh: 'Ooh', laugh: 'Haha', yum: 'Yum' };
const PEEK_MS = 6000;
const spring = { type: 'spring', stiffness: 380, damping: 24 } as const;

const useColor = (id: string) => useGame((s) => playerColors[s.players.find((p) => p.id === id)?.color ?? 'pink']);

/** One reaction drifting up over the cake, ringed in its sender's color. */
function Floater({ id, by, reaction, x }: { id: number; by: string; reaction: Reaction; x: number }) {
  const landed = useSocial((s) => s.landed);
  const color = useColor(by);
  // On a timer rather than the animation's end, so a hidden tab doesn't collect them.
  useEffect(() => {
    const timer = setTimeout(() => landed(id), 2600);
    return () => clearTimeout(timer);
  }, [id, landed]);
  const sway = (x - 0.5) * 60;
  return (
    <motion.span
      aria-hidden className="absolute bottom-[38%] grid size-16 place-items-center rounded-full border-4 bg-white/85 text-4xl shadow-[0_8px_18px_-6px_rgb(92_58_46/0.5)]"
      style={{ left: `${x * 100}%`, borderColor: color }}
      initial={{ opacity: 0, scale: 0.3, y: 20 }}
      animate={calm() ? { opacity: [0, 1, 1, 0], scale: 1, y: 0 } : { opacity: [0, 1, 1, 0], scale: [0.3, 1.15, 1, 0.9], y: [20, -60, -170, -270], x: [0, sway, -sway / 2, sway / 3] }}
      transition={{ duration: 2.4, times: [0, 0.14, 0.7, 1], ease: 'easeOut' }}
    >{reactions[reaction]}</motion.span>
  );
}

/** On the left while baking, clear of the flags panel. On the right in the lobby, clear of its card. */
const beside = (left: boolean) => (left ? 'left-[3.4rem]' : 'right-[3.4rem] short:right-auto short:left-[3.4rem]');

function ReactionBar({ left }: { left: boolean }) {
  return (
    <motion.div
      role="group" aria-label="Reactions" className={`glass absolute top-0 flex gap-0.5 rounded-full p-1 ${beside(left)}`}
      initial={{ opacity: 0, scale: 0.7 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }} transition={spring}
    >
      {(Object.keys(reactions) as Reaction[]).map((r) => (
        <motion.button
          key={r} type="button" aria-label={names[r]} title={names[r]} onClick={() => react(r)}
          whileHover={{ scale: 1.2, y: -3 }} whileTap={{ scale: 0.8 }} transition={spring}
          className="grid size-10 place-items-center rounded-full text-2xl hover:bg-white/70"
        >{reactions[r]}</motion.button>
      ))}
    </motion.div>
  );
}

function Line({ by, name, text, mine }: { by: string; name: string; text: string; mine: boolean }) {
  const color = useColor(by);
  return (
    <li className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
      <span className="sr-only">{mine ? 'You' : name} said</span>
      <span
        className={`max-w-[85%] rounded-2xl px-3 py-1.5 text-left font-bold wrap-anywhere select-text ${mine ? 'rounded-br-md' : 'rounded-bl-md'}`}
        style={{ background: `color-mix(in srgb, ${color} ${mine ? 62 : 38}%, white)` }}
      >{text}</span>
    </li>
  );
}

function ChatPanel({ buddy, left }: { buddy: string; left: boolean }) {
  const { chat, setOpen } = useSocial();
  const me = useGame((s) => s.me.id);
  const online = useLink((s) => s.status === 'on');
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);
  const list = useRef<HTMLUListElement>(null);
  const field = useRef<HTMLInputElement>(null);
  // A phone's keyboard would cover half the cake, so wait until they tap the box.
  useEffect(() => { if (!touch) field.current?.focus(); }, []);
  useEffect(() => { list.current?.scrollTo({ top: list.current.scrollHeight }); }, [chat]);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (sending || !cleanChat(text)) return;
    setSending(true);
    const heard = await say(text);
    setSending(false);
    setFailed(!heard);
    // Keep anything typed while this was on its way.
    if (heard) setText((now) => (now === text ? '' : now));
  };
  return (
    <motion.section
      role="dialog" aria-label={`Chat with ${buddy}`}
      onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false); }}
      className={`pointer-events-auto absolute inset-x-3 top-3 flex h-[min(46dvh,21rem)] flex-col rounded-[28px] border-2 border-white bg-cream/95 p-3 shadow-[0_18px_40px_-14px_rgb(92_58_46/0.5)] sm:inset-x-auto sm:h-[clamp(15rem,100dvh-27rem,24rem)] sm:w-80 ${left ? 'sm:top-[8.2rem] sm:left-5' : 'sm:top-[5.5rem] sm:right-5'} short:inset-x-auto short:top-3 short:right-auto short:left-3 short:h-[calc(100%-1.5rem)] short:w-[46%]`}
      initial={{ opacity: 0, scale: 0.9, y: -16 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.94, y: -10 }} transition={spring}
    >
      <header className="flex items-center justify-between pl-2">
        <h2 className="truncate font-display text-lg font-semibold">Chat with {buddy}</h2>
        <RoundButton label="Close chat" icon="close" onClick={() => setOpen(false)} />
      </header>
      <ul ref={list} role="log" className="my-2 flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto overscroll-contain px-1">
        {chat.length
          ? chat.map((l) => <Line key={l.id} {...l} mine={l.by === me} />)
          : <li className="m-auto text-center font-bold text-cocoa-soft">Say hi to {buddy}!</li>}
      </ul>
      <form onSubmit={(e) => void submit(e)} className="flex items-center gap-2">
        <input
          ref={field} value={text} onChange={(e) => { setText([...e.target.value].slice(0, MAX_CHAT).join('')); setFailed(false); }}
          aria-label="Message" placeholder="Type a message" autoComplete="off" enterKeyHint="send"
          className="min-w-0 flex-1 rounded-full border-[3px] border-white bg-white px-4 py-2 text-base font-bold outline-none placeholder:font-normal placeholder:text-cocoa-soft/70 focus:border-strawberry"
        />
        <RoundButton submit label="Send" icon="send" disabled={!online || sending || !cleanChat(text)} />
      </form>
      <p role="status" className="px-2 pt-1 text-center text-sm font-bold text-strawberry-deep empty:hidden">
        {!online ? 'Reconnecting you…' : failed && "That didn't send. Try again in a moment."}
      </p>
    </motion.section>
  );
}

/** A new message, shown briefly. Tap it to open the chat. */
function Peek({ left }: { left: boolean }) {
  const { peek, setOpen } = useSocial();
  useEffect(() => {
    if (!peek) return;
    const timer = setTimeout(() => useSocial.setState((s) => (s.peek === peek ? { peek: null } : s)), PEEK_MS);
    return () => clearTimeout(timer);
  }, [peek]);
  return (
    <AnimatePresence>
      {peek && (
        <motion.button
          key={peek.id} type="button" onClick={() => setOpen(true)}
          className={`pointer-events-auto absolute top-0 line-clamp-3 w-max max-w-[min(15rem,60vw)] rounded-[20px] border-2 border-white bg-cream/95 px-3.5 py-2 text-left text-sm font-bold wrap-anywhere shadow-[0_10px_24px_-10px_rgb(92_58_46/0.5)] ${beside(left)}`}
          initial={{ opacity: 0, x: 20, scale: 0.9 }} animate={{ opacity: 1, x: 0, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} transition={spring}
        ><span role="status">{peek.name}: {peek.text}</span></motion.button>
      )}
    </AnimatePresence>
  );
}

/** Reactions and chat, for when two people share a kitchen. */
export function Social() {
  const screen = useGame((s) => s.screen);
  const buddy = useGame((s) => s.room?.players.find((p) => p.id !== s.me.id));
  const writing = useGame((s) => s.card !== null);
  const partying = useGame((s) => s.phase === 'celebrate');
  const left = screen === 'build';
  const { open, unread, floating, setOpen } = useSocial();
  const [reacting, setReacting] = useState(false);
  if (!buddy || writing || (screen !== 'build' && screen !== 'lobby')) return null;
  return (
    <aside aria-label="You and your buddy" className="pointer-events-none absolute inset-0 z-[45]">
      <div className="absolute inset-y-0 left-[16%] w-[58%] sm:left-[32%] sm:w-[32%]">
        {floating.map((f) => <Floater key={f.key} id={f.key} by={f.by} reaction={f.reaction} x={f.x} />)}
      </div>
      <AnimatePresence>
        {open
          ? <ChatPanel key="chat" buddy={buddy.name} left={left} />
          : (
            <motion.div
              key="buttons" className={`absolute flex flex-col gap-2 ${left ? `left-3 sm:left-5 ${partying ? 'top-[8.2rem] md:max-xl:top-[12.5rem]' : 'top-[8.2rem]'}` : 'top-[4.6rem] right-3 sm:right-5 lg:top-[5.5rem]'} short:top-[6.9rem] short:right-auto short:left-5`}
              initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }} transition={spring}
            >
              <div className="pointer-events-auto relative">
                <RoundButton big label={reacting ? 'Put reactions away' : 'React'} icon={reacting ? 'close' : 'heart'} onClick={() => setReacting(!reacting)} />
                <AnimatePresence>{reacting && <ReactionBar left={left} />}</AnimatePresence>
              </div>
              <div className="pointer-events-auto relative">
                <RoundButton big label={unread ? `Open chat, ${unread} new` : 'Open chat'} icon="chat" onClick={() => setOpen(true)} />
                {unread > 0 && <span aria-hidden className="pointer-events-none absolute -top-1 -right-1 grid h-6 min-w-6 place-items-center rounded-full border-2 border-white bg-strawberry px-1 text-xs font-bold tabular-nums">{unread > 9 ? '9+' : unread}</span>}
                <Peek left={left} />
              </div>
            </motion.div>
          )}
      </AnimatePresence>
    </aside>
  );
}
