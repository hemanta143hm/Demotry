# KIST Digital College Portal Pro — Remote Termux Storage Node Architecture

**Konark Institute of Science and Technology, Bhubaneswar**  
*Architecture Revision: Production Hybrid Model (Render + Atlas + Termux Node)*

---

## 1. System Architecture Overview

```
+-------------------------------------------------------------------------------+
|                               THE PUBLIC WEB                                  |
|   Students, Faculty, Applicants, Admins, Public Visitors, Mobile Browsers      |
+-------------------------------------------------------------------------------+
                                      |
                                      | HTTPS (Port 443)
                                      v
+-------------------------------------------------------------------------------+
|                      RENDER.COM (PRIMARY APPLICATION SERVER)                  |
|  • Hosts KIST College Website & Full Portal Interface                         |
|  • Handles Authentication (JWT, Roles, Cookies)                               |
|  • Real-time Live Chat & Discussion Forums (WebSockets / Socket.io)          |
|  • Admission System & Application Processing                                  |
|  • Academic Workflows (Attendance, Marks, Notices, Timetable)                 |
|  • Storage Client Service (Streams & Validates Academic Media)                |
+-------------------------------------------------------------------------------+
           |                                                 |
           | TLS Connection                                  | HTTPS via Cloudflare
           v                                                 v
+----------------------+                       +--------------------------------+
|    MONGODB ATLAS     |                       |  TERMUX ANDROID STORAGE NODE   |
|  Primary Database    |                       |  (Physical Android Device)     |
|  • User Credentials  |                       |  • Dedicated Microservice      |
|  • Student Records   |                       |  • Port: 10001                 |
|  • Notice Meta       |                       |  • Zero-cost Storage           |
|  • Material Meta     |                       |  • 15 Category Folders         |
|  • Admission Forms   |                       |  • Path Traversal Protected    |
+----------------------+                       |  • Token Authentication        |
                                               +--------------------------------+
```

### Key Principles of the Architecture:
1. **Render is the Sole Public Web Server**:
   Visitors, students, and staff access the portal at your public Render URL (e.g. `https://kist-college.onrender.com`). They do **not** connect directly to the Android phone.
2. **MongoDB Atlas is the Single Source of Truth**:
   All database records, credentials, admission entries, and metadata reside securely in MongoDB Atlas with automated backups and replica sets.
3. **Termux Phone is a Private File Storage Vault**:
   The phone runs a dedicated Node.js microservice (`storage-node/server.js`) on port 10001, exposing an authenticated REST API for saving, streaming, and deleting college files.
4. **No Third-Party Paid Storage Costs**:
   Eliminates dependencies on Firebase Storage, Cloudinary, or AWS S3. You pay **₹0/month** for multi-gigabyte academic file hosting.
5. **Fault-Tolerant & Resilient**:
   If the Termux phone goes offline, loses battery, or reconnects:
   - **Render DOES NOT CRASH**.
   - The KIST Portal remains 100% online for login, attendance, chat, notices, and admission inquiries.
   - File uploads return a friendly temporary unavailable notice instead of crashing.

---

## 2. Directory Structure on Android Termux

On your Android phone running Termux, the dedicated storage node manages files under `./storage`:

```
storage/
├── study-materials/          # Syllabus, lecture notes, PDFs, PPTs
├── assignment-submissions/   # Student uploaded homework & coursework
├── notices/                  # Official circulars & administrative orders
├── admission/                # Applicant certificates, marks cards, ID proofs
├── profiles/                 # User avatar photos
├── branding/                 # College logos, campus banners, crests
├── library/                  # Digital books, research publications
├── placement/                # Placement brochures, student resumes
├── scholarships/             # Scholarship applications & eligibility documents
├── events/                   # Cultural & technical festival posters
├── chat/                     # Discussion attachments & images
├── projects/                 # Final year project documentation
├── internships/              # Summer training reports & completion letters
├── discussions/              # Academic peer study files
└── general/                  # Miscellaneous institutional documents
```

---

## 3. Quick Start Guide for Termux (Android Phone)

### Step 1: Install Termux & Required Packages
Install Termux from **F-Droid** (recommended over Google Play for up-to-date packages).

Open Termux on the phone and execute:
```bash
pkg update -y
pkg install -y nodejs-lts git cloudflared termux-tools
```

### Step 2: Acquire CPU Wake Lock
Ensure Android doesn't put the CPU into deep sleep:
```bash
termux-wake-lock
```
*(Also disable Battery Optimization for Termux in Android Settings -> Apps -> Termux -> Battery -> Unrestricted)*

### Step 3: Clone or Copy the Repository
```bash
git clone <your-kist-repo-url> ~/Konark-Institute-Website
cd ~/Konark-Institute-Website
npm install
```

### Step 4: Configure the Storage Node `.env`
Create or edit `.env` in the project root:
```ini
# Storage Node Port (Default: 10001)
STORAGE_PORT=10001

# Storage Directory Path
STORAGE_ROOT=./storage

# Shared Security Secret (Generate a strong random string)
TERMUX_STORAGE_TOKEN=kist_sec_vault_984128f64580219c

# Node Environment
NODE_ENV=production
```

### Step 5: Start the Storage Node
Use the provided management scripts:
```bash
# Start in background daemon mode:
./start-kist-storage.sh

# Or start via the CLI helper:
./kist-storage start
```

Verify it is running:
```bash
./kist-storage status
# Or test health directly:
./kist-storage health
```

---

## 4. Public Connectivity via Cloudflare Tunnel

To allow Render (in the cloud) to reach your phone (behind home/campus NAT or 4G/5G mobile data), use Cloudflare Tunnel:

### Option A: Quick Tunnel (Instant, zero configuration)
Run:
```bash
./start-kist-storage-public.sh
```
This launches a secure tunnel and displays a URL like:
`https://random-word-chain.trycloudflare.com`

### Option B: Named Tunnel (Recommended for permanent production)
1. In the Cloudflare Zero Trust Dashboard, create a Cloudflare Tunnel named `kist-storage`.
2. Map public hostname (e.g. `storage.kist.ac.in`) to service `http://localhost:10001`.
3. Add the token to your phone's `.env`:
   ```ini
   CLOUDFLARE_STORAGE_TUNNEL_TOKEN=eyJhIjoi...
   ```
4. Run:
   ```bash
   ./start-kist-storage-public.sh
   ```

---

## 5. Render.com Server Configuration

In your **Render Dashboard** for the KIST College Portal service, add the following Environment Variables:

| Variable Name | Example Value | Purpose |
|---|---|---|
| `STORAGE_PROVIDER` | `REMOTE_TERMUX_STORAGE` | Directs uploads to the Termux node |
| `TERMUX_STORAGE_BASE_URL` | `https://storage.kist.ac.in` | Public HTTPS tunnel URL to your phone |
| `TERMUX_STORAGE_TOKEN` | `kist_sec_vault_984128f64580219c` | Shared auth secret matching the phone |
| `TERMUX_STORAGE_TIMEOUT_MS` | `10000` | Request timeout (10 seconds) |
| `MONGODB_URI` | `mongodb+srv://...` | Unchanged MongoDB Atlas database |
| `PORT` | `10000` | Render listening port |

---

## 6. Autostart on Android Device Boot

To ensure the storage node automatically starts whenever the phone restarts:

1. Install **Termux:Boot** from F-Droid.
2. Launch the Termux:Boot app once from your app drawer.
3. In Termux, run:
   ```bash
   mkdir -p ~/.termux/boot
   cp ~/Konark-Institute-Website/termux-boot/start-kist-storage-boot.sh ~/.termux/boot/
   chmod +x ~/.termux/boot/start-kist-storage-boot.sh
   ```
4. In Android Settings, ensure "Autostart" and "Unrestricted Battery" are enabled for Termux:Boot.

---

## 7. Storage Node CLI Command Reference

The `./kist-storage` tool provides standard maintenance commands:

```bash
./kist-storage start     # Starts node in background
./kist-storage stop      # Gracefully stops the node
./kist-storage restart   # Restarts the node
./kist-storage status    # Displays PID, health, categories, and disk usage
./kist-storage public    # Launches Cloudflare Tunnel
./kist-storage backup    # Creates a tar.gz backup in backups/
./kist-storage logs      # Follows live server logs
./kist-storage health    # Queries /storage/health JSON endpoint
```

---

## 8. Security Specifications

- **Token Authentication**: All write (`/storage/upload`) and delete (`/storage/delete`) requests require the `Authorization: Bearer <token>` or `x-termux-storage-token` header.
- **Path Traversal Protection**: File names are sanitized with `path.basename`. Stored files resolve strictly inside their authorized category directory within `STORAGE_ROOT`. Paths containing `..`, `/`, or `\` are rejected with HTTP 400.
- **Executable File Blocking**: File extensions like `.exe`, `.bat`, `.sh`, `.php`, `.js`, `.py`, `.bin`, `.msi`, `.apk` are rejected at both Render and Termux storage layers.
- **Payload Limits**: Max file upload limit defaults to 50MB per file with streaming pipe transmission.
