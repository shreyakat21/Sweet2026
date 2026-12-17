import { parseSavedCake, type SavedCake } from '@sweet/shared';

/** Each cake has its own entry, so one damaged cake can't take the others with it. */
const PREFIX = 'sweet2026-cake-';

export function loadCakes(): SavedCake[] {
  const cakes: SavedCake[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key?.startsWith(PREFIX)) continue;
      try {
        const cake = parseSavedCake(JSON.parse(localStorage.getItem(key)!));
        if (cake && key === PREFIX + cake.id) cakes.push(cake);
      } catch { /* not a cake we can read */ }
    }
  } catch { /* storage is blocked */ }
  return cakes.sort((a, b) => b.savedAt - a.savedAt);
}

/** Null when it worked, otherwise what to tell the player. */
export function storeCake(cake: SavedCake): string | null {
  try {
    localStorage.setItem(PREFIX + cake.id, JSON.stringify(cake));
    return null;
  } catch (e) {
    return e instanceof DOMException && e.name === 'QuotaExceededError'
      ? 'Your cake shelf is full. Remove an old cake from Saved Cakes to make room.'
      : "Your browser isn't letting us save here. You can still download a picture.";
  }
}

export function removeCake(id: string): void {
  try { localStorage.removeItem(PREFIX + id); } catch { /* storage is blocked */ }
}
