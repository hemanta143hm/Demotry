# KIST Portal — Step 3 continuation report

## Implemented in this continuation
- Added Cloudflare Worker routes for `POST /api/auth/forgot-password`, `POST /api/auth/verify-reset-token`, and `POST /api/auth/reset-password`.
- Added `POST /api/auth/recover-owner-password` with a configured high-entropy `OWNER_RECOVERY_TOKEN`, constant-time digest comparison, one-time token consumption, and rate limiting.
- Password reset tokens are cryptographically random, SHA-256 hashed at rest, single-use, and expire after 15 minutes.
- Student/Teacher reset only; Owner recovery is a separate flow.
- Recovery email delivery uses the Resend HTTPS API (`RESEND_API_KEY`) and does not report success if the provider is unconfigured or rejects the message.
- Successful password reset revokes all active sessions and records a security event.
- Added D1 migration `0009_password_recovery.sql` with reset-token, recovery-attempt and one-time owner-recovery tables.
- Rebuilt static Pages output using a placeholder Worker URL solely to validate the static build process; this is not a real deployed URL.

## Validation performed
- `node --check src/index.js` — PASS
- Worker foundation contract — PASS
- Academic Year route contract — PASS
- Authentication contract — PASS
- Password recovery contract — PASS
- D1 migrations 0001–0009 executed against local SQLite — PASS
- D1 model schema checks — PASS
- D1 authentication schema checks — PASS
- D1 recovery schema constraints and foreign-key checks — PASS
- `KIST_API_BASE_URL=https://worker.example.invalid npm run pages:build` — PASS (build-path validation only)

## Configuration required before real deployment
Set Cloudflare Worker secrets: `JWT_SECRET` (at least 32 characters), `OWNER_RECOVERY_TOKEN` (at least 32 characters), and `RESEND_API_KEY`. Set `APP_URL` to the real Pages origin and `EMAIL_FROM` to a sender/domain verified with Resend. Also replace the D1 database ID and allowed Pages origin in `wrangler.jsonc`.

## Not yet verified
- No Cloudflare account credentials were available, so no remote D1 migration or Worker deployment was performed.
- No live Resend email was sent.
- Android/website sign-in and recovery were not end-to-end tested against a deployed Worker.
- The remaining 37 module controllers/routes are outside Step 3 and are not yet fully migrated.
