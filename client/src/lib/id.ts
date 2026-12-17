/** Random id. Browsers only offer randomUUID on https and localhost, and a phone on home wifi has neither. */
export const newId = (): string => crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
