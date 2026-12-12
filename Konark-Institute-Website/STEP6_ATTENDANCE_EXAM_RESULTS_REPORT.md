# Step 6 — Attendance, Examination, Timetable & Results

## Implemented

- Added `src/step6.js` and wired it into the Cloudflare Worker.
- Attendance history API for students (own records only), faculty (their own teaching assignments) and Owner/Admin (institutional view).
- Faculty/Owner/Admin attendance batch marking, restricted to active teaching assignments and students in the assigned branch/semester/section.
- Attendance correction with a required reason when status changes; locked attendance cannot be edited. Owner/Admin can lock a class/date session.
- Examination cycle creation (DRAFT), listing, detail lookup, and controlled lifecycle updates. Students only see published/ongoing/completed examinations.
- Exam timetable creation and listing. Student timetable results are limited to published schedules matching their branch/semester. Room/time overlap is checked by room name.
- Marks entry in batches against a teaching assignment; validates class membership, numeric bounds, maximum marks, grade point and result status. Existing published marks cannot be overwritten.
- Owner/Admin can verify or publish marks. Student results endpoints return only PUBLISHED records.
- Added migration `0012_attendance_exam_results.sql` with attendance uniqueness, marks-attempt uniqueness and query indexes.
- Added contract and SQLite migration tests; added them to `npm run test:cloudflare`.

## Routes

- `GET /api/attendance/me`
- `GET /api/attendance` (role-scoped; optional studentId, assignmentId, subjectId, branchId, date, from, to)
- `POST /api/attendance` (batch marking; body: assignmentId, attendanceDate, records[])
- `PATCH /api/attendance/:id` (correction; correctionReason required when changing status)
- `POST /api/attendance/lock` (Owner/Admin)
- `GET /api/examinations`, `POST /api/examinations`, `GET /api/examinations/:id`, `PATCH /api/examinations/:id`
- `GET /api/exam-schedules`, `POST /api/exam-schedules`
- `GET /api/marks/me`, `GET /api/results/me`
- `GET /api/marks`, `POST /api/marks/bulk`, `PATCH /api/marks/:id`

## Validation performed

- `node --check src/index.js` and `node --check src/step6.js` passed.
- Step 6 route/security contract test passed.
- All 12 D1 migrations applied in a fresh in-memory SQLite database; `PRAGMA foreign_key_check` returned no violations.
- `npm run test:cloudflare` passed all configured checks.
- `KIST_API_BASE_URL=https://worker.example.invalid npm run pages:build` passed as a static Pages build only.

## Not yet verified / remaining

- No live Cloudflare Worker or remote D1 deployment/API test was performed.
- Existing web pages and Android app screens have not yet been fully wired to these new endpoints; this step adds backend API support.
- Grade policy thresholds/default grade points are conservative defaults and must be aligned with KIST's official examination regulations before real marks are entered.
- Room conflict detection currently checks room name overlap; exact room-id based validation and invigilator conflict checks remain to be completed.
- Migration 0012 creates unique indexes. If a pre-existing remote D1 database already contains duplicate attendance or marks-attempt rows, applying this migration will fail until duplicates are reviewed and resolved. Fresh-schema migration was verified.
- Legacy Express/Mongoose modules remain as migration reference; this step does not remove MongoDB code or import old records.
