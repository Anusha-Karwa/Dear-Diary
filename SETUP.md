# Setup: keys & deploying

You need three things. All are free to start.

| What | Where it goes | Used for |
|---|---|---|
| Google OAuth Client ID | `VITE_GOOGLE_CLIENT_ID` | Google Calendar sync (frontend, safe to expose) |
| Anthropic API key | `ANTHROPIC_API_KEY` (server only) | AI moodboards |
| Unsplash access key | `UNSPLASH_ACCESS_KEY` (server only) | Moodboard photos |

Optional: `ANTHROPIC_MODEL` to choose the Claude model (defaults to `claude-opus-5-5`). On models that support it, the moodboard function opts into Anthropic's server-side refusal fallback (`fallbacks: "default"`), so a request a safety filter declines is retried on a fallback model instead of failing.

> ⚠️ Never prefix the Anthropic or Unsplash keys with `VITE_`. Anything starting with `VITE_` is bundled into the website for anyone to read.

## 1. Google OAuth Client ID
1. Open <https://console.cloud.google.com/> and create a project (e.g. "my-2027-planner").
2. **APIs & Services → Library** → search **Google Calendar API** → **Enable**.
3. **APIs & Services → OAuth consent screen** → User type **External** → fill in the app name and your email.
   - Add the scope `https://www.googleapis.com/auth/calendar.events`.
   - Under **Test users**, add your own Google account. (In "Testing" mode only test users can sign in, which is perfect for a private app.)
4. **APIs & Services → Credentials → Create credentials → OAuth client ID**.
   - Application type: **Web application**.
   - **Authorized JavaScript origins**: `http://localhost:5173`, `http://localhost:3000` and your Vercel URL (e.g. `https://my-2027.vercel.app`).
   - You don't need redirect URIs (the app uses the Google Identity Services token client).
5. Copy the **Client ID** (ends in `.apps.googleusercontent.com`) into `VITE_GOOGLE_CLIENT_ID`.
6. In the planner: **Settings → Google Calendar → Connect**. Google sign-in tokens last about an hour; when one expires the calendar shows **🔑 reconnect**: tap it.

What syncs: events, reminders (as events with a pop-up alert) and to-dos that have a date, both ways for events. Birthdays/anniversaries only if you switch on *Sync birthdays* in Settings **and** tick sync on that person. The cycle tracker never syncs. Sample data is never sent.

## 2. Anthropic API key
1. Go to <https://console.anthropic.com/> → sign in → **Settings → API keys → Create key**.
2. Add a little credit under **Billing**. A moodboard costs a fraction of a cent.
3. Put the key in `ANTHROPIC_API_KEY`.

## 3. Unsplash access key
1. Go to <https://unsplash.com/developers> → **Your apps → New Application** → accept the guidelines.
2. Copy the **Access Key** (not the Secret key) into `UNSPLASH_ACCESS_KEY`.
3. Demo apps get 50 requests/hour, plenty for personal use. The app shows the photographer credits Unsplash requires.

## Local env file
```bash
cp .env.example .env.local
# then edit .env.local
```
`vercel dev` reads `.env.local` for the `/api` functions; Vite reads the `VITE_` variables from it.

## Adding the keys to your live site (Vercel)
Your project **dear-diary-hello** is already connected to GitHub and deploys on every push to `main`.
1. Open <https://vercel.com> → project **dear-diary-hello** → **Settings → Environment Variables**.
2. Add `ANTHROPIC_API_KEY` and `UNSPLASH_ACCESS_KEY` (and `VITE_GOOGLE_CLIENT_ID` for stage 7) for **Production** and **Preview**.
3. **Deployments** → the latest one → **⋯ → Redeploy**, so the new variables are picked up.
4. Check <https://dear-diary-hello.vercel.app/api/health>: it should say `"anthropic": true, "unsplash": true`.

## Deploy to Vercel (from scratch)
1. Push this folder to a GitHub repo (keep it private if you like).
2. Go to <https://vercel.com/new>, import the repo. Vercel detects Vite automatically.
3. Before deploying, open **Environment Variables** and add:
   `VITE_GOOGLE_CLIENT_ID`, `ANTHROPIC_API_KEY`, `UNSPLASH_ACCESS_KEY` (and optionally `ANTHROPIC_MODEL`).
4. Click **Deploy**. Then add the deployed URL to the Google OAuth client's **Authorized JavaScript origins** (step 1.4).
5. On your phone, open the site and use **Share → Add to Home Screen** for an app-like icon.

Or from the CLI:
```bash
vercel                # first deploy, links the project
vercel env add ANTHROPIC_API_KEY
vercel env add UNSPLASH_ACCESS_KEY
vercel env add VITE_GOOGLE_CLIENT_ID
vercel --prod
```

### Note on data
Your planner data lives in the browser you use it in. Data on your phone and on your laptop are separate.
Use **Settings → Export / Import backup** to move it between them.
