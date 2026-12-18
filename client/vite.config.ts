import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

const mediapipe = dirname(createRequire(import.meta.url).resolve('@mediapipe/tasks-vision'));

/** Chat apps only show a link's picture when they're given its full address, which is known once there's a site. */
function linkPreview(site: string | undefined): Plugin {
  return {
    name: 'link-preview',
    transformIndexHtml: () => {
      if (!site) return [];
      const home = `${site.replace(/\/+$/, '')}/`;
      // No og:url: apps may open it in place of the link that was shared, losing the cake or room after the #.
      const tags = {
        'og:type': 'website', 'og:image': `${home}preview.jpg`, 'og:image:width': '1200', 'og:image:height': '630',
        'og:image:alt': 'A three-tier cake covered in strawberries and little flags, next to the words Sweet 2026',
      };
      return [
        ...Object.entries(tags).map(([property, content]) => ({ tag: 'meta', attrs: { property, content }, injectTo: 'head' as const })),
        { tag: 'meta', attrs: { name: 'twitter:card', content: 'summary_large_image' }, injectTo: 'head' as const },
      ];
    },
  };
}

const proxy = { '/socket.io': { target: 'http://localhost:3180', ws: true } };

export default defineConfig({
  // GitHub Pages serves the game from a folder named after the repo.
  base: process.env.BASE_PATH || '/',
  plugins: [react(), tailwindcss(), linkPreview(process.env.SITE_URL)],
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
