# Deploying CourtSide (free tiers)

```
Browser ──► Vercel (static client + PWA)  ──/api/* rewrite──►  Render (Express API, free)
                    │                                              │
                    └────────── Supabase Auth / Postgres ◄─────────┘  (user data, RLS)
```

The browser only ever talks to the Vercel domain (plus Supabase for sign-in). Vercel forwards `/api/*` to
Render, so the service worker can cache the API (it's same-origin) and no CORS setup is needed.

## Free-tier limits (checked 2026-12-07)

| Service | Plan | Limits that matter |
|---|---|---|
| **Render** | Free web service | Sleeps after **15 min** without traffic and takes **about 1 min** to wake (the app shows "Starting the CourtSide server…" and serves saved data meanwhile). **750 instance hours/month**; if they run out, free services are suspended until the next month. Ephemeral filesystem, so the in-memory cache resets on every wake. |
| **Vercel** | Hobby | **Personal, non-commercial use only**. About 100 GB bandwidth per month (third-party figure). Commercial use requires Pro. |
| **Supabase** | Free | Project **pauses after 1 week** without database activity (restore from the dashboard). 50,000 monthly active users, 500 MB database, 2 active projects. |
| **GitHub Actions** | Free | Public repos unlimited; private repos 2,000 minutes/month. CI uses about 6 minutes per push. |

Sources: [Render free tier](https://render.com/docs/free) · [Vercel Hobby](https://vercel.com/docs/plans/hobby) · [Vercel fair use](https://vercel.com/docs/limits/fair-use-guidelines) · [Supabase pausing](https://supabase.com/docs/guides/platform/free-project-pausing) · [Supabase billing](https://supabase.com/docs/guides/platform/billing-on-supabase)

## 1. Put the code on GitHub

Create an empty repository (private is fine), then push this project to it. `.env` files are git-ignored. Never
commit keys.

## 2. API on Render

1. Render dashboard → **New → Blueprint** → choose the repository. Render reads [`render.yaml`](../render.yaml)
   (free plan, Frankfurt, Node 22, health check `/api/health`).
2. Fill in the variables marked `sync: false`:
   - `CLIENT_ORIGIN`: your Vercel URL, e.g. `https://courtside.vercel.app` (add it after step 3 if you don't know it yet)
   - `SUPABASE_URL`, `SUPABASE_ANON_KEY`: same values as `server/.env`
   - `BALLDONTLIE_API_KEY`, `SPORTSCORE_API_KEY`: optional; leave empty
3. Deploy, then open `https://<your-service>.onrender.com/api/health`. It should return `{"data":{"status":"ok"…}}`.
4. If the service URL is **not** the one in `vercel.json` (currently `https://courtside-api-al33.onrender.com`), change the `/api/:path*` destination in
   [`vercel.json`](../vercel.json) to match, and push.

## 3. Client on Vercel

1. Vercel dashboard → **Add New → Project** → import the repository. Keep the **root directory** as the repository root;
   build settings come from [`vercel.json`](../vercel.json) (`npm run build -w client` → `client/dist`).
2. Environment variables (Production and Preview):
   - `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`: same values as `client/.env`
   - Leave `VITE_API_BASE_URL` **unset**, because the `/api` rewrite handles it
3. Deploy. Security headers (CSP, frame denial, referrer policy) and `sw.js` caching rules come from `vercel.json`.

## 4. Supabase auth URLs

Authentication → URL Configuration:
- **Site URL**: your Vercel URL
- **Redirect URLs**: add `https://<your-vercel-domain>/**` (keep the localhost entry for development)

## 5. Check the live site

- [ ] `https://<vercel-domain>/api/health` returns ok (the first request after a quiet period takes about a minute)
- [ ] Home shows today's games; a match centre opens
- [ ] Sign in works; favourites sync
- [ ] On a phone: Settings → Install app (Android Chrome) or Share → Add to Home Screen (iPhone)
- [ ] Turn on airplane mode: viewed pages still open with the "saved data" banner

## Optional: keeping the API awake

A scheduled ping every 14 minutes keeps a free Render service warm. One always-on service uses about 744 of the 750
monthly hours, so it fits, but it leaves no room for a second free service. A sleeping instance is free and the app
handles wake-ups, so this is off by default.

## Rollback

Both Render and Vercel keep previous deploys: **Deploys → (older deploy) → Rollback / Promote**.
