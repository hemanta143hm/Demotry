# KIST Portal — Cloudflare Worker + D1 + Google Drive

This is the web/Worker portion of the KIST portal. The production target is Cloudflare Pages + Workers + D1 + private Google Drive. The API is shared by the website and Android client.

## Local setup

```bash
npm install
cp .dev.vars.example .dev.vars
npm run d1:local
npm run dev
```

Worker health endpoint: `http://localhost:8787/api/health`.

## Pages build

```bash
KIST_API_BASE_URL=https://YOUR-WORKER.YOUR-SUBDOMAIN.workers.dev npm run pages:build
```

Publish `pages-dist` on Cloudflare Pages. `KIST_API_BASE_URL` must be the HTTPS URL of the deployed Worker.

## Production

See `CLOUDFLARE_SETUP.md`, `PRODUCTION_SETUP.md`, and `GOOGLE_DRIVE_SETUP.md`. Create a fresh D1 database, apply migrations 0001–0016, configure Worker secrets, deploy the Worker, then publish Pages. No MongoDB export or Firebase export is needed because this is a fresh installation.

## Current status

The Step 1–12 Worker and D1 contract/schema suite currently passes. This is not full feature parity yet: the original Express app mounts 37 route modules and the Worker still lacks a number of those route/controller implementations. Read `REMAINING_MIGRATION_WORK.md` and `MIGRATION_COMPLETION_CHECKLIST.md` before production use. The legacy `server/` tree is source reference only and is not deployed by the Cloudflare Pages build.
