import { isObject, parseSavedCake, STEPS, type Baker, type SavedCake } from '@sweet/shared';

/** A solo cake in progress. Kept per tab, so two tabs never overwrite each other's. */
const KEY = 'sweet2026-draft';

export interface Draft extends Pick<SavedCake, 'id' | 'cake' | 'flags' | 'candle'> {
  bakers: Baker[];
  step: number;
  reached: number;
  /** Whether the baking screen was open. */
  baking: boolean;
}

const stepIn = (v: unknown): number => (Number.isInteger(v) && STEPS[v as number] ? (v as number) : 0);

export function readDraft(): Draft | null {
  try {
    const v: unknown = JSON.parse(sessionStorage.getItem(KEY) ?? 'null');
    const saved = parseSavedCake(isObject(v) ? { ...v, version: 1, savedAt: 0 } : null);
    if (!saved || !isObject(v)) return null;
    const reached = stepIn(v.reached);
    return { ...saved, reached, step: Math.min(stepIn(v.step), reached), baking: v.baking === true };
  } catch { return null; }
}

export function writeDraft(draft: Draft | null): void {
  try {
    if (draft) sessionStorage.setItem(KEY, JSON.stringify(draft));
    else sessionStorage.removeItem(KEY);
  } catch { /* private window */ }
}
