# KIST Digital College Portal — Step 1 Source Audit & Feature Lock

**Status: STEP 1 COMPLETE — audit baseline only. No application features were changed or removed in this step.**

## 1. Source archives inspected

| Archive | Files | ZIP integrity | SHA-256 |
|---|---:|---|---|
| `kist-portal-foundation (4).zip` | 744 | PASS | `8bf09c9bd03b54147f9093b4b4eb22b9dcfe4a95b163897ea8ad11a31994f2e5` |
| `KIST-Cloudflare-Only-Update.zip` | 916 | PASS | `ecb8a997113f38f8e5b65e0541e782472fc62f6f7ae7f85046e1e083d87497d6` |

The baseline for subsequent migration is the latest `KIST-Cloudflare-Only-Update.zip`, compared against `kist-portal-foundation (4).zip` (the original ZIP 4 source). The original source is treated as the feature reference; the update is treated as the current Cloudflare work copy.

## 2. Reconciliation: original ZIP 4 vs latest update

- Original archive: **744 files**.
- Latest update: **916 files**.
- Same relative paths: **742**.
- Same-path files whose contents changed: **14**.
- Files only in original: **2**.
- Files only in update: **174**.

### What changed
- The Cloudflare update adds migration documentation, migrations `0004`–`0006`, a Pages build output (`pages-dist`), API configuration, and Worker/D1/Drive implementation changes.
- The original website and Android feature source trees remain present. All 37 route files, 37 controller files, and 47 model files are still present in the update.
- The two files present only in original are `package-lock.json` and `Konark-Institute-Website/package-lock.json`; the update does not include lockfiles. This is a reproducible-installation gap to address during later build work.
- The update adds a generated `pages-dist` copy of the static site; it is build output, not a separate feature set.

## 3. Exact legacy feature inventory

- Express route modules: **37**.
- Express controller files: **37**.
- MongoDB/Mongoose model files: **47**.
- Raw `router.get/post/put/patch/delete/all/use` declarations: **351**. This is a source-code declaration count, not a unique public URL count. A previous rough count of 321 was incorrect; the direct scan of ZIP 4 and the update both returns 351.
- Express `app.use()` route mounts: **40**. There are 37 unique route modules; the three additional mount entries are the second `/api/brand` mount, the second `/api/admission` mount, and the `syllabusRoutes` alias mounted at both `/api/syllabus` and `/api/syllabi`.
- Website HTML source pages (excluding `pages-dist` and backups): **129** (Owner 56, Student 38, Teacher 30, plus 5 root-level pages).
- Website JavaScript source files excluding generated `pages-dist`/backups: **234**.
- Android source: **8 Kotlin files**, **10 XML files**, and **153 app asset files**.

### Route modules and raw declaration counts

| Route module | Raw declarations |
|---|---:|
| `academicYears.js` | 8 |
| `admissionRoutes.js` | 5 |
| `assignmentSubmissions.js` | 9 |
| `assignments.js` | 9 |
| `attendance.js` | 17 |
| `auth.js` | 12 |
| `backlogs.js` | 4 |
| `branches.js` | 7 |
| `brandRoutes.js` | 5 |
| `chatRoutes.js` | 6 |
| `curriculums.js` | 8 |
| `departments.js` | 7 |
| `discussionRoutes.js` | 10 |
| `eventRoutes.js` | 11 |
| `examRooms.js` | 7 |
| `examSchedules.js` | 8 |
| `examinations.js` | 8 |
| `faculty.js` | 21 |
| `internships.js` | 9 |
| `library.js` | 11 |
| `marks.js` | 10 |
| `messageRoutes.js` | 10 |
| `noticeRoutes.js` | 11 |
| `notificationRoutes.js` | 9 |
| `ownerRoutes.js` | 15 |
| `placementRoutes.js` | 10 |
| `programs.js` | 7 |
| `projects.js` | 9 |
| `results.js` | 11 |
| `scholarshipRoutes.js` | 10 |
| `semesters.js` | 8 |
| `storageRoutes.js` | 4 |
| `students.js` | 20 |
| `studyMaterials.js` | 11 |
| `subjects.js` | 7 |
| `syllabus.js` | 8 |
| `teachingAssignments.js` | 9 |

See `route-declarations.csv` and `route-file-summary.csv` for extracted path templates and per-file counts. Some route declarations may build paths dynamically, so the raw declaration count is the reliable count for this scan.

### Data models

The 47 model filenames are preserved in `model-inventory.csv`. `Event.js` is an alias of `CampusEvent.js`, so these are 47 model files but not 47 independent underlying collections.

### Feature groups confirmed from source route modules

- Accounts/authentication and owner administration.
- Academic structure: academic years, semesters, programs, departments, branches, subjects, curriculum, teaching assignments and syllabus.
- Student and faculty profiles, dashboards and role-specific data.
- Admissions and application review.
- Attendance, examinations, exam rooms, exam schedules, marks, results, cumulative results and backlogs.
- Assignments and submissions, projects, internships, study materials and library.
- Notices, notifications, discussions, direct messages and chat.
- Events and registrations, placements and applications, scholarships and applications.
- Branding, storage, owner search/analytics/audit/settings/export/system health, and support.

## 4. Current Cloudflare work-copy status

### Worker routes visibly implemented in `src/index.js`

| Route group / endpoint | Current code evidence |
|---|---|
| Line 40: `if (path === '/api/health' || path === '/health') {` | Branch exists in Worker |
| Line 67: `if (path === '/api/auth/login' && request.method === 'POST') {` | Branch exists in Worker |
| Line 119: `if (path === '/api/academic-years' || path.startsWith('/api/academic-years/')) {` | Branch exists in Worker |
| Line 231: `if (path === '/api/admissions' && request.method === 'POST') {` | Branch exists in Worker |
| Line 259: `if (path === '/api/drive/upload' && request.method === 'POST') {` | Branch exists in Worker |
| Line 364: `if (path === '/api/drive/files' && request.method === 'GET') {` | Branch exists in Worker |
| Line 386: `if (path === '/api/drive/files' && request.method === 'POST') {` | Branch exists in Worker |
| Line 441: `if (path === '/api/admin/migration/import' && request.method === 'POST') {` | Branch exists in Worker |
| Line 490: `if (path === '/api/admin/migration/runs' && request.method === 'GET') {` | Branch exists in Worker |
| Line 498: `if (path === '/api/soc/overview' && request.method === 'GET') {` | Branch exists in Worker |
| Line 510: `if (path === '/api/support/tickets' && request.method === 'GET') {` | Branch exists in Worker |

The Worker currently has branches for health, login, academic years, admission submission, Drive upload/download/list/metadata, legacy import staging, SOC overview, and support ticket listing. This is a limited subset of the 37 Express route modules, not feature parity.

### D1 schema coverage

- Migrations `0001`–`0003` create **29 tables**.
- All six current migrations contain **64 CREATE TABLE statements** across **64 distinct table names**.
- Migration `0004` adds legacy import staging; migration `0005` adds broad model coverage using `legacy_data_json`/staging fields for many records; migration `0006` normalizes Academic Year.
- A table existing in D1 does not mean the corresponding CRUD routes, validation, relationships, or workflows have been migrated. The broad JSON archive fields are not a field-for-field normalized replacement for all Mongoose schemas.

## 5. Critical issues identified for later steps

1. **Feature parity is incomplete:** the Worker does not yet implement most of the legacy route/controller workflows.
2. **Offline/demo code remains:** both website and Android API clients still contain `OFFLINE_SEED_USERS`, `mockLogin`, and mock student/academic API fallback code. Production mode must fail closed and use only Worker responses.
3. **Legacy runtime remains in source:** the update still contains the Express/Mongoose/Firebase/Socket.IO server dependencies and Termux/local storage scripts. They must remain available as a reference until parity is verified, then be excluded/removed from the production runtime.
4. **D1 mapping is incomplete:** the 47 model schemas need field-by-field normalized mapping, constraints, indexes, and relationships; `legacy_data_json` is only preservation/staging.
5. **Google Drive integration is partial:** Worker code includes an actual multipart Drive upload and authenticated download path, but all existing module-specific file workflows, access rules, migration of old binaries, and end-to-end verification are not complete.
6. **Role compatibility needs an explicit decision:** legacy roles include `TEACHER`; current D1/Worker design uses `FACULTY` in places. A deliberate mapping/compatibility rule is required.
7. **Deployment configuration is incomplete:** `wrangler.jsonc` contains `REPLACE_WITH_REAL_D1_DATABASE_ID` and a placeholder Pages origin. Real secrets and OAuth configuration are not present in the ZIP and must be configured in the user account.
8. **Lockfiles are missing from the latest update:** dependency installation is less reproducible until the lockfile strategy is restored or deliberately replaced.

## 6. Verified checks performed during Step 1

- Both source ZIP archives pass `zipfile.testzip()` integrity validation.
- Direct source scan confirms 37 route modules, 37 controllers, 47 model files, and 351 raw route declarations.
- `node test/cloudflare-foundation.test.js` — **PASS**.
- `node test/cloudflare-academic-years.test.js` — **PASS**.
- These two tests cover only the Cloudflare foundation and Academic Year route contract; they do not verify the rest of the portal.

## 7. Feature lock / migration rules for Step 2 onward

- Preserve every page, route behavior, controller workflow, model field, validation, permission, and response contract from ZIP 4 unless the source itself proves it is duplicate/alias behavior.
- Do not remove old backend or local files until their replacements pass parity tests. They are reference-only during migration and must not be in the production deployment path.
- All production browser and Android calls must use the same Cloudflare Worker API.
- D1 stores structured records and file metadata; Google Drive stores file bytes. Student/college documents remain private by default.
- No demo users, offline mock login, fake endpoints, or dummy success responses in production.
- Keep a per-route migration matrix with statuses: not started, implemented, unit-tested, integration-tested, parity-verified.
- Final cutover requires all route groups, role workflows, website and Android API contracts, D1 migrations, and Drive file workflows to pass tests.

## 8. Step 1 completion decision

**STEP 1 IS COMPLETE:** the two supplied archives have been reconciled; the original feature surface has been inventoried; differences, current Cloudflare coverage, and blockers are documented; and a baseline inventory is attached. **No claim is made that the portal itself is migrated or production-ready.**

### Source archive SHA-256

- `kist-portal-foundation (4).zip`: `8bf09c9bd03b54147f9093b4b4eb22b9dcfe4a95b163897ea8ad11a31994f2e5`
- `KIST-Cloudflare-Only-Update.zip`: `ecb8a997113f38f8e5b65e0541e782472fc62f6f7ae7f85046e1e083d87497d6`
