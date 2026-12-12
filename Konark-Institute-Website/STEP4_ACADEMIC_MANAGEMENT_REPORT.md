# KIST Step 4 — Academic Management (Worker/D1 foundation)

## Implemented in this package

Added authenticated Cloudflare Worker API handlers backed by the normalized D1 tables for:

- Programs: `/api/programs`
- Departments: `/api/departments`
- Branches: `/api/branches`
- Semesters: `/api/semesters`
- Subjects: `/api/subjects`
- Curriculums: `/api/curriculums`
- Syllabus: `/api/syllabus`

For these resources, the new handler provides authenticated list/detail reads, search and common filters, pagination, Owner-only create/update/status/delete operations, basic status statistics, generated public IDs where absent, timestamps/audit actor fields, and D1 foreign-key error handling. Existing `/api/academic-years` remains in place from the prior phase.

Added `test/cloudflare-academic-management-contract.test.js` and wired it into `npm run test:cloudflare`.

## Verification performed

- `node --check src/index.js` passed.
- `npm run test:cloudflare` passed all configured checks (foundation, academic year, auth, password recovery, academic management, D1 model/auth/recovery schema tests).
- All SQL migrations 0001–0009 executed against a fresh local SQLite database; `PRAGMA foreign_key_check` returned no violations.
- `KIST_API_BASE_URL=https://worker.example.invalid npm run pages:build` passed. The URL is deliberately invalid and was used only to validate static build generation; no live endpoint was contacted.

## Important limitations — not full feature parity yet

This is an initial Worker/D1 migration of the academic catalog endpoints, **not a claim that every legacy academic workflow is complete**.

1. The legacy `TeachingAssignment` workflows (`/api/teaching-assignments`, `/me`, deep faculty/branch/subject integrity validation, duplicate checks and populated response objects) have not yet been ported.
2. Legacy syllabus role-specific shortcuts (`/api/syllabus/student/me` and `/api/syllabus/faculty/me`), syllabus version history and full deep integrity validation are not yet ported.
3. Curriculum duplication/versioning workflow and full multi-subject membership are not yet ported.
4. The generated D1 model schema currently stores `d1_department.program_ids` and `d1_curriculum.subjects` as single TEXT foreign-key columns, while the original Mongoose models support arrays. This handler only accepts a single related ID in those fields; multi-value arrays are not faithfully represented. A normalized join-table migration is required before those workflows can be considered parity-complete.
5. Legacy controller-specific validations and populated relational objects are not all replicated yet. The API returns the stored D1 record shape mapped to camelCase, not every populated Mongoose response shape.
6. Website and Android UI flows have not been end-to-end tested against a deployed Worker. Remote Cloudflare D1/Worker deployment was not performed.

## Next work required

Continue Step 4 with normalized join tables and complete parity for department-program and curriculum-subject arrays, then port teaching assignments and the complete syllabus/curriculum workflows with the original validators and role rules. After that, integrate and test the website and Android clients against the same Worker endpoints.
