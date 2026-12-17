import * as THREE from 'three';
import { colors } from '@sweet/shared';

function canvasTexture(size: number, draw: (c: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const c = canvas.getContext('2d');
  if (!c) throw new Error('2D canvas is not available');
  draw(c);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

/** One gingham check, with fine woven threads. */
export function ginghamTexture(): THREE.CanvasTexture {
  return canvasTexture(256, (c) => {
    const h = 128;
    c.fillStyle = '#fff8ef';
    c.fillRect(0, 0, 256, 256);
    c.fillStyle = colors.strawberry;
    c.globalAlpha = 0.5;
    c.fillRect(0, 0, h, 256);
    c.fillRect(0, 0, 256, h);
    c.globalAlpha = 0.07;
    c.fillStyle = '#ffffff';
    for (let i = 0; i < 256; i += 8) {
      c.fillRect(i, 0, 3, 256);
      c.fillRect(0, i, 256, 3);
    }
  });
}

export function woodTexture(): THREE.CanvasTexture {
  return canvasTexture(512, (c) => {
    c.fillStyle = '#dba36c';
    c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 46; i++) {
      const y = (i / 46) * 512;
      c.strokeStyle = i % 3 === 0 ? '#b97c48' : '#e9b981';
      c.globalAlpha = 0.25 + ((i * 37) % 10) / 28;
      c.lineWidth = 2 + ((i * 13) % 5);
      c.beginPath();
      for (let x = 0; x <= 512; x += 16) {
        // Whole sine cycles keep the pattern seamless.
        const w = Math.sin((x / 512) * Math.PI * 2 + i * 0.35) * 9 + Math.sin((x / 512) * Math.PI * 4 + i) * 3;
        c.lineTo(x, y + w);
      }
      c.stroke();
    }
  });
}
