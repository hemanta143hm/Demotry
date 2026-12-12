# KIST Digital College Portal — MongoDB to Cloudflare D1 Migration

## Status

This guide describes the required migration process. The current D1 schema is a partial foundation, not a complete verified mapping of every Mongoose model. See `CLOUDFLARE_MIGRATION_STATUS.md` before switching production.

## Required migration sequence

1. Back up MongoDB and every existing file store. Record collection counts, primary IDs, and file references.
2. Create a field-by-field mapping for every Mongoose model to D1 tables. Preserve stable IDs and relationships. Explicitly map legacy `TEACHER` roles to the chosen D1 role (`FACULTY`) consistently.
3. Add and test all missing D1 tables, constraints, and indexes before importing records.
4. Import structured records in dependency order (users and academic parents before dependent records). Use idempotent batches and retain a migration log.
5. Upload actual file bytes to the private Google Drive folder. Do not treat a URL pasted into D1 as a file migration. Store Drive file ID, MIME type, byte size, checksum, owner, category, and access metadata in D1.
6. Verify row counts, unique IDs, foreign-key relationships, file checksums/sizes, and authorization behavior.
7. Run portal feature regression tests against the Worker API.
8. Switch website and Android clients to the Worker only after all required routes pass. Keep rollback available.
9. Remove MongoDB, Express, Firebase Storage, and local server storage only after successful production verification and a separately verified backup.

## Cloudflare D1

Use Wrangler migrations for the full numbered migration set:

```bash
npx wrangler d1 migrations apply kist-college-db --local
npx wrangler d1 migrations apply kist-college-db --remote
```

The real D1 database ID must be configured in `wrangler.jsonc`.

## Google Drive

The Worker now has an OAuth-backed upload endpoint at `POST /api/drive/upload`. It uploads file bytes through the Drive API and writes metadata to D1. `GET /api/drive/files/{driveFileId}/download` proxies authenticated downloads. Configure the OAuth client, refresh token, and private folder ID as Worker secrets/vars. Keep the Drive folder private and enforce application permissions in the Worker.

## No destructive cutover

Never delete MongoDB collections, Firebase objects, or local uploads as part of the initial migration. Delete legacy infrastructure only after data reconciliation, feature parity, client regression tests, and rollback sign-off.
