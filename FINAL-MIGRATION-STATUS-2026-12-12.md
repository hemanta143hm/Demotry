# KIST Portal — Updated Cloudflare-only build status (2026-12-12)

## Changes completed in this build
- Preserved the original web portal and Android project files.
- Kept Cloudflare Worker + D1 migrations 0001–0016 and Google Drive integration code.
- Removed Firebase Android runtime dependencies and Google Services Gradle plugin.
- Added a read-only Android WebView bridge for `KIST_WORKER_API_URL`.
- Removed the Android API client's hard-coded Render default and same-origin/file-origin fallback; it fails closed without an explicit Worker URL.
- Updated environment/deployment/storage documentation for Cloudflare Pages + Workers + D1 + private Google Drive.
- Removed the old root Termux/MongoDB/Render package scripts and stale npm lockfiles that described legacy server dependencies.

## Verification
- `npm run test:cloudflare`: PASS (Worker contract and D1 schema tests through migration 0016).
- `KIST_API_BASE_URL=https://kist-api.example.workers.dev npm run pages:build`: PASS (placeholder URL is only for static build validation; no live Worker is deployed).
- Static Cloudflare-only Android dependency/API URL checks: PASS.
- Android Gradle compile: NOT RUN TO COMPLETION; Gradle distribution download failed because this environment had no network access.
- Live Cloudflare deployment and Google Drive OAuth/upload tests: NOT RUN; no account credentials or deployment authorization were supplied.

## Still incomplete — do not call production-ready
- The original Express backend mounts 37 route modules; complete Worker parity for all routes/controllers is not finished.
- Full model/relationship and workflow implementation is not yet complete for every original feature.
- Website + Android end-to-end regression tests for every role and feature remain outstanding.
- Live Google Drive role/ownership enforcement and upload/download workflows need end-to-end verification.
- Security, rate-limit, backup/restore and live production smoke tests remain outstanding.

## Fresh install note
The user confirmed this is a new installation with no existing data. Therefore no MongoDB data export or Firebase file export is required. The fresh D1 database can be created and initialized with migrations 0001–0016.
