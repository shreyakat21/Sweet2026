import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5180,
    strictPort: true,
    proxy: { '/socket.io': { target: 'http://localhost:3180', ws: true } },
  },
  build: { chunkSizeWarningLimit: 1600 },
});
