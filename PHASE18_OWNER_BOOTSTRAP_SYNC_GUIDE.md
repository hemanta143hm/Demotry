# Phase 18 Owner Bootstrap & Recovery Fix Synchronization

## Overview
This package contains the critical production fix enabling automatic Owner account bootstrapping on the secure recovery endpoint `/api/auth/recover-owner-password` when the Owner record does not yet exist in the production MongoDB database.

## Included Files
1. `Konark-Institute-Website/server/controllers/authController.js`
   - Handles existing Owner password reset (bcrypt 12 rounds)
   - Handles missing Owner bootstrap (creates single active OWNER account)
   - Prevents duplicate owner registration if another OWNER email exists (HTTP 409)
   - Prevents role collision/hijacking of STUDENT or TEACHER accounts (HTTP 400)
   - Enforces timing-safe token verification against OWNER_RECOVERY_TOKEN
   - Never exposes secrets, hashes, or connection strings

2. `Konark-Institute-Website/recover-owner.html`
   - Added dynamic `API_CONFIG.baseUrl` resolution for production and mobile WebView

3. `app/src/main/assets/recover-owner.html`
   - Synchronized 100% with web frontend asset

4. `Konark-Institute-Website/test/owner_recovery.test.js`
   - 15 automated security, bootstrap, reset, role isolation, and secret-protection test checks

## How to Apply to GitHub
### Option A: Using Git directly
If you have your GitHub repository cloned locally:
```bash
# Copy the files from PHASE18_OWNER_BOOTSTRAP_FIX.zip or Konark-Institute-Website-COMPLETE-LATEST.zip into your repo
git add Konark-Institute-Website/server/controllers/authController.js \
        Konark-Institute-Website/recover-owner.html \
        Konark-Institute-Website/test/owner_recovery.test.js \
        app/src/main/assets/recover-owner.html

git commit -m "fix(auth): add atomic owner bootstrap to recovery endpoint"
git push origin main
```

### Option B: Using GitHub Web Interface
1. Navigate to your repository on GitHub.
2. Go to `Konark-Institute-Website/server/controllers/authController.js` and paste the updated content.
3. Go to `Konark-Institute-Website/recover-owner.html` and paste the updated content.
4. Go to `app/src/main/assets/recover-owner.html` and paste the updated content.
5. Go to `Konark-Institute-Website/test/owner_recovery.test.js` and paste the updated content.
6. Commit the changes to `main`. Render will trigger a new deployment automatically.
