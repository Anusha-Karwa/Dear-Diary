# my 2027 ✿ a little planner

A private, cutesy, scrapbook-style planner for 2027. One user, no accounts:
everything is stored on your device in IndexedDB. A tiny serverless backend
(`/api`) holds the secret API keys for the AI moodboard and Unsplash.

## Run it

```bash
npm install
npm run dev          # frontend only → http://localhost:5173
```

To run the `/api` functions too (needed for AI moodboards from stage 4):

```bash
npm i -g vercel
cp .env.example .env.local   # fill in your keys, see SETUP.md
vercel dev                   # frontend + /api → http://localhost:3000
```

`npm run dev` proxies `/api` to `localhost:3000`, so you can also run `vercel dev`
in one terminal and `npm run dev` in another.

Other scripts: `npm run build`, `npm run preview`, `npm run typecheck` (checks the app and /api).

**Live site:** https://dear-diary-hello.vercel.app (every push to `main` deploys automatically).

## Stack

React 18 + Vite + TypeScript · Tailwind CSS (palette and fonts live in `tailwind.config.ts`) ·
Framer Motion · date-fns · chrono-node · Dexie.js (IndexedDB) · React Router · Vercel functions.

## Folder map

```
api/                 serverless functions (secret keys live only here)
                     moodboard.ts (Claude + Unsplash), link-preview.ts, health.ts
src/components/      WashiTape, TapedCard, StickyNote, Polaroid, Doodles, BottomSheet, Layout, MicButton…
src/pages/           one file per page
src/lib/             db (Dexie schema), types, seed, backup, dates, random, confetti, nav
                     calendar (grid + day items), store (all writes), notify (reminders), habits, moods
                     (voice, dateParser, ai, google arrive with their stages)
src/hooks/           useSettings, useMotionOK…
```

### Adding things later
- **New page**: add a line to `src/lib/nav.ts` and a `<Route>` in `src/App.tsx`.
- **New table**: add it to `PlannerDB` in `src/lib/db.ts` with a new `this.version(n)` block.
- **New colour**: add it to `tailwind.config.ts` and to `PASTELS` / the maps in `src/lib/random.ts`.
- Use `<TapedCard seed={id}>` for anything that should look taped on. The seed keeps its tape and tilt stable.
- **New sticker**: add an entry to `BUILTIN_STICKERS` in `src/lib/stickers.tsx` (SVG, viewBox 0 0 100 100).
- **Stickers on a new page**: `useStickerPage(stickers, save)` + `<StickerCanvas>` over the page + `<StickerDrawer>`.

## Privacy
- All data stays in your browser's IndexedDB. Export a JSON backup from Settings regularly.
- Cycle-tracker data never leaves the device and never syncs.
- API keys are only read by `/api` functions on the server, never in frontend code.

## Build progress
- [x] Stage 1: design system, layout, navigation, data layer, sample data, backup
- [x] Stage 2: Home calendar + home widgets
- [x] Stage 3: Journal + sticker drawer
- [x] Stage 4: Bucket list + moodboards (manual, then AI)
- [x] Stage 5: People
- [x] Stage 6: Cycle tracker
- [ ] Stage 7: Google Calendar sync
- [ ] Stage 8: Voice
