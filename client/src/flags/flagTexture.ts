import * as THREE from 'three';
import '@fontsource/patrick-hand/latin-400.css';
import '@fontsource/patrick-hand/latin-ext-400.css';
import { colors } from '@sweet/shared';

const FONT = "'Patrick Hand', 'Comic Sans MS', sans-serif";
const W = 640;
const H = 320;
const BOX = { x: 44, w: 520, h: 250 };

let ready: Promise<unknown> | null = null;
/** Canvas text needs the font loaded first; it falls back quietly if it can't be. */
export const flagFontReady = (): Promise<unknown> =>
  (ready ??= document.fonts.load(`60px ${FONT}`, 'Aa1é').catch(() => undefined));

function wrap(c: CanvasRenderingContext2D, text: string): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const tried = line ? `${line} ${word}` : word;
    if (line && c.measureText(tried).width > BOX.w) {
      lines.push(line);
      line = word;
    } else line = tried;
  }
  lines.push(line);
  return lines;
}

/** Cloth with stitched edges and the accomplishment written as large as it fits. */
export function drawFlag(text: string, color: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d')!;
  c.fillStyle = color;
  c.fillRect(0, 0, W, H);
  c.strokeStyle = colors.cream;
  c.lineWidth = 6;
  c.lineCap = 'round';
  c.setLineDash([16, 15]);
  c.strokeRect(20, 18, W - 40, H - 36);
  c.setLineDash([]);

  let size = 118;
  let lines: string[] = [];
  for (; size > 34; size -= 4) {
    c.font = `${size}px ${FONT}`;
    lines = wrap(c, text);
    const widest = Math.max(...lines.map((l) => c.measureText(l).width));
    if (widest <= BOX.w && lines.length * size * 0.98 <= BOX.h) break;
  }
  c.fillStyle = '#4a2a20';
  c.strokeStyle = '#4a2a20';
  c.lineWidth = size * 0.028;
  c.lineJoin = 'round';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  lines.forEach((l, i) => {
    const y = H / 2 + (i - (lines.length - 1) / 2) * size * 0.98;
    c.fillText(l, BOX.x + BOX.w / 2, y, BOX.w);
    c.strokeText(l, BOX.x + BOX.w / 2, y, BOX.w);
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}
