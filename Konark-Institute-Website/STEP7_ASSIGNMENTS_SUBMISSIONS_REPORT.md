# Step 7 — Assignments, Submissions & Evaluation

**Status: Worker/D1 development implementation added; static contract, schema and Pages build checks pass. Not production deployed or end-to-end verified.**

## Implemented Worker routes

### Assignments
- `POST /api/assignments` — teacher/owner creates assignment with academic reference, class, section, subject, dates, type, marks, allowed extensions, size limit and submission policy validation.
- `GET /api/assignments` and `GET /api/assignments/my` — owner/faculty listing with filters, search and pagination; faculty scope is restricted to their own assignments.
- `GET /api/assignments/student/me` — published assignments for the authenticated student's class/section.
- `GET /api/assignments/:id` — role-scoped detail.
- `PUT /api/assignments/:id` — assigned faculty/owner edits.
- `PATCH /api/assignments/:id/status` — Draft/Published/Closed/Archived lifecycle.
- `GET /api/assignments/:id/submissions` — assigned faculty/owner submission list.

### Submissions
- `POST /api/assignment-submissions` — student submits text, HTTPS external link, or a file.
- Multipart files are uploaded to Google Drive using the configured OAuth refresh-token credentials. The file remains private by default; D1 stores its Drive ID and metadata.
- File extension and byte-size limits are checked against the assignment policy; maximum upload cap is 25 MB.
- `GET /api/assignment-submissions/my` — student's own submission history.
- `GET /api/assignment-submissions/:id` — student owner, assigned faculty or owner can view.
- `PUT /api/assignment-submissions/:id` — student can edit text/link before evaluation.
- `POST /api/assignment-submissions/:id/resubmit` — creates a new attempt through the same validated submission flow.
- `PUT /api/assignment-submissions/:id/evaluate` — assigned faculty/owner evaluates with bounded marks and feedback.
- `GET /api/assignment-submissions/owner/all` — owner institutional view.
- `GET /api/assignment-submissions/download/:reference` — authenticated, role-scoped proxy download from Google Drive.

## Database
- Added `migrations/0013_assignment_drive_storage.sql`.
- Rebuilds `d1_assignment_submission` to explicitly allow `GOOGLE_DRIVE` storage provider while preserving existing rows and foreign keys.
- Adds unique assignment/student/attempt constraint and query indexes for class, faculty, due date, status and submission chronology.

## Validation performed
- `node --check src/index.js` — PASS.
- `node --check src/step7.js` — PASS.
- `node test/cloudflare-assignment-submissions-contract.test.js` — PASS.
- `python3 test/d1-step7-schema.test.py` — PASS; migrations 0001–0013 execute in SQLite, assignment submission columns/indexes exist, and `PRAGMA foreign_key_check` is clean.
- `npm run test:cloudflare` — PASS, including existing Steps 1–6 contracts and new Step 7 tests.
- `KIST_API_BASE_URL=https://worker.example.invalid npm run pages:build` — PASS. This is a static Pages build using an intentionally invalid placeholder API origin; it does not test a live Worker.
- ZIP integrity — PASS.

## Not yet completed / limitations
- Existing website Owner/Teacher/Student assignment pages and Android app have not yet been wired to these new Worker routes.
- No live Cloudflare Worker/D1 deployment or real Google Drive OAuth upload/download test was performed. These require the user's actual Cloudflare and Google credentials.
- The original Express/Mongoose assignment controllers remain as reference/legacy source; they have not been removed.
- No migration of old MongoDB assignment/submission rows or old local/Firebase files is included.
- The current assignment submission upload accepts a maximum of 25 MB. Larger uploads need a resumable Drive upload workflow.
- Faculty/Owner role scope is implemented in Worker service logic; full end-to-end authorization testing with real user accounts is still required before cutover.
