# KIST Digital College Portal PRO
## Mobile Self-Hosted Server & Local Storage Setup Guide (Android Termux)

> **Zero Monthly Cost (₹0/Month) Architecture**  
> Turn any spare or daily-use Android smartphone into the official, 24/7 self-hosted server and storage node for the **Konark Institute of Science and Technology (KIST)** Digital College Portal.

---

### Executive Architecture Summary

| Component | Provider / Location | Monthly Cost | Data Retained |
| :--- | :--- | :--- | :--- |
| **Server Runtime** | Node.js Express inside Android Termux | **₹0** | Core business logic, APIs, Socket.IO live chat |
| **Local File Storage** | Phone Internal Storage (`./storage`) | **₹0** | Study materials, submissions, notices, branding, chat media |
| **College Database** | MongoDB Atlas Cloud (M0 Free Tier) | **₹0** | Users, RBAC, courses, grades, attendance, records |
| **Public HTTPS Access** | Cloudflare Tunnel (`cloudflared`) | **₹0** | Worldwide encrypted TLS/HTTPS access |
| **Campus Wi-Fi** | Local Network Direct IP (`192.168.x.x`) | **₹0** | Ultra-fast local classroom/campus browsing |

---

### Key Requirements & Phone Specifications

- **Device:** Any Android smartphone running **Android 7.0 (Nougat) or newer** (Android 8, 9, 10, 11, 12, 13, 14, 15+ supported).
- **RAM:** Minimum 2 GB RAM (3 GB+ recommended).
- **Free Storage:** Minimum 1 GB free space for Node.js runtime and base files. Additional space depends on academic uploads.
- **Network:** Connected to home/campus Wi-Fi or mobile hotspot.

---

## Step 1: Install Termux from F-Droid

> ⚠️ **CRITICAL WARNING:** Do **NOT** install Termux from the Google Play Store. The Google Play Store version has been deprecated since 2020 and cannot update packages.

1. Download and install the **F-Droid App Store** or directly download the Termux APK from F-Droid:
   - **Termux on F-Droid:** [https://f-droid.org/en/packages/com.termux/](https://f-droid.org/en/packages/com.termux/)
2. Optional but recommended: Download **Termux:Boot** from F-Droid to enable automatic server startup when your phone reboots:
   - **Termux:Boot on F-Droid:** [https://f-droid.org/en/packages/com.termux.boot/](https://f-droid.org/en/packages/com.termux.boot/)
3. Open Termux on your phone.

---

## Step 2: Install Core Packages & Dependencies

In your Termux terminal, run the following commands in sequence:

```bash
# Update repository index and upgrade packages
pkg update && pkg upgrade -y

# Install Node.js LTS, Git, and OpenSSL
pkg install nodejs-lts git openssh curl tar -y

# Optional: Install Cloudflare Tunnel for worldwide access
pkg install cloudflared -y

# Grant Termux access to phone storage (tap 'Allow' on the Android popup)
termux-setup-storage
```

Verify the installation:
```bash
node -v   # Should output v18.x, v20.x, or v22.x
npm -v    # Should output v9.x or v10.x
```

---

## Step 3: Transfer or Clone the KIST Portal

### Option A: Clone from Git Repository
```bash
cd ~
git clone <your-repository-url> Konark-Institute-Website
cd Konark-Institute-Website
```

### Option B: Transfer Project ZIP from PC or Downloads Folder
If you downloaded `Konark-Institute-Website` as a ZIP file to your phone's Download directory:
```bash
cd ~
cp ~/storage/shared/Download/Konark-Institute-Website.zip ~/
unzip Konark-Institute-Website.zip
cd Konark-Institute-Website
```

Install production dependencies:
```bash
npm install --production
```

---

## Step 4: Configure Your Environment (`.env`)

Copy the template configuration:
```bash
cp .env.example .env
```

Edit the `.env` file using `nano .env`:
```bash
nano .env
```

Ensure the following variables are configured:
```env
NODE_ENV=production
PORT=10000

# Primary Self-Hosted Storage Provider
STORAGE_PROVIDER=LOCAL_TERMUX_STORAGE
LOCAL_STORAGE_ROOT=./storage

# MongoDB Atlas Cloud URI (keeps database persistent across restarts)
MONGODB_URI=mongodb+srv://<username>:<password>@cluster0.abcde.mongodb.net/kist_db?retryWrites=true&w=majority

# JWT Authentication Secret (64+ random characters)
JWT_SECRET=kist_ultra_secure_jwt_token_key_change_me_to_random_string_2026

# CORS: Allow local Wi-Fi and browser connections
CORS_ORIGIN=*

# Optional: Cloudflare Tunnel Token (leave blank for zero-config quick tunnel)
CLOUDFLARE_TUNNEL_TOKEN=
```

Press `Ctrl + O` then `Enter` to save, and `Ctrl + X` to exit `nano`.

---

## Step 5: Server Management with `kist` CLI

The project includes an all-in-one management utility:

```bash
# Make all management scripts executable
chmod +x *.sh kist
```

*(Optional: Add `kist` to your Termux path for instant access from anywhere)*:
```bash
ln -sf "$(pwd)/kist" "$PREFIX/bin/kist"
```

### Server Commands Overview

| Action | Command | Description |
| :--- | :--- | :--- |
| **Start Server** | `./start-kist.sh` or `kist start` | Starts Node.js in daemon background mode |
| **Stop Server** | `./stop-kist.sh` or `kist stop` | Gracefully shuts down the server |
| **Restart Server**| `./restart-kist.sh` or `kist restart`| Clean shutdown and startup |
| **Server Status** | `./status-kist.sh` or `kist status` | Displays PID, RAM usage, Wi-Fi IP, and storage stats |
| **Public HTTPS**  | `./start-kist-public.sh` or `kist public` | Starts free Cloudflare Tunnel for worldwide access |
| **Storage Backup**| `./backup-kist.sh` or `kist backup` | Creates `.tar.gz` archive of physical assets |
| **Live Logs**     | `kist logs` or `tail -f logs/kist-server.log` | Streams live server output and requests |

---

## Step 6: Connecting to Your Server

### 1. On the Same Phone (Localhost)
Open Chrome, Brave, or the Android WebView app on your phone and navigate to:
```
http://localhost:10000
```

### 2. On Other Devices via Campus / Home Wi-Fi
Run `./status-kist.sh` to find your phone's Wi-Fi IP address (e.g., `192.168.1.45`).  
Students, faculty, and laptops connected to the same Wi-Fi network can visit:
```
http://192.168.1.45:10000
```

### 3. Worldwide Public Access via Cloudflare Tunnel (Free HTTPS)
To make your phone server accessible from anywhere in the world without port forwarding or a public static IP:

```bash
./start-kist-public.sh
```
Cloudflare will assign an instant, secure HTTPS URL such as:
```
https://random-words-1234.trycloudflare.com
```
Anyone worldwide can open this link to log in, submit assignments, take attendance, and download lecture notes!

---

## Step 7: Keeping the Server Running 24/7 (Android Doze Fix)

By default, Android powers down background apps when the screen turns off. Follow these steps to ensure continuous 24/7 operation:

### 1. Disable Android Battery Optimization
- Open your phone's **Settings** $\rightarrow$ **Apps** $\rightarrow$ **Termux** $\rightarrow$ **Battery**.
- Select **Unrestricted** (or **Don't Optimize**).
- Disable "Pause app activity if unused".

### 2. Acquire Termux CPU Wake Lock
In Termux, run:
```bash
termux-wake-lock
```
A persistent notification saying *"Termux: Wake lock held"* will appear in your Android status bar, keeping the CPU active while the screen is off.

### 3. Enable Auto-Start on Boot (Termux:Boot)
1. Open the **Termux:Boot** app once from your app drawer to register Android permissions.
2. In Termux, run:
```bash
mkdir -p ~/.termux/boot
cp ~/Konark-Institute-Website/termux-boot/start-kist-boot.sh ~/.termux/boot/
chmod +x ~/.termux/boot/start-kist-boot.sh
```
Whenever your phone reboots or powers on, the KIST Portal server will automatically start!

---

## Step 8: Physical Storage Hierarchy & Backups

All files uploaded to the portal are securely categorized on your phone in the `./storage/` folder:

```
storage/
├── admission/               # Student admission documents & verification proofs
├── assignment-submissions/  # Student homework & lab assignments
├── branding/                # KIST institutional logos, banners, favicons
├── chat/                    # Campus live chat attachments & shared images
├── events/                  # College event flyers & announcements
├── library/                 # E-books, research publications, journals
├── notices/                 # Official circulars & exam notifications
├── placement/               # Placement brochures & company recruitment kits
├── profiles/                # Student & faculty ID photos
├── projects/                # Capstone and mini-project project source zips
├── scholarships/            # Scholarship applications & caste/income certificates
└── study-materials/         # Lecture notes, syllabus PDFs, lab manuals
```

### Automated Backup Command
To back up all uploaded materials to an archive:
```bash
./backup-kist.sh
```
This generates a compressed file: `backups/kist-storage-backup-YYYYMMDD_HHMMSS.tar.gz`.  
Copy this file to your phone's Download folder or Google Drive:
```bash
cp backups/*.tar.gz ~/storage/shared/Download/
```

> **Database Safety:** All student credentials, grades, attendance logs, and database records remain continuously backed up in **MongoDB Atlas Cloud**. Even if your phone is lost or damaged, your database records are 100% safe.

---

## Step 9: Dual-Mode Compatibility (Termux + Render)

The KIST Digital College Portal PRO codebase is built with **Dual-Mode Intelligence**:

1. **When deployed on Android Termux:**  
   - Binds to `0.0.0.0` on port `10000`.  
   - Directs all uploaded files to phone storage in `./storage/`.  
   - Provides ₹0/month permanent operation with zero external service dependencies.

2. **When deployed on Render.com:**  
   - Render automatically runs `npm start` (starting `server/app.js`).  
   - Works immediately with local filesystem or optional Firebase Cloud Storage if credentials are configured in Render environment variables.  
   - No code edits or branches required.

---

### Need Help?
- Run `kist status` to check server diagnostics and IP addresses.
- View real-time logs with `kist logs`.
- Contact KIST Systems Administrator for credential recovery.
