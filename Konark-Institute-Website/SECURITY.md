# KIST Digital College Portal Pro — Security Policy & RBAC

---

## 1. Authentication & Authorization
- Passwords are securely hashed.
- JWT tokens expire after 24 hours.
- Backend RBAC verifies user roles (`OWNER`, `ADMIN`, `FACULTY`, `STUDENT`) on every protected request.

## 2. Secrets Management
- All integration secrets, Google Drive refresh tokens, and API keys are stored encrypted and as Cloudflare Worker Secrets (`wrangler secret put`).
- Secrets are never exposed to frontend JavaScript or API response bodies.

## 3. Data Protection
- SQL injection protection via parameterized D1 queries (`.bind()`).
- Path traversal and file upload validation enforced.
