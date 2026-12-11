import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import type { Plugin } from 'vite';

/**
 * Writes /sw.js for the installed app: the service worker template plus the list of every
 * built file (so all pages work offline) and a version that changes whenever they do.
 */
function serviceWorker(): Plugin {
  return {
    name: 'planner-sw',
    apply: 'build',
    generateBundle(_opts, bundle) {
      const assets = Object.keys(bundle).filter((f) => f.startsWith('assets/')).map((f) => '/' + f).sort();
      const version = 'planner-' + createHash('sha256').update(assets.join()).digest('hex').slice(0, 10);
      const template = readFileSync(path.resolve(__dirname, 'src/sw-template.js'), 'utf8');
      const source = `self.__VERSION__ = ${JSON.stringify(version)};\nself.__ASSETS__ = ${JSON.stringify(assets)};\n${template}`;
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}

// When running `vercel dev`, the /api functions are served on the same origin.
// When running plain `npm run dev`, /api requests are proxied to `vercel dev` on :3000 if it is running.
export default defineConfig({
  plugins: [react(), serviceWorker()],
  resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
  build: {
    rollupOptions: {
      output: {
        // libraries change rarely: separate chunks stay cached between deploys
        manualChunks: {
          react: ['react', 'react-dom', 'react-router-dom'],
          motion: ['framer-motion'],
          data: ['dexie', 'dexie-react-hooks', 'date-fns'],
        },
      },
    },
  },
  server: {
    proxy: { '/api': { target: 'http://localhost:3000', changeOrigin: true } },
  },
});
