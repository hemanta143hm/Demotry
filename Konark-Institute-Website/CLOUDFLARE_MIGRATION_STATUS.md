# KIST Cloudflare + Google Drive Migration — Work Status

## Target architecture

- Cloudflare Pages: static website delivery.
- Cloudflare Workers: single production API for website and Android clients.
- Cloudflare D1: structured records, relationships, permissions, and file metadata.
- Google Drive API: actual document/file binaries.
- No MongoDB, Firebase Storage, Express, or local server filesystem in the final production architecture.

## What was found in the supplied ZIP

- 37 Express route modules are mounted by `server/app.js`.
- 301 distinct API path strings/templates were extracted from browser-facing HTML/JavaScript. This count includes parameterized URL templates and query variants; it is an inventory indicator, not a count of unique HTTP handlers.
- The existing Worker has only a small initial set of API groups: health, login, admissions, Drive file listing/linking, SOC overview, and support tickets. It is not a replacement for the Express route surface.
- The first three D1 migration files define 29 tables; migration 0004 adds a non-destructive raw-document import staging/archive layer, not complete normalized feature coverage. Several MongoDB model areas and Express modules have no clearly equivalent D1 tables/Worker handlers yet.
- `GOOGLE_DRIVE_SETUP.md` describes OAuth setup, but the original Worker `POST /api/drive/files` only extracted a file ID from a supplied URL and inserted metadata. It did not upload file bytes to Drive.
- `wrangler.jsonc` contains a placeholder `database_id`; it must be replaced with the actual ID from the user's Cloudflare account.
- The ZIP includes legacy Express/Mongoose/Firebase/local-storage code and a large existing frontend. These must not be deleted before migration parity and data reconciliation.

## Changes made in this work copy

1. Hardened Worker login:
   - Removed the universal `Admin@123` and `password123` bypasses.
   - Removed plaintext/substring password acceptance.
   - Added bcrypt hash verification compatible with the existing Node backend's bcrypt hashes.
   - Requires a configured `JWT_SECRET` of at least 32 characters; no default production secret.
2. Hardened Worker authentication tokens:
   - JWT uses real Web Crypto HMAC-SHA256 signing.
   - Token verification checks algorithm, signature, and expiry.
   - Each authenticated request reloads current user role/status from D1 so inactive users and changed roles do not retain stale access.
3. Added actual Google Drive operations:
   - `POST /api/drive/upload` refreshes OAuth credentials, uploads a multipart file to Drive, then records metadata in D1.
   - `GET /api/drive/files/{driveFileId}/download` streams a Drive file through the Worker after authentication and checks student course/branch/semester against material metadata.
   - Upload handler has a 25 MB application-level limit; Cloudflare platform limits still apply.
4. Added a Pages staging script and `build:pages` command. It copies only browser-facing HTML/assets/modules into `pages-dist`, rather than publishing server code, backups, `.env` files, or internal documentation.
5. Updated Cloudflare setup instructions to apply numbered D1 migrations and documented the current security and migration prerequisites.
6. Replaced the sample `.dev.vars.example` weak-looking fixed JWT value with explicit placeholders.

## What is NOT complete (important)

The Worker still does **not** implement the full portal. This release hardens CORS and Drive metadata access but does not claim feature parity. In particular, the following Express modules need Worker/D1 equivalents and end-to-end testing before the old backend can be removed:

- Authentication lifecycle: logout/session revocation, token verification endpoint, change password, forgot/reset password, owner recovery.
- Student and faculty CRUD/profile dashboards and role-specific data.
- Programs, departments, branches, academic years, semesters, subjects, curriculum, teaching assignments, syllabus.
- Attendance, examinations, exam rooms/schedules, marks, results, SGPA/CGPA, backlogs.
- Assignments, submissions, projects, internships, notices, notifications.
- Discussions, private messages, chat and Socket.IO real-time behavior (needs a Workers-compatible real-time design, e.g. Durable Objects).
- Library, placements, scholarships, events, branding, owner control center, audit/search/export/settings, admission workflow parity, support workflows.
- All existing upload/download flows must be redirected to Drive and checked for per-role/per-record authorization.
- The Android app/API base URL and every frontend API caller need to be checked against the new Worker contract.

## Important schema and compatibility issues

- The legacy `User` model stores bcrypt hashes and uses roles `OWNER`, `STUDENT`, `TEACHER`; the current D1 schema allows `OWNER`, `ADMIN`, `FACULTY`, `STUDENT`. A migration must explicitly map `TEACHER` to `FACULTY` (or change the D1 role contract consistently) and preserve IDs/relationships.
- The current D1 migrations are not a complete relational translation of all Mongoose models. Do not assume `0001_initial_schema.sql` alone migrates all data.
- D1 migration commands in the setup guide now use Wrangler's migration runner; ensure the configured migrations directory is tracked and apply all migrations.
- Drive files should remain private by default. Do not grant public link access to student records or internal college documents just to make the links work.

## Safe completion sequence

1. Back up MongoDB and all existing file stores; export record counts and IDs.
2. Complete a field-by-field MongoDB-to-D1 mapping for every model, including role mapping and foreign keys.
3. Implement all Worker routes and match existing request/response contracts used by the current frontend and Android client.
4. Migrate file binaries into the private Google Drive folder; store Drive file IDs and access metadata in D1.
5. Reconcile counts, relationships, file checksums/sizes, and permissions.
6. Run the existing test suite plus new Worker integration tests and browser/Android regression tests.
7. Switch production clients to the Worker, monitor errors, and keep rollback available.
8. Only after successful sign-off, remove Express, MongoDB/Mongoose, Firebase Admin/Storage, storage-node, local upload storage, and obsolete environment variables/dependencies.

**Current result: Cloudflare foundation, safer CORS, authenticated file listing, Drive file verification, and a non-destructive import staging layer are prepared. Full portal migration is not complete and this ZIP is not a feature-complete production replacement. Do not deploy this as a feature-complete replacement or delete the legacy backend/data yet.**
