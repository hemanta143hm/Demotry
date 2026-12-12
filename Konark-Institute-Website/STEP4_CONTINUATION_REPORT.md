# KIST Step 4 — Academic Management Continuation

## Added in this continuation

1. **Normalized many-to-many academic relationships**
   - Migration `0010_academic_relationships.sql` adds `d1_department_programs` and `d1_curriculum_subjects`.
   - Existing single-value legacy links are backfilled where valid.
   - Department `programIds` and Curriculum `subjects` now read/write through join tables in the Worker catalog handlers; arrays are no longer collapsed to a single value/null by the catalog API.
   - Subject order is retained for curriculum membership.
2. **Curriculum version duplication**
   - `POST /api/curriculums/:id/duplicate` creates the next version and copies subject membership while preserving the source version.
3. **Teaching Assignment API foundation**
   - `GET /api/teaching-assignments` with filters/search/pagination and populated academic reference objects.
   - `GET /api/teaching-assignments/stats`.
   - `GET /api/teaching-assignments/:id`.
   - `GET /api/teaching-assignments/me` for the authenticated TEACHER.
   - `POST /api/teaching-assignments` with reference existence/status checks, program/branch/semester/subject checks, curriculum subject membership checks, component validation and duplicate active assignment prevention.
   - `PATCH /api/teaching-assignments/:id/status` and `DELETE /api/teaching-assignments/:id` (Owner only).
4. **Role-specific syllabus shortcuts**
   - `GET /api/syllabus/faculty/me` resolves active syllabi from the faculty member's active teaching assignments.
   - `GET /api/syllabus/student/me` resolves active syllabi from the authenticated student's current program/branch/year/semester.
   - Both require matching authenticated roles.
5. Added academic relationship migration tests and contract tests to `npm run test:cloudflare`.

## Verification performed

- `node --check src/index.js` passed.
- `npm run test:cloudflare` passed all configured contract/schema tests.
- SQLite executed migrations `0001` through `0010` on a fresh in-memory database; foreign-key check passed.
- Cloudflare Pages static build passed with `KIST_API_BASE_URL=https://worker.example.invalid`. This is a deliberately invalid placeholder used only to validate build output; it is not a live deployment.

## Still incomplete — do not treat Step 4 as full feature parity

- Teaching Assignment `PUT /:id` full reassignment/update workflow is not implemented yet (returns HTTP 501 explicitly); legacy update controller and validator need porting.
- Teaching Assignment deletion/status flows do not yet synchronize the denormalized `assignedSubjects` / `assignedClasses` arrays on the Faculty record as the legacy controller did.
- Full syllabus create/update/status controller validation, unique version conflict handling, version history behavior, and fully populated response shape still require a dedicated parity pass. Existing catalog CRUD remains a basic generic D1 implementation.
- Student/Faculty record lookup assumes the canonical `d1_student.user_id` / `d1_faculty.user_id` links point to the canonical D1 user ID. This needs verification against imported production data.
- Existing D1 schema fields `program_ids` and `subjects` remain for backward compatibility; the new join tables are canonical for Worker array operations. Data migration from any live MongoDB database was not performed.
- Website and Android screens have not been end-to-end tested against a deployed Worker. No remote Cloudflare D1 migration or deployment was performed.

## Deployment note

Before deploying, apply migrations through `0010_academic_relationships.sql` to the intended D1 database, then deploy the Worker and Pages build using the actual Pages API base URL. Do not use the placeholder URL from the build check.
