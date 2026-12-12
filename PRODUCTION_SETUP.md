# KIST Portal — Cloudflare + Google Drive deployment

The intended production runtime is Cloudflare Pages (static website), Cloudflare Workers (API), Cloudflare D1 (database), and private Google Drive (file binaries). The Android app calls the same Worker API. MongoDB, Firebase, Render, and Termux are not part of this runtime.

## Current implementation status

This source package is a migration build, not yet feature-complete for production. The Worker currently covers health, authentication, academic years, admissions submission, selected academic workflows, Drive operations, SOC/support, attendance/exams, assignments, projects/internships, study materials/library, and notices/notifications/communication as described in `CLOUDFLARE_ROUTE_MIGRATION_STATUS.md` and `REMAINING_MIGRATION_WORK.md`. The remaining Express route/controller parity work is still pending. Do not deploy as a complete replacement until the full regression checklist passes.

## Configure local development

1. Install Node.js 20+ and dependencies in `Konark-Institute-Website`: `npm install`.
2. Copy `.dev.vars.example` to `.dev.vars`; set local test secrets.
3. Create a local D1 database and apply migrations: `npm run d1:local`.
4. Run the Worker: `npm run dev`.
5. Health check: `curl http://localhost:8787/api/health`.

## Configure Cloudflare

1. `npx wrangler login`
2. `npx wrangler d1 create kist-college-db`; copy its returned database ID into `wrangler.jsonc`.
3. Set exact Pages origin in `ALLOWED_ORIGINS` and `APP_URL` in `wrangler.jsonc`.
4. Add Worker secrets with `npx wrangler secret put JWT_SECRET`, `GOOGLE_DRIVE_CLIENT_ID`, `GOOGLE_DRIVE_CLIENT_SECRET`, `GOOGLE_DRIVE_REFRESH_TOKEN`, `GOOGLE_DRIVE_FOLDER_ID`, and `ENCRYPTION_MASTER_KEY`.
5. Apply schema: `npm run d1:remote`.
6. Deploy Worker: `npm run deploy`.
7. Build Pages with `KIST_API_BASE_URL=https://YOUR-WORKER.workers.dev npm run pages:build`; publish `pages-dist` from Cloudflare Pages.

## Android API URL

Build the Android app with `KIST_WORKER_API_URL=https://YOUR-WORKER.workers.dev` (Gradle property or environment variable). The app exposes this configured URL to its packaged WebView through a read-only JavaScript bridge. The app no longer defaults to Render or Firebase.

## Google Drive

Enable Google Drive API in a Google Cloud project and configure OAuth credentials. Use a private folder owned by the institution. Keep refresh tokens and encryption keys only in Worker secrets. The Worker should mediate all file access; do not make student documents public.

## Fresh database

This project is starting with a new D1 database. Apply all migrations in order; no MongoDB export or Firebase file export is required for a fresh start. Create the initial Owner account using the documented secure bootstrap/recovery process after the remaining account-provisioning routes are implemented.

## Before production cutover

Complete all remaining route/controller ports, D1 table and relationship coverage, authorization checks, Drive upload/download/list tests, web and Android end-to-end tests, security/rate-limit tests, and backup/restore verification. See `MIGRATION_COMPLETION_CHECKLIST.md`.
