# Step 9 — Projects & Internships Website Integration

## Changes
- Added `scripts/step9-cloudflare-compat.js` to bridge legacy project/internship pages to the Step 8 Worker API and normalize D1 snake_case responses for existing page rendering.
- Connected student project/internship lists and registration forms, faculty project/internship lists and review, and Owner project/internship lists and verification to the Cloudflare Worker routes.
- Added faculty-scoped Worker endpoints `GET /api/projects/mentor/my` and `GET /api/internships/mentor/my`.
- Converted project technology-stack form text into an array before Worker submission.
- Added Step 9 integration contract test and included it in `npm run test:cloudflare`.

## Scope and limitations
- This is a website compatibility integration for the eight listed project/internship pages, not a full portal-wide frontend migration.
- Existing details pages and any unlisted project/internship workflows still require a separate audit and integration.
- Real browser login, live Worker, and live D1 tests require deployment credentials and a configured API URL; they are not claimed here.
