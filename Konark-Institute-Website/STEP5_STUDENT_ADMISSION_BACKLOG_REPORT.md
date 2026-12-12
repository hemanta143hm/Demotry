# Step 5 — Student, Admission & Backlog Management

## Implemented in the Cloudflare Worker

- Public admission application submission to `d1_admission_application`, with field validation, percentage bounds, generated application IDs, and `SUBMITTED` status.
- Public admission status tracking by application ID plus matching applicant email. The tracking response omits contact details and internal admin notes.
- Owner/Admin admission application listing with pagination, status/program filters and text search; detail lookup; status/review-note updates with reviewer and timestamp.
- Student self-profile read and limited contact-detail update (`/api/students/me`, `/api/students/me/profile`).
- Owner/Admin student listing with pagination/search/filters, student detail lookup, and account/profile creation in D1. Passwords are bcrypt-hashed and newly created accounts are forced to change the initial password.
- Student-owned backlog listing and Owner/Admin institutional backlog listing, creation, and status updates. The student query is scoped to the authenticated user's student profile.
- Added migration `0011_student_admission_indexes.sql` for admission and student query indexes.
- Added `test/cloudflare-student-admission-contract.test.js` and included it in `npm run test:cloudflare`.

## Routes added/covered

- `POST /api/admissions` and `POST /api/admissions/apply`
- `GET /api/admissions/track/:applicationId?email=...`
- `GET /api/admissions`, `GET /api/admissions/:id`, `PATCH /api/admissions/:id`
- `GET /api/students/me`, `PATCH /api/students/me`
- `GET /api/students`, `POST /api/students`, `GET /api/students/:id`
- `GET /api/students/me/backlogs`, `GET /api/backlogs`, `POST /api/backlogs`, `PATCH /api/backlogs/:id`

## Validation evidence

- `node --check src/index.js` passed.
- `npm run test:cloudflare` passed, including the new Step 5 contract checks.
- Migrations `0001` through `0011` executed in a fresh SQLite database; `PRAGMA foreign_key_check` returned no violations.
- `KIST_API_BASE_URL=https://worker.example.invalid npm run pages:build` passed as a static build check only.

## Known limitations / not claimed complete

- No live Cloudflare Worker/D1 deployment or remote API end-to-end test was performed.
- No existing MongoDB data import was performed; this work adds D1 endpoints but does not migrate old records.
- Student profile creation currently requires an initial password supplied by the authorized operator; secure one-time invitation delivery is not part of this step.
- Backlog attempt history remains a legacy schema limitation: `d1_backlog.attempt_history` was generated with an incorrect foreign-key declaration against `d1_examination`. Step 5 leaves it unset rather than writing invalid JSON into that constrained column. Attempts/latest-attempt counters are supported; full attempt-history migration needs a dedicated schema correction.
- Legacy Express/Mongoose student, admission and backlog modules remain in the repository as migration source and are not removed in this step.
- Full parity with every legacy controller workflow, Android UI wiring, email/SMS notifications and role matrix review remain outstanding.
