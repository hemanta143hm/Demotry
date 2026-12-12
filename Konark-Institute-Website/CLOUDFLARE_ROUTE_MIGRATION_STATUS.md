# Cloudflare route migration status

This release ports the existing Academic Year feature to the Worker + D1 backend.
It does **not** claim full parity for the other Express route modules.

## Completed in this increment

`server/routes/academicYears.js` -> `src/index.js` routes under `/api/academic-years`:
- `GET /api/academic-years` with status, isCurrent and search filters
- `GET /api/academic-years/:id` (D1 id or academicYearId)
- `POST /api/academic-years` (OWNER only; validation and duplicate checks)
- `PUT /api/academic-years/:id` (OWNER only)
- `PATCH /api/academic-years/:id/status` (OWNER only)
- `PATCH /api/academic-years/:id/current` (OWNER only)
- `GET /api/academic-years/stats` (OWNER only)

The D1 migration `0006_academic_year_normalized.sql` adds normalized columns and
indexes to the additive archive table created by migration 0005. Existing legacy
JSON fields and records are not dropped.

## Not yet ported

The remaining Express route modules and their controller/validator behavior still
need individual migration and regression tests. This includes admissions review,
authentication parity, assignments/submissions, attendance, branches, branding,
chat/discussions/messages, curriculum, departments, events, examinations, faculty,
internships, library, marks, notices/reads, notifications, owner administration,
placements, programs, projects, results, scholarships, semesters, storage, students,
study materials, subjects, syllabus and teaching assignments.

Do not remove Express/Mongoose/Firebase dependencies or switch production traffic
until each feature has a D1 implementation, role/ownership checks, data migration,
and web + Android regression coverage.
