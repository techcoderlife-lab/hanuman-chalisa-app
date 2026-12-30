# Hanuman Chalisa App — Complete Deployment Guide

This guide explains how to run and host the Hanuman Chalisa web app from scratch.
Anyone (a person, ChatGPT, or another developer) can follow it step by step.

- **Live app (current):** https://hanuman-chalisa-app-seven.vercel.app/
- **GitHub repo:** https://github.com/techcoderlife-lab/hanuman-chalisa-app
- **Hosting:** Vercel (free Hobby plan is enough)
- **Planned custom domain:** hanumanchalisapath.online (bought on Hostinger, 1 year)

---

## 1. What this project is

A free devotional web app by **Little Heart Studio**: read the full Hanuman Chalisa
daily in Hindi, English and Punjabi, with meanings (arth), one-by-one recite mode,
a personal recitation counter with streak, 108-jaap counter, bookmarks,
listen-to-verse, and Download/Share PDF.

**Tech stack**

| Part | Technology |
|---|---|
| Framework | React 19 + TypeScript |
| Build tool | Vite 6 |
| Styling | Tailwind CSS 4 |
| Data fetching lib | TanStack React Query 5 |
| Analytics | @vercel/analytics 2 |
| Backend / database | **None** — fully static site |
| User data | Browser `localStorage` on each person's own phone/computer |

**Important:** There is **no server, no database, and no environment variables**
(`.env`) needed. Each user's counter, streak, bookmarks and feedback are saved
only on their own device. Feedback typed in the app is **not** sent anywhere —
nobody else can see it. Hosting is therefore just "serve the built files".

**Folder structure**

```
hanuman-chalisa-app/
├── index.html          # Page shell, title/meta, favicon
├── package.json        # Dependencies and scripts
├── package-lock.json   # Exact dependency versions (keep this file)
├── vite.config.ts      # Vite + React + Tailwind plugins
├── tsconfig.json       # TypeScript settings
├── vercel.json         # Vercel build settings + SPA rewrite (important, see §3)
├── public/
│   └── favicon.webp
└── src/
    ├── main.tsx        # App entry point (also loads Vercel Analytics)
    ├── App.tsx         # Whole UI
    ├── api.ts          # localStorage data layer (counter/streak/bookmarks)
    ├── verses.ts       # Hanuman Chalisa text (dohas + 40 chaupais)
    ├── meanings.ts     # Arth/meanings in Hindi, English, Punjabi
    ├── pdf.ts          # Download/Share PDF generation (on-device)
    ├── theme.css       # Theme/styles
    ├── globals.d.ts    # Type declarations
    └── assets/         # Images (embedded in the build)
```

---

## 2. Run it on your own computer (local)

**Prerequisites**

- **Node.js 18 or newer** (Node 20 or 22 LTS recommended; the project is
  developed/tested on Node 24). Download from https://nodejs.org/
- npm comes with Node. Check versions:

```bash
node --version
npm --version
```

**Steps**

```bash
# 1. Get the code
git clone https://github.com/techcoderlife-lab/hanuman-chalisa-app.git
cd hanuman-chalisa-app

# 2. Install dependencies (first time only)
npm install

# 3. Start the development server
npm run dev
```

Open the address it prints (usually http://localhost:5173). Changes you make
in `src/` appear in the browser automatically. Press `Ctrl + C` to stop.

**Build the production version** (what gets hosted):

```bash
npm run build     # runs: tsc --noEmit && vite build  → creates dist/
npm run preview   # serve the built dist/ locally to test it
```

`npm run build` must finish without errors before deploying. The final website
is the **`dist/`** folder. Never edit files inside `dist/` by hand — it is
regenerated on every build.

---

## 3. Deploy on Vercel (main method: from GitHub)

This is how the app is hosted today. Every push to GitHub `main` auto-deploys.

1. Go to https://vercel.com and sign in (the account that owns project
   **hanuman-chalisa-app**).
2. Click **Add New… → Project**.
3. **Import** the GitHub repository `techcoderlife-lab/hanuman-chalisa-app`.
   (If the repo is not listed, click "Adjust GitHub App Permissions" and give
   Vercel access to that repo.)
4. Settings on the import screen — Vercel usually detects these automatically
   from `vercel.json`; if not, set them exactly:
   - **Framework Preset:** Vite
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
   - **Install Command:** leave default (`npm install`)
   - **Environment Variables:** **none — leave empty**
   - **Root Directory:** leave as `./` (repo root)
5. Click **Deploy**. In 1–2 minutes you get a live URL like
   `https://hanuman-chalisa-app-seven.vercel.app/`.

The `vercel.json` file in the repo already contains these settings plus a
rewrite rule (`/(.*) → /index.html`) so page refreshes never show a 404.
Do not delete it.

### Alternative: deploy with the Vercel CLI (no GitHub)

```bash
npm install -g vercel   # one time
cd hanuman-chalisa-app
vercel                  # first time: log in and link/create the project
vercel --prod           # deploy to production
```

Note: CLI deploys do not auto-update on code changes — you must run
`vercel --prod` again after every change. The GitHub method is preferred.

---

## 4. Connect a custom domain (bought on Hostinger)

Example: **hanumanchalisapath.online** bought on Hostinger.
The domain stays registered at Hostinger; we only point it to Vercel with DNS.
Hosting stays on Vercel (free). You do **not** need Hostinger hosting.

### Step A — Add the domain in Vercel

1. Vercel dashboard → project **hanuman-chalisa-app** → **Settings → Domains**.
2. Type `hanumanchalisapath.online` → **Add**.
3. Also add `www.hanumanchalisapath.online` → **Add**.
4. Vercel will show the DNS records it wants and say "Invalid Configuration"
   until Step B is done. Keep this tab open.

### Step B — Add DNS records in Hostinger

1. Log in at https://hpanel.hostinger.com → **Domains** →
   `hanumanchalisapath.online` → **DNS / Nameservers** (DNS Zone).
2. **Delete conflicting records first:** remove any existing **A** record for
   `@` and any **CNAME** record for `www` (Hostinger adds parking records by
   default). Also delete any "AAAA" record for `@` if present.
3. Add these two records exactly:

   | Type | Name | Value / Points to | TTL |
   |---|---|---|---|
   | A | `@` | `76.76.21.21` | default (or 3600) |
   | CNAME | `www` | `cname.vercel-dns.com` | default (or 3600) |

   - `@` means the root domain itself (hanumanchalisapath.online).
   - Do not change the nameservers — keep Hostinger's nameservers; only the
     two records above are needed.
   - If Vercel's Domains screen shows different values for your project,
     **use the values Vercel shows** — they win over this guide.

4. Save. DNS changes usually take **10 minutes to a few hours** (rarely up to
   24–48 hours) to spread worldwide.

### Step C — Verify and finish in Vercel

1. Back in Vercel → Settings → Domains, wait until both domains show a green
   tick / "Valid Configuration". Click **Refresh** if needed.
2. Vercel automatically creates the **HTTPS (SSL) certificate** — free, no
   action needed. The site will open as `https://hanumanchalisapath.online`.
3. Set the **primary domain**: on the root domain row choose
   **Set as Primary** (or edit the `www` domain and choose
   "Redirect to hanumanchalisapath.online"), so both addresses open the same
   site and `www` redirects to the main one.
4. Test: open `https://hanumanchalisapath.online` and
   `https://www.hanumanchalisapath.online` on a phone. Both should load the app.
5. The old `*.vercel.app` address keeps working too — that is normal.

---

## 5. Enable Vercel Analytics (visitor counts)

The code already includes `@vercel/analytics` (loaded in `src/main.tsx`), so
only the dashboard switch is needed:

1. Vercel dashboard → project **hanuman-chalisa-app** → **Analytics** tab.
2. If an **Enable** button appears, click it (included free on Hobby plan).
   If you see graphs instead, it is already enabled.
3. After people open the app, this tab shows daily visitors, page views,
   country/city, and phone vs computer. First data appears within minutes.

Analytics only counts visits. It does not show names or personal data, and it
cannot tell whether someone completed the path or pressed the counter.

---

## 6. How updates work

- **Normal update:** change code → commit → push to GitHub `main` →
  Vercel builds and deploys automatically in 1–2 minutes.
  The live site updates by itself; nothing to upload manually.

```bash
git add .
git commit -m "Describe the change"
git push origin main
```

- **Check a deploy:** Vercel → project → **Deployments** tab shows each build,
  its status, and build logs if something fails.
- **Rollback:** Deployments tab → find the last good deployment → `…` menu →
  **Promote to Production** (or "Rollback"). The site goes back to that
  version instantly, without touching GitHub.

---

## 7. Important notes

- **Per-device data:** counter, streak, bookmarks and feedback live in each
  visitor's browser `localStorage`. Clearing browser data or changing phone
  resets them. There is no login and no shared/server copy.
- **Feedback is not collected:** messages typed in "Feedback & Suggestions"
  stay on that person's device only. To actually receive feedback, a backend
  or a form service would have to be added later.
- **⚠️ `.online` renewal warning:** `.online` domains are cheap in year 1 but
  renewal is usually **US$30–40/year** — much more than `.in` (~₹720–900/year)
  or `.com`. Plan: use hanumanchalisapath.online for the first year to test
  response. Before it expires, decide:
  - renew it (pay the higher price), **or**
  - buy a cheaper long-term domain (e.g. `hanumanchalisapath.in`) and move.
- **Moving to a new domain later is easy:** buy the new domain anywhere →
  repeat §4 with the new name → set it as primary in Vercel → keep the old
  domain in Vercel set to redirect to the new one until it expires, so old
  shared links keep working. The app code does not change at all.
- **Turn off auto-renew surprises:** in Hostinger, check the domain's
  auto-renew setting and renewal price so the year-2 charge is a decision,
  not a surprise.
- **Correct owner details:** keep the domain registration name/address correct;
  wrong details can get a domain suspended.

---

## 8. Troubleshooting

**Build fails on Vercel**
- Open Deployments → the failed build → read the log; the first red error is
  the real one.
- Reproduce locally: `npm install && npm run build`. Fix until it passes,
  then push again.
- Common causes: TypeScript errors (the build runs `tsc --noEmit` first),
  a missing dependency in `package.json`, or Node version too old locally
  (use Node 18+).

**Blank white page after deploy**
- Make sure Output Directory is `dist` and Framework Preset is **Vite**.
- Make sure `vercel.json` still exists in the repo root (it contains the
  rewrite to `index.html`).
- Hard-refresh the browser (Ctrl/Cmd + Shift + R) — an old cached page can
  look blank right after a deploy.

**Domain shows "Invalid Configuration" in Vercel**
- Re-check the two DNS records in Hostinger for typos:
  A `@` → `76.76.21.21`, CNAME `www` → `cname.vercel-dns.com`.
- Make sure old parking A/CNAME/AAAA records for `@` and `www` were deleted —
  duplicates are the most common cause.
- Wait longer (DNS can take hours), then click Refresh in Vercel.
- Do not change nameservers unless you know why; if they were changed,
  set them back to Hostinger's defaults.

**Site opens but HTTPS warning / certificate pending**
- Normal for a short time after DNS verifies. Vercel issues the certificate
  automatically; wait 15–60 minutes and retry. Do not buy an SSL certificate
  from Hostinger — it is not needed.

**Analytics shows no data**
- Confirm Analytics is enabled (§5), then open the live site yourself once
  and wait a few minutes. Ad-blockers can also block the analytics script on
  your own browser; test in a private/incognito window.

---

## Quick reference

| Thing | Value |
|---|---|
| Repo | https://github.com/techcoderlife-lab/hanuman-chalisa-app |
| Live URL | https://hanuman-chalisa-app-seven.vercel.app/ |
| Vercel project | hanuman-chalisa-app |
| Framework preset | Vite |
| Build command | `npm run build` |
| Output directory | `dist` |
| Environment variables | None |
| Root A record | `@` → `76.76.21.21` |
| www CNAME record | `www` → `cname.vercel-dns.com` |
| Update method | Push to GitHub `main` (auto-deploy) |
