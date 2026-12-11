import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';
import { seedIfEmpty } from './lib/seed';

// installed app: keep a copy for offline use (only in the built site, not while developing)
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => {}); });
}

// Seed sample data on first run (no-op afterwards), then render.
seedIfEmpty()
  .catch((e) => console.error('Seeding failed', e))
  .finally(() => {
    createRoot(document.getElementById('root')!).render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
  });
