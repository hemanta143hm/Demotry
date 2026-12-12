# KIST Portal — Remaining Migration Work (honest status)

This release is an incremental migration package, not a production-complete replacement.

## Completed in this pass
- Website and Android API clients no longer silently fall back to the current page origin.
- Pages build now fails unless `KIST_API_BASE_URL` is an explicit HTTPS Worker URL. This prevents login tokens and API requests being sent to a Pages static origin that has no configured Worker proxy.
- Existing MongoDB/Express/Firebase files and uploads remain untouched.

## Still not completed
1. The existing Express application mounts 37 legacy route modules. The Cloudflare Worker currently implements only a small subset (health, login, admissions submission, Drive operations, migration archive import/status, SOC overview, and support ticket listing). The remaining feature handlers have not been ported.
2. `0005_legacy_model_coverage.sql` creates/extends model coverage using JSON preservation columns for migration staging. It is not a normalized relational schema for every Mongoose model.
3. `/api/admin/migration/import` archives source documents in `legacy_import_records`; it does not transform every document into normalized feature tables.
4. No live MongoDB export/import has been run. Existing uploads/PDFs have not been copied and reconciled into Google Drive.
5. Android and Pages cannot be production-tested until the actual Worker URL, D1 database ID, JWT secret, Google OAuth credentials, Drive folder ID, and Pages domain are supplied/configured.
6. Google Drive upload/list/download flows still require role/ownership checks and end-to-end tests for every existing document workflow.
7. Express, Mongoose, Firebase Admin and Socket.IO dependencies remain intentionally in the legacy server until route parity and data/file verification are complete.

## Required next engineering phases
- Port each route/controller pair with matching validation, role checks, query filters, pagination, audit logging, and response shape.
- Create normalized D1 tables and indexes from each model schema; retain source JSON during reconciliation.
- Migrate records in repeatable batches, compare counts and references, then verify login and each role's workflows.
- Migrate file bytes to private Google Drive folders, verify checksums/metadata, and update all file references.
- Run web + Android end-to-end tests against the same Worker API.
- Only after sign-off, remove legacy dependencies and old server/storage code.

**Do not delete the original MongoDB database, legacy uploads, or backup ZIPs during these phases.**
