# SONORA — public website (free launch)

**Listen beyond boundaries.** Community music platform by Shivam Sah (@clutchy_fx):
anyone uploads songs from their device, everyone listens and downloads, optional
sign-in for “Uploaded by name @handle” credit, guest-first, ad-free, Spotify-like
UI in SONORA's own rose/violet identity.

Stack (all free tiers): **Next.js on Vercel Hobby** + **Supabase Free**
(Postgres + Auth) + **Cloudflare R2 Free** (audio storage, free egress).
No card needed. You get a free `https://<name>.vercel.app` link anyone can open.

---

## Deploy it free, step by step (≈30–45 minutes)

You need four free accounts, all in your own name. Never share passwords or
secret keys with anyone — you only paste keys into Vercel's env settings.

### 1. GitHub — put the code online
1. Create a free account at github.com (skip if you have one).
2. Click **New repository**, name it `sonora-web`, keep it **Private** or Public (your choice), create it.
3. Upload this whole `sonora-web` folder: either drag-and-drop via
   **Add file → Upload files**, or with git:
   ```bash
   cd sonora-web
   git init && git add . && git commit -m "SONORA public website"
   git branch -M main
   git remote add origin https://github.com/<your-username>/sonora-web.git
   git push -u origin main
   ```
   (`.env` files are git-ignored; never commit real keys.)

### 2. Supabase — database + accounts (free)
1. Create a free account at supabase.com → **New project** (name: `sonora`, pick a strong database password and save it somewhere safe, region: closest to Nepal, e.g. Singapore/Mumbai if offered).
2. Wait for the project to finish provisioning.
3. Open **SQL Editor → New query**, paste the entire contents of
   `supabase/migrations/0001_init.sql`, click **Run**. You should see “Success”.
4. Open **Settings → API** and copy three values for step 5:
   - Project URL → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon` / publishable key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role` / secret key → `SUPABASE_SERVICE_ROLE_KEY` (keep secret!)
5. Optional but recommended: **Authentication → Providers → Email** — decide if
   email confirmation is on. Free Supabase sends very few auth emails per hour;
   for a small launch you may turn **Confirm email OFF** so sign-ups work instantly.

### 3. Cloudflare R2 — song storage (free, no bandwidth bills)
1. Create a free account at dash.cloudflare.com.
2. Go to **R2** in the sidebar. (Cloudflare may ask to enable R2 on the free plan — no card should be required for the free tier; if it insists on a card, stop and tell Muse.)
3. **Create bucket**, name it exactly `sonora-audio`.
4. Note your **Account ID** (shown on the R2 overview page) → `R2_ACCOUNT_ID`.
5. **Manage R2 API Tokens → Create API token**: permission **Object Read & Write**,
   scope it to the `sonora-audio` bucket. Copy the Access Key ID and Secret
   Access Key (shown once) → `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`.
6. **CORS (important — uploads fail without this):** open the bucket →
   **Settings → CORS Policy → Add** and paste:
   ```json
   [
     {
       "AllowedOrigins": ["https://*.vercel.app", "http://localhost:3000"],
       "AllowedMethods": ["GET", "PUT", "HEAD"],
       "AllowedHeaders": ["Content-Type"],
       "ExposeHeaders": ["ETag"],
       "MaxAgeSeconds": 3600
     }
   ]
   ```
   After deploying, you can tighten `https://*.vercel.app` to your exact domain,
   e.g. `https://sonora.vercel.app`.

### 4. Vercel — hosting (free Hobby)
1. Create a free account at vercel.com, signing in **with GitHub**.
2. **Add New → Project**, import your `sonora-web` repository.
3. Framework preset should auto-detect **Next.js**. Don't deploy yet — first add env vars.

### 5. Environment variables
In the Vercel project setup (or later under **Settings → Environment Variables**),
add every variable from `.env.example` with the values you copied:

| Variable | Where it came from |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase Settings → API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase Settings → API |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase Settings → API (secret) |
| `R2_ACCOUNT_ID` | Cloudflare R2 overview |
| `R2_ACCESS_KEY_ID` | R2 API token |
| `R2_SECRET_ACCESS_KEY` | R2 API token (secret) |
| `R2_BUCKET` | `sonora-audio` |
| `NEXT_PUBLIC_SITE_URL` | your final `https://….vercel.app` URL (optional) |

Apply them to **Production** (and Preview if you like), then click **Deploy**.

### 6. First run + make yourself admin
1. Open your `https://<name>.vercel.app` link. Home should load with the
   community shelves (empty at first — that's correct).
2. **Sign in → Create account** with your name and handle (e.g. `clutchy_fx`).
3. In Supabase **SQL Editor**, run (replace the handle if needed):
   ```sql
   update public.profiles set role = 'admin' where handle = 'clutchy_fx';
   ```
   Refresh SONORA — an **Admin** button appears for moderation/reports.
4. Upload your first track: **Upload → choose file → Public → tick the rights
   box → Upload**. It should appear under “Fresh from the community” with
   “Uploaded by … @clutchy_fx” credit.

### Verify checklist
- [ ] Home loads on phone + desktop, no setup banner
- [ ] Guest (signed out / incognito) can play and download a public track
- [ ] Private track is invisible in incognito and in search
- [ ] Downloads-off public track refuses download but still streams
- [ ] Sign up, like a song, create a playlist, add the song
- [ ] Report a track → it appears in Admin → Hide works
- [ ] Light/dark toggle, queue, shuffle/repeat, seek, volume

---

## Free-tier limits & when to upgrade

| Service | Free includes | Upgrade trigger |
|---|---|---|
| Vercel Hobby | 100 GB transfer/mo, personal/non-commercial use | You start earning money, or traffic outgrows it → Pro $20/mo |
| Supabase Free | 500 MB database, 50k monthly users, **pauses after ~1 week inactive**, no backups | Real users depend on it → Pro from $25/mo (backups, no pausing) |
| Cloudflare R2 | 10 GB storage (≈2,000 songs), free egress always | Storage beyond 10 GB ≈ $0.015/GB-month |

Built-in free-launch guards: 50 MB max per file, daily upload limits
(30/day signed-in, 8/day guest), report rate limits, expiring signed
stream/download links, private tracks owner-only (API + Row Level Security).

## Run locally
```bash
npm install
cp .env.example .env.local   # fill in your keys
npm run dev                  # http://localhost:3000
```
Without keys the app still builds and shows a setup notice instead of crashing.

## Licensed catalogue seeding
`scripts/seed-licensed.mjs` can seed tracks you have **verified rights to stream
and offer as downloads**. Do not seed music merely because it is Creative
Commons if the artist prohibits standalone redistribution (Scott Buckley's
library terms do) — check each artist's terms first.

## Project map
- `app/` — pages (Home, Search, Explore, Library, Upload, uploader profiles,
  Admin, About/Terms/Privacy/Copyright) and API routes
- `components/sonora.tsx` — app shell, sidebar, player/queue, auth modal, track UI
- `lib/server.ts` — Supabase service client, R2 signed URLs, rate limits
- `supabase/migrations/0001_init.sql` — schema, RLS policies, profile trigger

Designed & Conceptualized by [@clutchy_fx](https://www.instagram.com/clutchy_fx/).
