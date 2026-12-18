/** Quick reactions, in the order the buttons show them. */
export const reactions = { heart: '💗', clap: '👏', ooh: '😮', laugh: '😂', yum: '😋' } as const;
export type Reaction = keyof typeof reactions;
export const parseReaction = (v: unknown): Reaction | null =>
  (typeof v === 'string' && Object.hasOwn(reactions, v) ? (v as Reaction) : null);

export const MAX_CHAT = 200;
/** Older messages are forgotten. */
export const MAX_CHAT_LINES = 100;

export interface ChatLine {
  id: string;
  by: string;
  /** Their name when they said it. */
  name: string;
  text: string;
  at: number;
}

/** Tidy message: one line, single spaces, at most 200 characters. */
export const cleanChat = (text: string): string =>
  [...text.replace(/[\s\p{Cc}]+/gu, ' ').trim()].slice(0, MAX_CHAT).join('').trim();
