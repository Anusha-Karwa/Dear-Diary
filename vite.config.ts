import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

// When running `vercel dev`, the /api functions are served on the same origin.
// When running plain `npm run dev`, /api requests are proxied to `vercel dev` on :3000 if it is running.
export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
  server: {
    proxy: { '/api': { target: 'http://localhost:3000', changeOrigin: true } },
  },
});
