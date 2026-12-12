# KIST Digital College Portal — Production Deployment & MongoDB Atlas Guide
**Konark Institute of Science and Technology (KIST)**  
Phase 18 Step 1: Production Backend & MongoDB Atlas Preparation

---

## 1. Overview & Architecture

The KIST Digital College Portal production architecture connects the responsive multi-portal web client and Android WebView application through an encrypted HTTPS layer to a hardened Node.js/Express backend hosted on Render (or any standard container platform), backed by a high-availability MongoDB Atlas cluster.

```
+--------------------------+       +-------------------------+
|  Responsive Web Portal   |       |   Android WebView App   |
| (Student/Teacher/Owner)  |       |   (Jetpack Compose)     |
+-------------+------------+       +------------+------------+
              \                                /
               \                              /
                v                            v
        HTTPS  --------------------------------
                      Reverse Proxy
            (Render / Cloud Run / Nginx)
        ---------------------------------------
                          │
                          ▼
            +───────────────────────────+
            |  Node.js / Express API    |
            |  • JWT Authentication     |
            |  • Strict RBAC Guards     |
            |  • Sliding Rate Limiter   |
            |  • Helmet Security Headers|
            |  • Graceful Shutdown      |
            +─────────────┬─────────────+
                          │ TLS 1.3 / Mongoose 8
                          ▼
            +───────────────────────────+
            |     MongoDB Atlas         |
            |   (Replica Set Cluster)   |
            +───────────────────────────+
```

---

## 2. Environment Variables Specification

All sensitive configuration must be provided through secure environment variables. **Never hardcode secrets, and never commit `.env` to Git.**

| Variable | Required | Default | Description | Example Placeholder |
|---|---|---|---|---|
| `NODE_ENV` | **Yes** | `development` | Runtime environment mode | `production` |
| `PORT` | **Yes** | `10000` | HTTP port provided by hosting provider | `10000` |
| `MONGODB_URI` | **Yes** | — | MongoDB Atlas SRV connection string | `mongodb+srv://<db_user>:<db_pass>@<cluster>.mongodb.net/<dbname>?retryWrites=true&w=majority` |
| `JWT_SECRET` | **Yes** | — | Cryptographically random secret for JWT signing (64+ chars) | `<strong-64-character-random-hex-or-base64>` |
| `JWT_EXPIRES_IN`| No | `24h` | Token expiration duration | `24h` or `7d` |
| `CORS_ORIGIN` | No | * | Comma-separated allowed frontend domains | `https://kist-portal.onrender.com` |
| `TRUST_PROXY` | No | `1` | Reverse proxy trust hops (1 for Render / Cloud Run) | `1` |
| `OWNER_NAME` | No | — | Optional initial seed name for `npm run seed:owner` | `<Owner Full Name>` |
| `OWNER_EMAIL` | No | — | Optional initial seed email for `npm run seed:owner` | `<owner@kist.ac.in>` |
| `OWNER_PASSWORD`| No | — | Optional initial seed password for `npm run seed:owner` | `<StrongPassword123!>` |

---

## 3. MongoDB Atlas Setup Guide

Follow these steps to configure your managed database cluster:

### Step 1: Create a Cluster
1. Log in to [MongoDB Atlas](https://www.mongodb.com/cloud/atlas).
2. Create a new Project (e.g., `KIST-College-Portal`).
3. Deploy an **M0 Free Tier** (or M10+ for dedicated production) in your closest geographic region (e.g., `ap-south-1` Mumbai).

### Step 2: Configure Database User
1. In the **Database Access** sidebar, click **Add New Database User**.
2. Select **Password Authentication**.
3. Create a dedicated username (e.g., `kist_app_user`) and generate a secure password.
4. Set User Privileges to **Read and write to any database** (or restrict to `kist_portal`).

### Step 3: Configure Network Access
1. In the **Network Access** sidebar, click **Add IP Address**.
2. For platforms with dynamic egress IPs like Render or Google Cloud Run, add `0.0.0.0/0` (Allow Access from Anywhere).
3. Access is guarded by TLS encryption and strong SCRAM password authentication.

### Step 4: Retrieve Connection String
1. In **Clusters**, click **Connect** → **Drivers** → **Node.js (version 5.5 or later)**.
2. Copy the SRV connection URI:
   ```
   mongodb+srv://<username>:<password>@<cluster-address>.mongodb.net/kist_portal?retryWrites=true&w=majority
   ```
3. Replace `<username>` and `<password>` with the database user credentials created in Step 2.
4. Set this exact value as `MONGODB_URI` in your production environment settings.

> **Data Preservation Guarantee**: The portal's academic hierarchy initialization (`initAcademicStructure()`) is completely idempotent. Existing collections, users, and documents are never dropped or wiped on startup.

---

## 4. Render Deployment Step-by-Step

Render is the recommended hosting environment for the KIST portal backend.

### Step 1: Create a New Web Service
1. Log in to your [Render Dashboard](https://dashboard.render.com/).
2. Click **New +** → **Web Service**.
3. Connect your GitHub repository: `hemanta143hm/KIST-Digital-College-Portal`.

### Step 2: Build & Runtime Configuration
Fill in the service details:
- **Name**: `kist-digital-portal` (or your preferred slug)
- **Region**: Singapore or Frankfurt (or closest to your users)
- **Branch**: `main`
- **Root Directory**: `Konark-Institute-Website`
- **Runtime**: `Node`
- **Build Command**: `npm install`
- **Start Command**: `npm start`
- **Instance Type**: Free or Starter

### Step 3: Environment Variables in Render
Under the **Environment** tab on Render, add the following variables:
- `NODE_ENV` = `production`
- `PORT` = `10000`
- `MONGODB_URI` = `mongodb+srv://<db_user>:<db_pass>@<cluster>.mongodb.net/kist_portal?retryWrites=true&w=majority`
- `JWT_SECRET` = `<generate-using-openssl-rand-hex-32>`
- `CORS_ORIGIN` = `https://kist-digital-portal.onrender.com`

### Step 4: Health Check Path
Under **Advanced Settings**:
- Set **Health Check Path** to `/api/health`.
- Render uses this path to verify zero-downtime rolling deploys.

---

## 5. Health & Readiness Verification

The portal provides two dedicated monitoring endpoints:

### Liveness Probe: `GET /api/health`
Checks whether the Express HTTP process is alive and receiving traffic.
- **URL**: `https://<your-domain>/api/health`
- **Expected Status**: `200 OK`
- **Response Format**:
  ```json
  {
    "status": "ok",
    "service": "KIST Digital College Portal",
    "success": true,
    "message": "KIST Digital College Portal API is operational",
    "phase": "...",
    "modules": { ... },
    "environment": "production",
    "timestamp": "2026-09-12T12:00:00.000Z"
  }
  ```

### Readiness Probe: `GET /api/ready`
Checks whether the backend is ready to accept user transactions and verifies active MongoDB Atlas database connectivity.
- **URL**: `https://<your-domain>/api/ready`
- **Expected Status**: `200 OK` (when database is connected) or `503 Service Unavailable` (when database is offline)
- **Healthy Response**:
  ```json
  {
    "status": "ready",
    "database": "connected",
    "service": "KIST Digital College Portal",
    "timestamp": "2026-09-12T12:00:00.000Z"
  }
  ```

> **Security Note**: Neither endpoint ever exposes database URIs, credentials, host addresses, or secret keys.

---

## 6. Local Production-Like Testing

To simulate production behavior locally before deploying:

```bash
cd Konark-Institute-Website

# 1. Ensure production environment
export NODE_ENV=production
export PORT=5000
export MONGODB_URI="mongodb+srv://<username>:<password>@<cluster>.mongodb.net/kist_portal?retryWrites=true&w=majority"
export JWT_SECRET="test-production-secret-must-be-very-long-and-secure"
export CORS_ORIGIN="http://localhost:5000"

# 2. Run backend
npm start

# 3. In another terminal, verify endpoints
curl -s http://localhost:5000/api/health
curl -s http://localhost:5000/api/ready
```

---

## 7. Security Hardening Checklist

- [x] **No Secrets in Source**: `.env` and `.env.*` excluded in `.gitignore`.
- [x] **Safe Error Handling**: In production mode, unhandled 500 errors return a sanitized message (`An unexpected internal server error occurred. Please try again later.`) with no internal stack trace exposure.
- [x] **Trust Proxy**: Set to `1` so reverse proxies (Render, Cloud Run) correctly populate client IP for the rate limiter.
- [x] **Rate Limiting**: General API limiter throttles requests per IP window; Auth routes feature strict brute-force limits.
- [x] **NoSQL Injection Defense**: `mongoSanitize` recursively strips keys starting with `$` or containing `.` from bodies, params, and queries.
- [x] **Graceful Shutdown**: Intercepts `SIGTERM` and `SIGINT` to safely close active connections and Mongoose pools with a 10s fallback watchdog.
- [x] **Credential Masking in Logs**: MongoDB error logs automatically scrub user credentials before printing to stdout.

---

## 8. Backup and Disaster Recovery

1. **MongoDB Atlas Continuous Backups**: Enable Atlas Cloud Backups (free daily snapshots or point-in-time recovery on M10+).
2. **On-Demand Dump**: Export data using `mongodump`:
   ```bash
   mongodump --uri="mongodb+srv://<username>:<password>@<cluster>.mongodb.net/kist_portal" --out=./backup-$(date +%F)
   ```
3. **Restoration**: Restore data using `mongorestore`:
   ```bash
   mongorestore --uri="mongodb+srv://<username>:<password>@<cluster>.mongodb.net/kist_portal" ./backup-<date>/kist_portal
   ```
