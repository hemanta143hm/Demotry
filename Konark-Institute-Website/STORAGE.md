# KIST Digital College Portal Pro — Permanent Storage Architecture

This document describes the permanent data and file storage architecture designed to prevent file loss during container restarts or deployments on ephemeral platforms like Render.

---

## 1. Architectural Principles

- **Structured Data & Metadata**: Stored permanently in **MongoDB Atlas**.
  - User records, roles, academic hierarchy, course catalog, attendance, exams, grades, discussions, notifications.
  - File metadata (file name, MIME type, file size, upload timestamp, ownership, permissions).
  - Storage routing fields (`storageProvider`: `'firebase'` | `'local'` | `'external'`, `storagePath`).
- **Binary & Uploaded Files**: Stored permanently in **Firebase Cloud Storage** bucket.
  - Faculty Study Materials (`study-materials/`)
  - Student Assignment Submissions (`assignment-submissions/`)
  - Administrative & College Notices (`notices/`)
  - Institutional Brand Assets (`branding/kist-logo.png`, `branding/kist-campus.jpg`)
- **Web & Android Unified Backend**:
  - The Android app connects to the same unified Express backend on Render.
  - Android assets provide built-in baseline branding, dynamically updated via the brand API.
- **Graceful Fallback**:
  - If Firebase credentials are not yet configured in Render environment variables, the system seamlessly operates in local disk fallback mode (`uploads/`), ensuring zero downtime in development.

---

## 2. Render Environment Configuration

To enable permanent Firebase Cloud Storage, add these environment variables in your **Render Dashboard** (`Environment` tab):

| Variable | Description | Example |
| :--- | :--- | :--- |
| `FIREBASE_PROJECT_ID` | Your Firebase project ID | `kist-portal-2026` |
| `FIREBASE_CLIENT_EMAIL` | Service Account Client Email | `firebase-adminsdk-xxx@kist-portal-2026.iam.gserviceaccount.com` |
| `FIREBASE_PRIVATE_KEY` | Service Account Private Key | `"-----BEGIN PRIVATE KEY-----\nMIIEvgIB...-----END PRIVATE KEY-----\n"` |
| `FIREBASE_STORAGE_BUCKET` | Cloud Storage Bucket Name | `kist-portal-2026.appspot.com` |

*Note: Alternatively, you can supply `FIREBASE_SERVICE_ACCOUNT_KEY` containing the raw JSON string or base64-encoded JSON from Google Cloud Console.*

---

## 3. Branding System Durability

Even if Render restarts and ephemeral disks are wiped:
1. The college logo and campus background are stored in **Firebase Cloud Storage** (`branding/kist-logo.png`).
2. A compressed base64 backup is preserved directly in **MongoDB Atlas** under the `BrandSetting` collection.
3. `GET /api/brand/logo` and `GET /api/brand/campus` check MongoDB and Firebase first before local disk, guaranteeing the customized college branding is never lost.

---

## 4. One-Click Safe Migration

When you first connect Firebase Cloud Storage, any files currently on the local disk can be migrated to Firebase with zero data deletion:

### Via API (Owner Role):
```http
POST /api/storage/migrate
Authorization: Bearer <OWNER_JWT_TOKEN>
```

### Storage Status:
```http
GET /api/storage/status
Authorization: Bearer <OWNER_OR_ADMIN_JWT_TOKEN>
```
Response includes active provider, configuration status, and bucket name.
