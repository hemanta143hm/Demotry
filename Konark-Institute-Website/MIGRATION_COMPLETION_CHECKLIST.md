# KIST Portal — Cloudflare Migration Completion Checklist

## Target production architecture
- [ ] Cloudflare Pages serves the existing website UI.
- [ ] Cloudflare Worker is the only production API used by web and Android clients.
- [ ] Cloudflare D1 stores normalized records, relationships, permissions, and Drive metadata.
- [ ] Google Drive API stores private document/file binaries.
- [ ] No MongoDB/Mongoose, Firebase Storage, Express server, or Termux storage node is required at runtime.

## Source inventory found in the supplied project
- 47 model files in `server/models` (including `Event.js`, which aliases `CampusEvent`).
- 37 Express route modules mounted by `server/app.js`.
- 301 distinct browser API path strings/templates were inventoried in the earlier audit; this is not a count of unique handlers.
- 29 tables in migrations 0001–0003; migration 0004 adds import staging tables only.
- The Worker currently implements a limited subset (health, login, admissions submission, Drive file operations, SOC overview, support ticket listing).

## Required work before cutover
- [ ] Create field-by-field mapping for every source model, including embedded documents, arrays, enums, indexes, and references.
- [ ] Add normalized D1 tables and indexes for every model/workflow not already covered.
- [ ] Port every Express route and preserve request/response contracts used by HTML/JS and Android.
- [ ] Implement full authentication lifecycle, password reset, logout/revocation, account provisioning, and owner recovery.
- [ ] Implement every role's authorization checks and row-level visibility rules.
- [ ] Port chat/realtime features using a Workers-compatible design (e.g. Durable Objects where appropriate).
- [ ] Route every upload/download through private Google Drive API; migrate old binaries and preserve metadata.
- [ ] Import records in batches, reconcile counts/IDs/foreign keys, and verify files by Drive ID, size, and checksum where available.
- [ ] Test all website pages, owner/faculty/teacher/student workflows, and Android app against the same Worker API.
- [ ] Run security tests, rate-limit tests, backup/restore tests, and production smoke tests.
- [ ] Keep a tested rollback path; only then remove legacy services and dependencies.

## Account-specific configuration still required
- Replace the D1 `database_id` placeholder in `wrangler.jsonc`.
- Set `ALLOWED_ORIGINS` to the exact Pages origin(s).
- Configure `JWT_SECRET` and Google Drive OAuth secrets with Wrangler secrets.
- Configure the Pages project to publish `pages-dist` using `npm run build:pages`.
- Confirm Google Drive folder ownership, sharing, and least-privilege access.

**Status:** Not feature-complete. This archive is a safer migration foundation and preserves the legacy application. It must not be treated as a complete production replacement yet.
