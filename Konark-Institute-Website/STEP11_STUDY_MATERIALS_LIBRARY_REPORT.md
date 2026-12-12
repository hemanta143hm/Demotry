# Step 11 — Study Materials, Google Drive and Library Management

## Implemented
- Added `src/step11.js` and wired it into the Cloudflare Worker router.
- Study-material APIs: student catalog, faculty/owner lists, detail access, status/visibility changes, archive, and controlled download.
- Google Drive OAuth refresh-token flow for multipart uploads and verified Drive links. Files are stored in the configured Drive account; D1 stores metadata and the Drive file reference. Downloads are proxied through an authenticated Worker route.
- Added a compatibility endpoint for the existing student materials catalog path.
- Library APIs: searchable book catalog, owner book creation/update, issue, member transaction history, renewals (maximum two), return, and owner statistics.
- Added migration `0015_study_materials_library_indexes.sql` for query indexes.
- Added Step 11 contract and D1 migration tests.

## Verification performed
- `node --check src/step11.js` — PASS.
- `node --check src/index.js` — PASS.
- `npm run test:cloudflare` (Steps 1–11) — PASS.
- SQLite applied migrations 0001–0015; Step 11 index checks and `PRAGMA foreign_key_check` — PASS.
- `KIST_API_BASE_URL=https://worker.example.invalid npm run pages:build` — PASS (static build only; placeholder API origin).
- ZIP integrity — checked after packaging.

## Important limitations
- Google Drive upload/download has not been tested with the user's real OAuth credentials or real Drive folder. Configure `GOOGLE_DRIVE_CLIENT_ID`, `GOOGLE_DRIVE_CLIENT_SECRET`, `GOOGLE_DRIVE_REFRESH_TOKEN`, and optionally `GOOGLE_DRIVE_FOLDER_ID` as Worker secrets/vars.
- Existing `teacher/add-material.html` currently sends metadata/link JSON rather than the selected file bytes. The Worker can verify/register HTTPS links (including Drive links), but a browser file upload requires the UI to submit `FormData` with the actual `file`; selecting a file alone does not upload its bytes.
- Existing legacy Express/Mongoose routes and models remain in the source tree. No MongoDB-to-D1 data import was performed.
- No remote D1 migration, Worker deployment, real-account test, or end-to-end browser test was performed.
- Library fines, lost-book settlement, renewals policy beyond a basic two-renewal limit, and complete faculty circulation workflows are not yet implemented.
- Package is a development/migration milestone, not a production-ready live portal.
