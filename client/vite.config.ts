import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const mediapipe = dirname(createRequire(import.meta.url).resolve('@mediapipe/tasks-vision'));

const proxy = { '/socket.io': { target: 'http://localhost:3180', ws: true } };

export default defineConfig({
  // GitHub Pages serves the game from a folder named after the repo.
  base: process.env.BASE_PATH || '/',
  plugins: [react(), tailwindcss()],
  // The package doesn't export its wasm files, so point at them directly and serve them ourselves.
  resolve: { alias: { 'mediapipe-wasm': join(mediapipe, 'wasm') } },
  optimizeDeps: { include: ['@mediapipe/tasks-vision'], exclude: ['mediapipe-wasm'] },
  server: {
    port: 5180,
    strictPort: true,
    proxy,
  },
  preview: { proxy },
  worker: { format: 'es' },
  build: { chunkSizeWarningLimit: 2200 },
});
