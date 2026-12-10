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
                     assistant.ts (Gemini, the mic), moodboard.ts (Claude + Unsplash), link-preview.ts, health.ts
src/components/      WashiTape, TapedCard, StickyNote, Polaroid, Doodles, BottomSheet, Layout, MicButton…
src/pages/           one file per page
src/lib/             db (Dexie schema), types, seed, backup, dates, random, confetti, nav
                     calendar (grid + day items), store (all writes), notify (reminders), habits, moods,
                     voice + assistant (Gemini) + dateParser/intent (fallback) + voiceActions (the mic), ai (/api client),
                     google (Calendar sync), cycle + pin (private tracker), people, photos, stickers
src/hooks/           useSettings, useMotionOK…
```

### Adding things later
- **New page**: add a line to `src/lib/nav.ts` and a `<Route>` in `src/App.tsx`.
- **New table**: add it to `PlannerDB` in `src/lib/db.ts` with a new `this.version(n)` block.
- **New colour**: add it to `tailwind.config.ts` and to `PASTELS` / the maps in `src/lib/random.ts`.
- Use `<TapedCard seed={id}>` for anything that should look taped on. The seed keeps its tape and tilt stable.
- **New sticker**: add an entry to `BUILTIN_STICKERS` in `src/lib/stickers.tsx` (SVG, viewBox 0 0 100 100).
- **Stickers on a new page**: `useStickerPage(stickers, save)` + `<StickerCanvas>` over the page + `<StickerDrawer>`.

## Talking to the mic 🎙️
Tap the mic and speak (Chrome, Edge and Safari; elsewhere it offers a text box).
**Gemini** (`/api/assistant`, key `GEMINI_API_KEY`) works out what you mean and pulls out clean details:
“Can you add my dad's birthday on 23rd July?” → *🎂 Dad · 23 July*. One sentence can create several things
(“add mom & dad's anniversary on 2 March and remind me to book dinner the day before at 7”), and a plain
question just gets an answer. You always see editable cards before anything is saved.
If Gemini isn't available, a built-in keyword parser takes over:

| Say something like | Makes |
|---|---|
| "remind me to call mom next Friday at 5pm", "set a timer for 10 minutes" | 📌 Reminder |
| "note that the wifi password is…", "write down…" | 📝 Note on that date |
| "dentist appointment on 14 January at 11", "party Saturday 8pm" | 🗓️ Event |
| "I need to renew my passport by 20th Jan", "add a task to…" | ☑️ To-do |
| "brain dump learn pottery", "random thought…" | 🧠 Brain dump |
| "I'm grateful for sunny mornings" | 🫙 Today's gratitude |
| "Riya's birthday is on 12 March" | 🎂 People |
| "my period started yesterday", "period ended today" | 🌸 Cycle log |
| "countdown to Goa trip on 12 February" | ⏳ Countdown |
| "make a moodboard for my Goa trip…", "I imagine…" | 🎨 AI moodboard |

Dates without a year mean 2027 (or the next upcoming one once 2027 has started). "At 5" means 5 pm.

## Cloud sync (Neon) ☁️
Connect a Neon database in Vercel (SETUP.md §5), then Settings → Cloud sync → create a sync password.
Every device that knows the password shares the same planner, photos included. `/api/cloud` stores records in
Postgres (last write wins); `src/lib/cloud.ts` keeps an outbox of local changes and pulls others' changes.
The cycle tracker never leaves the device.

## Privacy
- Data lives in your browser's IndexedDB, and (if you turn on cloud sync) in your own Neon database, protected by your sync password.
- Cycle-tracker data never leaves the device and never syncs.
- API keys are only read by `/api` functions on the server, never in frontend code.

## Build progress
- [x] Stage 1: design system, layout, navigation, data layer, sample data, backup
- [x] Stage 2: Home calendar + home widgets
- [x] Stage 3: Journal + sticker drawer
- [x] Stage 4: Bucket list + moodboards (manual, then AI)
- [x] Stage 5: People
- [x] Stage 6: Cycle tracker
- [x] Stage 7: Google Calendar sync
- [x] Stage 8: Voice
