# Step 12 — Notices, Notifications & Communication

## Implemented in the Cloudflare Worker

- Owner-managed notices: create, list, edit, status changes, publish/schedule/archive, audience targeting, expiry, priority, search and statistics.
- Audience filtering for all users, students, faculty, program, branch, academic year, semester, section, and individual student/faculty targets.
- Notice read tracking and unread counts.
- Notice attachments: multipart files up to 25 MB can be uploaded privately to Google Drive when OAuth secrets are configured; HTTPS external links are supported. Drive downloads are proxied through the authenticated Worker.
- Per-user notification inbox, unread count, read-one/read-all, owner statistics, and device-token registration/unregistration.
- Academic discussions: students can create discussions only for subjects with an active teaching assignment; assigned faculty and the student can participate; Owner has oversight; sender-only message edits and status workflow.
- Private student–faculty conversations: students can contact only faculty actively assigned to their current class/subject; participants can read and message; Owner access is read-only; message edit/read/archive operations are scoped.
- Campus chat: D1-persisted room messages, bounded message size, basic send throttling, sender deletion and Owner moderation. The `/online` endpoint explicitly reports that live presence is unavailable; it does not fabricate online users.

## Files added/changed

- `src/step12.js` — Step 12 Worker routes.
- `src/index.js` — Worker handler import and routing.
- `migrations/0016_notices_notifications_communication.sql` — compatibility metadata and query indexes, including a unique per-user device-token key.
- `test/step12-communication-contract.test.js`
- `test/d1-step12-schema.test.py`
- `package.json` — Step 12 checks added to `test:cloudflare`.

## Verification completed locally

- `node --check src/step12.js` — passed.
- `node --check src/index.js` — passed.
- Step 12 communication contract test — passed.
- D1 migrations 0001–0016 applied in an in-memory SQLite database; schema/index and foreign-key checks passed.
- Full `npm run test:cloudflare` suite for Steps 1–12 — passed.
- `KIST_API_BASE_URL=https://worker.example.invalid npm run pages:build` — passed static Pages build only; the URL is a placeholder and this is not a live API test.

## Production blockers / not verified

This ZIP is a cumulative implementation milestone, **not a production-certified/live deployment**. No Cloudflare account was accessed, no Worker was deployed, no remote D1 migration was run, and no real student/faculty/Owner accounts or browser/Android end-to-end sessions were tested. The actual Google Drive OAuth credentials and folder permissions were not tested. Device tokens can be stored, but push delivery is not implemented because FCM/APNs provider credentials and delivery integration are not configured. Campus chat uses polling; live presence/WebSocket delivery is not implemented. Legacy Express/Mongoose routes and models remain in the repository, and existing MongoDB data has not been imported into D1. Existing portal pages have not all been proven compatible with the new Worker contracts.

Before production use: configure Worker secrets and allowed origins; apply migrations 0001–0016 to the intended D1 database; verify Google Drive OAuth and folder permissions; integrate and test the affected website/Android screens; migrate legacy records; remove or isolate legacy production dependencies; run security review and authenticated end-to-end tests.
