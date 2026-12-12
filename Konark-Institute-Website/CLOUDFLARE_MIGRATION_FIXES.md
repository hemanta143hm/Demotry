# KIST Cloudflare migration fixes in this release

## Added in this build
- Migration `0005_legacy_model_coverage.sql` adds D1 destinations for every unique Mongoose model and lossless JSON archive columns to existing tables. It is additive and does not delete existing data.
- Worker owner-only endpoint `POST /api/admin/migration/import` archives exported legacy records in batches of up to 100 into `legacy_import_records`; `GET /api/admin/migration/runs` reports import runs. This is an archive stage, not feature cutover.
- Website and Android API clients no longer hardcode the old Render URL. Both resolve the same configured Worker API base URL.

## Configure website
Set `KIST_API_BASE_URL` in the Pages build environment to the deployed Worker URL if Pages and Worker use different hostnames. Rebuild with `npm run build:pages`. If the Worker is routed on the Pages hostname, leave it empty for same-origin requests.

## Configure Android
Build with `KIST_WORKER_API_URL=https://YOUR-DEPLOYED-WORKER.workers.dev ./gradlew :app:assembleDebug` (replace with the actual URL printed by `wrangler deploy`). The app passes this value to its local WebView through a read-only JavaScript bridge.

## Still not complete
The 37 Express route modules have not all been ported to Worker business logic. Existing Mongoose fields, hooks, embedded documents, and enum contracts still need field-by-field normalization. The new JSON archive preserves records during that work but does not make all screens operational on Worker yet. Do not remove Express/Mongoose/Firebase dependencies or old uploads until route parity, record reconciliation, and end-to-end tests pass.

## Safe order
1. Back up the original project and database.
2. Configure a real D1 database ID and apply migrations 0001–0005 to a test database first.
3. Configure Google Drive OAuth secrets and test upload/download permissions.
4. Export source records to JSON; import batches using the owner-only Worker endpoint.
5. Reconcile counts by model and then normalize records into domain tables.
6. Port and test every API route and role.
7. Only then plan production cutover and legacy dependency removal.
