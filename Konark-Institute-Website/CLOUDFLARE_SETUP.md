# KIST Digital College Portal Pro — Cloudflare Deployment Setup Guide

**Architecture Stack:**
- **Frontend / Website:** Cloudflare Pages
- **Backend API:** Cloudflare Workers (`src/index.js`)
- **Database:** Cloudflare D1 (`migrations/` (all numbered migrations))
- **Academic File Storage:** Google Drive API (Google Drive KIST Root Folder)

---

## 1. Prerequisites
- [Cloudflare Account](https://dash.cloudflare.com/)
- [Wrangler CLI](https://developers.cloudflare.com/workers/wrangler/install-updates/) installed locally (`npm install -g wrangler`)
- Google Cloud Console Project with Google Drive API enabled.

---

## 2. Local Development Setup

1. Copy environment variables template:
   ```bash
   cp .dev.vars.example .dev.vars
   ```
2. Initialize local D1 database:
   ```bash
   npx wrangler d1 migrations apply kist-college-db --local
   ```
3. Run Worker locally with wrangler:
   ```bash
   wrangler dev
   ```
   Test health endpoint:
   ```bash
   curl http://localhost:8787/api/health
   ```

---

## 3. Production Deployment

1. Authenticate with Cloudflare:
   ```bash
   wrangler login
   ```
2. Create D1 production database:
   ```bash
   wrangler d1 create kist-college-db
   ```
   *(Update `database_id` in `wrangler.jsonc` with the returned database ID. Also replace the Pages domain in `ALLOWED_ORIGINS`.)*
3. Apply migration to remote D1:
   ```bash
   npx wrangler d1 migrations apply kist-college-db --remote
   ```
4. Configure Worker variables and secrets. Set `ALLOWED_ORIGINS` to the exact production Pages origin (comma-separated if you have multiple trusted web origins). Android native requests without an Origin header are supported. Then configure secrets:
   ```bash
   wrangler secret put JWT_SECRET
   wrangler secret put GOOGLE_DRIVE_CLIENT_ID
   wrangler secret put GOOGLE_DRIVE_CLIENT_SECRET
   wrangler secret put GOOGLE_DRIVE_REFRESH_TOKEN
wrangler secret put GOOGLE_DRIVE_FOLDER_ID
   wrangler secret put ENCRYPTION_MASTER_KEY
   ```
5. Deploy Worker API:
   ```bash
   wrangler deploy
   ```
6. Deploy Frontend via Cloudflare Pages:
   Connect your GitHub repository to Cloudflare Pages with the project root set to `Konark-Institute-Website`, build command `npm run build:pages`, and output directory `pages-dist`. The staging script publishes only the browser-facing pages/assets, not server code or backups.


## 7. Important security and migration notes

- Set `JWT_SECRET` to a unique random value of at least 32 characters before deployment. The Worker no longer has a built-in fallback secret.
- The Worker login now verifies bcrypt hashes; plaintext, substring matches, and hard-coded universal passwords are not accepted.
- JWT signatures and expiration are verified cryptographically. Current account status and role are reloaded from D1 on authenticated requests.
- `POST /api/drive/upload` accepts multipart form data with a `file` field plus optional `title`, `description`, `subjectId`, `course`, `branch`, and `semester`. It uploads the binary file through Google Drive API and stores metadata in D1. Current application upload limit is 25 MB; actual Cloudflare request limits also apply.
- `GET /api/drive/files/{driveFileId}/download` streams the stored file through the Worker after authentication. Student downloads are checked against course, branch, and semester metadata.
- The Google Drive folder should remain private. Do not make uploaded college/student files public just to make links work.
- The `database_id` in `wrangler.jsonc` is still a placeholder in this archive. Replace it with the real ID returned by `wrangler d1 create`; do not deploy with the placeholder.
- Apply every numbered migration, not just `0001`.

**Migration is not yet complete.** Keep the Express/MongoDB/Firebase legacy backend and its data intact until all frontend API calls and modules have equivalent tested Worker routes, all records/files have been migrated and reconciled, and rollback has been verified. See `CLOUDFLARE_MIGRATION_STATUS.md`.

## Migration safety layer

Migration `0004_legacy_import_staging.sql` creates `legacy_import_runs` and `legacy_import_records`. These tables are for non-destructive source-document staging and reconciliation while normalized model migrations are implemented. They do not mean all 47 Mongoose models or all Express routes have been migrated. Do not remove the legacy database or storage until route parity, record counts, relationships, file checksums, and role permissions are verified.
