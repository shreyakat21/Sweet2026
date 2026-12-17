import { colors, credit, playerColors, type Flag, type SavedCake } from '@sweet/shared';
import { wrapText } from './canvasText';
import { takePhoto } from './photo';

const W = 1400;
const EDGE = 46;
const PAD = 100;
const PHOTO = { w: W - PAD * 2, h: 1080, y: 330 };
const DISPLAY = "'Fredoka Variable', 'Trebuchet MS', sans-serif";
const BODY = "'Nunito Variable', 'Trebuchet MS', sans-serif";
const HAND = "'Patrick Hand', 'Comic Sans MS', sans-serif";
const LINE = 52;
const GAP = 20;
const tints = [colors.strawberryDeep, '#e59a1c', colors.mintDeep, colors.lavenderDeep];

type Ctx = CanvasRenderingContext2D;
type Subject = Pick<SavedCake, 'cake' | 'flags' | 'candle' | 'bakers' | 'savedAt'>;

export const longDate = (time: number): string => new Intl.DateTimeFormat(undefined, { dateStyle: 'long' }).format(time);

function rounded(c: Ctx, x: number, y: number, w: number, h: number, r: number | number[]) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
}

/** Pink gingham, like the tablecloth. */
function gingham(c: Ctx, height: number) {
  const size = 46;
  c.fillStyle = colors.cream;
  c.fillRect(0, 0, W, height);
  c.fillStyle = 'rgb(247 143 176 / 0.42)';
  for (let x = 0; x < W; x += size * 2) c.fillRect(x, 0, size, height);
  for (let y = 0; y < height; y += size * 2) c.fillRect(0, y, W, size);
}

/** "Sweet 2026" in bouncing iced letters. */
function title(c: Ctx) {
  c.font = `700 150px ${DISPLAY}`;
  c.textAlign = 'left';
  c.lineJoin = 'round';
  const text = 'Sweet 2026';
  let x = (W - c.measureText(text).width) / 2;
  [...text].forEach((letter, i) => {
    const y = 258 + (i % 2 ? 7 : -5);
    c.lineWidth = 26;
    c.strokeStyle = 'rgb(92 58 46 / 0.16)';
    c.strokeText(letter, x, y + 8);
    c.strokeStyle = '#ffffff';
    c.strokeText(letter, x, y);
    x += c.measureText(letter).width;
  });
  x = (W - c.measureText(text).width) / 2;
  [...text].forEach((letter, i) => {
    c.fillStyle = tints[i % tints.length]!;
    c.fillText(letter, x, 258 + (i % 2 ? 7 : -5));
    x += c.measureText(letter).width;
  });
}

/** Shop awning along the top of the photo. */
function awning(c: Ctx) {
  const flaps = 13;
  const x = PAD - 22;
  const w = (W - x * 2) / flaps;
  c.save();
  c.shadowColor = 'rgb(92 58 46 / 0.35)';
  c.shadowBlur = 18;
  c.shadowOffsetY = 8;
  for (let i = 0; i < flaps; i++) {
    c.fillStyle = i % 2 ? colors.cream : colors.strawberry;
    rounded(c, x + i * w, PHOTO.y - 30, w, 116, [i === 0 ? 26 : 0, i === flaps - 1 ? 26 : 0, w / 2, w / 2]);
    c.fill();
  }
  c.restore();
}

function pennant(c: Ctx, x: number, y: number, color: string) {
  c.strokeStyle = colors.caramel;
  c.lineWidth = 6;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(x, y - 24);
  c.lineTo(x, y + 24);
  c.stroke();
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(x + 3, y - 24);
  c.lineTo(x + 46, y - 24);
  c.lineTo(x + 35, y - 9);
  c.lineTo(x + 46, y + 6);
  c.lineTo(x + 3, y + 6);
  c.fill();
}

interface Column { heading?: string; color: string; flags: { flag: Flag; lines: string[] }[] }

const columnHeight = (col: Column): number =>
  (col.heading ? 92 : 0) + col.flags.reduce((sum, f) => sum + f.lines.length * LINE + GAP, 0);

/** One column per baker, or one baker's list split into two even ones. */
function columns(c: Ctx, { flags, bakers }: Subject): Column[] {
  c.font = `46px ${HAND}`;
  const width = (W - PAD * 2 - 60) / 2 - 64;
  const write = (list: Flag[]) => list.map((flag) => ({ flag, lines: wrapText(c, flag.text, width) }));
  const groups = bakers
    .map((b): Column => ({ heading: b.name || 'A mystery baker', color: playerColors[b.color], flags: write(flags.filter((f) => f.playerId === b.id)) }))
    .filter((g) => g.flags.length);
  if (groups.length > 1) return groups;
  const all = write(flags);
  if (!all.length) return [];
  if (all.length < 4) return [{ color: '', flags: all }];
  const half = Math.ceil(all.length / 2);
  return [{ color: '', flags: all.slice(0, half) }, { color: '', flags: all.slice(half) }];
}

function drawColumn(c: Ctx, col: Column, x: number, top: number) {
  let y = top;
  c.textAlign = 'left';
  if (col.heading) {
    c.font = `600 42px ${DISPLAY}`;
    const w = c.measureText(col.heading).width + 56;
    c.fillStyle = col.color;
    rounded(c, x, y, w, 64, 32);
    c.fill();
    c.fillStyle = colors.cocoa;
    c.fillText(col.heading, x + 28, y + 46);
    y += 92;
  }
  for (const { flag, lines } of col.flags) {
    pennant(c, x + 6, y + 28, playerColors[flag.color]);
    c.fillStyle = colors.cocoa;
    c.font = `46px ${HAND}`;
    lines.forEach((line, i) => c.fillText(line, x + 64, y + 40 + i * LINE));
    y += lines.length * LINE + GAP;
  }
}

/** The cake's portrait on a bakery card, with everything written on its flags. */
export async function bakeryCard(subject: Subject): Promise<HTMLCanvasElement> {
  // Canvas text needs its fonts loaded first. It falls back quietly if they can't be.
  await Promise.all([`700 150px ${DISPLAY}`, `600 60px ${DISPLAY}`, `700 40px ${BODY}`, `46px ${HAND}`]
    .map((font) => document.fonts.load(font, 'Aa1é&').catch(() => undefined)));
  const canvas = document.createElement('canvas');
  const c = canvas.getContext('2d')!;
  const cols = columns(c, subject);
  const signed = `Baked by ${credit(subject.bakers)}`;
  const creditY = PHOTO.y + PHOTO.h + 110;
  const listY = creditY + 180;
  const bottom = cols.length ? listY + 60 + Math.max(...cols.map(columnHeight)) : creditY + 90;
  canvas.width = W;
  canvas.height = bottom + 100;

  gingham(c, canvas.height);
  c.save();
  c.shadowColor = 'rgb(92 58 46 / 0.3)';
  c.shadowBlur = 40;
  c.shadowOffsetY = 12;
  c.fillStyle = colors.cream;
  rounded(c, EDGE, EDGE, W - EDGE * 2, canvas.height - EDGE * 2, 64);
  c.fill();
  c.restore();
  c.strokeStyle = colors.strawberry;
  c.lineWidth = 5;
  c.lineCap = 'round';
  c.setLineDash([18, 18]);
  rounded(c, EDGE + 22, EDGE + 22, W - EDGE * 2 - 44, canvas.height - EDGE * 2 - 44, 46);
  c.stroke();
  c.setLineDash([]);
  title(c);

  const photo = takePhoto(subject, PHOTO.w, PHOTO.h, 0.06);
  c.save();
  rounded(c, PAD, PHOTO.y, PHOTO.w, PHOTO.h, 44);
  c.clip();
  c.drawImage(photo, PAD, PHOTO.y);
  c.restore();
  c.strokeStyle = '#ffffff';
  c.lineWidth = 14;
  rounded(c, PAD, PHOTO.y, PHOTO.w, PHOTO.h, 44);
  c.stroke();
  awning(c);

  c.textAlign = 'center';
  c.fillStyle = colors.cocoa;
  let size = 72;
  do c.font = `600 ${size}px ${DISPLAY}`; while (c.measureText(signed).width > W - PAD * 2 && (size -= 4) > 36);
  c.fillText(signed, W / 2, creditY);
  c.fillStyle = colors.cocoaSoft;
  c.font = `700 38px ${BODY}`;
  c.fillText(longDate(subject.savedAt), W / 2, creditY + 60);

  if (cols.length) {
    c.fillStyle = colors.strawberryDeep;
    c.font = `600 48px ${DISPLAY}`;
    c.fillText(cols.length > 1 && cols[0]!.heading ? 'What we did in 2026' : 'What I did in 2026', W / 2, listY);
    const width = (W - PAD * 2 - 60) / 2;
    cols.forEach((col, i) => drawColumn(c, col, cols.length === 1 ? (W - width) / 2 : PAD + i * (width + 60), listY + 50));
  }
  return canvas;
}

/** Draw the card and hand it to the browser as a PNG download. */
export async function downloadCard(subject: Subject): Promise<void> {
  const canvas = await bakeryCard(subject);
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/png'));
  if (!blob) throw new Error('The picture could not be made');
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const names = credit(subject.bakers).normalize('NFKD').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase();
  link.href = url;
  link.download = `sweet-2026${names && `-${names}`}.png`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
