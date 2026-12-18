import { touch } from './touch';

/** Phones have their own share sheet, which beats copying and pasting. */
export const canSend = touch && 'share' in navigator;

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

/** True once the text is on the clipboard. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch { return oldCopy(text); }
}

/** Opens the share sheet. Closing it counts as a failure to the browser, and needs no reply. */
export function send(data: ShareData): void {
  navigator.share(data).catch(() => {});
}
