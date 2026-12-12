# KIST Digital College Portal — Cloudflare + Google Drive build

This workspace contains the original KIST web and Android interfaces plus the Step 1–12 Cloudflare migration work. The intended runtime is:

- Cloudflare Pages — static website hosting
- Cloudflare Workers — shared API for web and Android
- Cloudflare D1 — application database (fresh database; no import needed)
- Private Google Drive — uploaded documents and file binaries

MongoDB, Firebase, Render and Termux are not required by the intended production runtime. The old Express server source remains in `Konark-Institute-Website/server/` only as migration reference because not all its route/controller behavior has been ported to Workers yet; it is not deployed by the Pages build or Worker entrypoint.

## Run the Cloudflare backend locally

```bash
cd Konark-Institute-Website
npm install
cp .dev.vars.example .dev.vars
npm run d1:local
npm run dev
```

## Build the website for Pages

```bash
KIST_API_BASE_URL=https://YOUR-WORKER.YOUR-SUBDOMAIN.workers.dev npm run pages:build
```

Publish `Konark-Institute-Website/pages-dist` as the Cloudflare Pages output directory.

## Deploy Worker and D1

Follow `Konark-Institute-Website/CLOUDFLARE_SETUP.md` and `Konark-Institute-Website/PRODUCTION_SETUP.md`. Replace the D1 database ID and Pages origin placeholders; configure Worker secrets for JWT and Google Drive OAuth. Never put secrets in the ZIP or frontend.

## Android API URL

Build the Android app with `KIST_WORKER_API_URL=https://YOUR-WORKER.YOUR-SUBDOMAIN.workers.dev` as a Gradle property or environment variable. The Android WebView exposes only this configured URL through a read-only bridge. No Render URL or Firebase SDK is used by the Android app runtime.

## Verification performed in this workspace

- `npm run test:cloudflare` — passed for the current Worker contracts and D1 migrations through 0016.
- `KIST_API_BASE_URL=https://kist-api.example.workers.dev npm run pages:build` — passed using a placeholder Worker URL for build validation only.
- Static checks confirmed the Android app Gradle configuration no longer includes Firebase dependencies and the Android API client no longer defaults to Render.
- Android Gradle compilation could not be run here because the Gradle distribution download was unavailable in this environment.

## Important completion status

This is an updated migration/development build, **not yet a production-complete final release**. The original project contains 37 Express route modules and about 301 distinct browser API path templates; the Worker currently implements only a subset. Remaining feature parity, authorization, and end-to-end work is tracked in `Konark-Institute-Website/REMAINING_MIGRATION_WORK.md` and `MIGRATION_COMPLETION_CHECKLIST.md`. Do not treat the ZIP as production-ready until those checks pass.
