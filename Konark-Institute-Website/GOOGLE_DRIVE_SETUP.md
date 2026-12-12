# KIST Digital College Portal Pro — Google Drive Integration Setup Guide

**Architecture Note:**  
All academic files (study notes, lecture PDFs, PPT presentations, lab manuals, assignment attachments, previous-year question papers, notices, and student documents) are stored and hosted securely on **Google Drive**. Cloudflare D1 stores exclusively structured metadata, file IDs, permissions, and sharing links.

---

## 1. Google Cloud Console Configuration

1. Go to the [Google Cloud Console](https://console.cloud.google.com/).
2. Create a new project named `KIST-College-Portal-Drive`.
3. Navigate to **APIs & Services** -> **Library** and enable the **Google Drive API**.
4. Go to **OAuth consent screen**:
   - User Type: **Internal** or **External**.
   - App Name: `KIST Portal Drive Integration`.
   - Developer Contact Email: `admin@kist.ac.in`.
5. Go to **Credentials** -> **Create Credentials** -> **OAuth client ID**:
   - Application type: **Web application**.
   - Name: `KIST Portal Web Client`.
   - Authorized redirect URIs: `https://developers.google.com/oauthplayground` (for generating initial refresh tokens).

---

## 2. Generating OAuth Refresh Token

1. Open the [Google OAuth 2.0 Playground](https://developers.google.com/oauthplayground/).
2. Click the gear icon (OAuth 2.0 configuration) in the top right:
   - Check **Use your own OAuth credentials**.
   - Enter your **Client ID** and **Client Secret**.
3. In Step 1 (Select APIs):
   - Scroll to **Google Drive API v3** and select `https://www.googleapis.com/auth/drive` and `https://www.googleapis.com/auth/drive.file`.
   - Click **Authorize APIs**.
4. In Step 2 (Exchange authorization code for tokens):
   - Click **Exchange authorization code for token**.
   - Copy the **Refresh Token**.

---

## 3. Configuring Cloudflare Worker Secrets

Set the credentials securely as Cloudflare Worker secrets (never store plaintext secrets in `wrangler.jsonc` or GitHub):

```bash
wrangler secret put GOOGLE_DRIVE_CLIENT_ID
wrangler secret put GOOGLE_DRIVE_CLIENT_SECRET
wrangler secret put GOOGLE_DRIVE_REFRESH_TOKEN
```

---

## 4. Admin Integration Control Center

Authorized **Owner / Admin** users can manage Google Drive connectivity, test API reachability, and verify folder access directly from the Admin Settings Dashboard (`owner/settings.html` or API `/api/admin/settings`).


## 5. Actual Worker Upload / Download API

The Cloudflare Worker now performs real Drive API operations; a pasted URL alone is not a binary upload.

- `POST /api/drive/upload` — authenticated Owner/Admin/Faculty upload. Send `multipart/form-data` with a `file` field and optional `title`, `description`, `subjectId`, `course`, `branch`, and `semester`.
- `GET /api/drive/files/{driveFileId}/download` — authenticated file download streamed through the Worker. Student access is checked against the stored course, branch, and semester.
- The uploaded file is stored in the configured Google Drive folder; its metadata and Drive file ID are stored in D1.
- Configure `GOOGLE_DRIVE_FOLDER_ID` as a Worker secret/variable in production.
- Keep the folder private. Do not grant public link access to student or internal college documents.

This upload/download path is a foundation. Existing `/api/study-materials`, `/api/assignments`, `/api/notices`, `/api/library`, and other legacy file workflows still need to be migrated to this Drive service and tested before Firebase/local storage can be removed.
