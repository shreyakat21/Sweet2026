import { create } from 'zustand';
import { MAX_CHAT_LINES, type ChatLine, type Reaction } from '@sweet/shared';
import { sound } from '../lib/sound';

interface Floating {
  key: number;
  by: string;
  reaction: Reaction;
  /** Where it starts, as a fraction of the way across the cake. */
  x: number;
}

interface Social {
  chat: ChatLine[];
  open: boolean;
  unread: number;
  /** The newest message, shown for a moment while the chat is closed. */
  peek: ChatLine | null;
  floating: Floating[];
  setOpen: (open: boolean) => void;
  hear: (line: ChatLine, mine: boolean) => void;
  /** Take the server's copy of the chat. `returning` means some of it may have been missed. */
  catchUp: (chat: ChatLine[], returning: boolean) => void;
  float: (by: string, reaction: Reaction) => void;
  landed: (key: number) => void;
  clear: () => void;
}

/** Plenty for two people hammering the heart, without burying the cake. */
const MAX_FLOATING = 14;
let count = 0;
const empty = { chat: [], open: false, unread: 0, peek: null, floating: [] };

/** What two bakers say to each other. Lives only as long as their room. */
export const useSocial = create<Social>((set, get) => ({
  ...empty,
  setOpen: (open) => set({ open, peek: null, ...(open && { unread: 0 }) }),
  hear: (line, mine) => {
    const { open, chat } = get();
    if (chat.some((l) => l.id === line.id)) return;
    const news = !open && !mine;
    set((s) => ({ chat: [...s.chat, line].slice(-MAX_CHAT_LINES), ...(news && { unread: s.unread + 1, peek: line }) }));
    if (!mine) sound.plop();
  },
  catchUp: (chat, returning) => set((s) => {
    if (!returning) return { ...empty, chat };
    const known = new Set(s.chat.map((l) => l.id));
    const missed = chat.filter((l) => !known.has(l.id));
    return { chat: [...s.chat, ...missed].slice(-MAX_CHAT_LINES), unread: s.open ? 0 : s.unread + missed.length, peek: s.open ? null : missed.at(-1) ?? s.peek };
  }),
  float: (by, reaction) => {
    set((s) => ({ floating: [...s.floating, { key: ++count, by, reaction, x: Math.random() }].slice(-MAX_FLOATING) }));
    sound.plop();
  },
  landed: (key) => set((s) => ({ floating: s.floating.filter((f) => f.key !== key) })),
  clear: () => set(empty),
}));
