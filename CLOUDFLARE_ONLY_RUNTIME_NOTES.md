# Cloudflare-only runtime changes in this build

- Android Firebase BOM, Firebase AI, App Check, and Google Services Gradle plugin were removed from the app runtime.
- Android WebView now receives its Worker API URL from `KIST_WORKER_API_URL` via a read-only JavaScript bridge.
- Android API client no longer falls back to the old Render host or current page/file origin; it fails closed when no Worker URL is configured.
- Website login production detection no longer contains a Render-specific host check.
- Environment and deployment documentation now describes Cloudflare Pages + Workers + D1 + private Google Drive only.

## Still incomplete

The Worker still does not implement all 37 legacy Express route modules and all browser/Android API contracts. This package must not be represented as production feature-complete until `MIGRATION_COMPLETION_CHECKLIST.md` is fully checked and the missing handlers are implemented and tested. The legacy server code remains in source solely as migration reference; it is not part of the Cloudflare deployment runtime.
