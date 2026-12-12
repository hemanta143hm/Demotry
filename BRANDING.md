# KIST Brand Asset System & Replacement Guide

## Overview

The Konark Institute of Science and Technology (KIST) Digital College Portal uses a **Central Brand Asset System**.
All portal interfaces—including the Home page, Login portal, Student, Faculty, and Owner dashboards, Live Chat, and Android WebView—read their visual identity from a single configuration file without hardcoded image paths.

You can replace the official KIST logo and campus background photos **at any time without editing any HTML, CSS, or JavaScript code**.

---

## 1. Asset Storage Directory

All branding assets reside in a dedicated folder:

```text
Konark-Institute-Website/assets/images/branding/
```

Inside this directory, the system looks for the following canonical files:

| File Name | Purpose | Recommended Dimensions | Supported Formats |
| :--- | :--- | :--- | :--- |
| `kist-logo.png` | Primary institutional logo (headers, cards, badges) | 512 × 512 px (transparent PNG/WEBP) | PNG, WEBP, SVG |
| `kist-campus.jpg` | Campus background & environment photograph | 1920 × 1080 px (16:9 ratio) | JPG, JPEG, WEBP, PNG |
| `kist-campus-hero.jpg` | Home page wide campus hero photograph | 1920 × 1080 px (16:9 ratio) | JPG, JPEG, WEBP, PNG |
| `kist-favicon.png` | Browser tab icon & app badge | 64 × 64 px or 128 × 128 px | PNG, ICO |

---

## 2. How to Replace Images

### Method A: Direct File Replacement (Easiest)

1. Prepare your official KIST logo and campus photo with the exact filenames listed above.
2. Place or overwrite the files in:
   ```bash
   Konark-Institute-Website/assets/images/branding/kist-logo.png
   Konark-Institute-Website/assets/images/branding/kist-campus.jpg
   ```
3. Run the synchronization script (or Android sync command):
   ```bash
   npm run sync-assets
   ```
4. Refresh your browser (see Browser Cache instructions below).

### Method B: Owner Dashboard Branding Panel (Web Interface)

1. Sign in to the portal as **OWNER** (`/login.html` → select **Owner/Admin**).
2. Navigate to **Owner Dashboard → Settings** (`/owner/settings.html`).
3. Scroll to the **Institutional Branding & Visual Identity** panel.
4. Preview the current active logo and campus photo.
5. Choose a file from your computer (max 5MB) and click **Update Official Logo** or **Update Campus Photo**.
6. The server automatically validates the image format and magic bytes, saves the asset safely, and updates the portal live.

---

## 3. Central Configuration File

The central configuration is located at:

```text
Konark-Institute-Website/config/brand.js
```

This configuration defines the institution name, short name, tagline, canonical asset paths, and graceful fallbacks:

```javascript
const KIST_BRAND = {
  institution: {
    fullName: 'Konark Institute of Science and Technology',
    shortName: 'KIST',
    tagline: 'Learn • Innovate • Grow',
    portalName: 'KIST Digital College Portal',
  },
  paths: {
    KIST_LOGO: 'assets/images/branding/kist-logo.png',
    KIST_CAMPUS_BACKGROUND: 'assets/images/branding/kist-campus.jpg',
    KIST_CAMPUS_HERO: 'assets/images/branding/kist-campus-hero.jpg',
    KIST_FAVICON: 'assets/images/branding/kist-favicon.png',
  },
  fallbacks: {
    logo: 'assets/logos/kist_logo.svg',
    campus: 'assets/images/kist_campus.svg',
    favicon: 'assets/logos/kist_logo.svg',
  }
};
```

---

## 4. Fallback Architecture & Zero-AI Guarantee

- **No AI-Generated Placeholders**: The portal strictly forbids generating artificial campus images or logos.
- **Graceful Error Recovery**: If an image file is missing or still being uploaded:
  1. The client script (`scripts/brand.js`) first tries the crisp vector fallback (`assets/logos/kist_logo.svg` or `assets/images/kist_campus.svg`).
  2. If all local image files are absent, it displays an elegant CSS-styled monogram badge with the institution's initials (`KIST`) on an imperial navy background.
  3. The page layout never breaks or crashes.

---

## 5. Mobile & Android Synchronization

When testing on Android or building the Android APK:

1. Assets in `Konark-Institute-Website/assets/images/branding/` are mirrored to:
   ```text
   app/src/main/assets/assets/images/branding/
   ```
2. To synchronize manually from terminal:
   ```bash
   mkdir -p app/src/main/assets/assets/images/branding
   cp -r Konark-Institute-Website/assets/images/branding/* app/src/main/assets/assets/images/branding/
   ```
3. The Android WebView loads these local assets directly via `file:///android_asset/`.

---

## 6. Clearing Browser Cache

If you replaced an image file with the same filename and don't see the new image immediately:

- **Chrome / Edge / Brave**: Press `Ctrl + F5` (Windows/Linux) or `Cmd + Shift + R` (Mac).
- **Firefox**: Press `Ctrl + Shift + R` (Windows/Linux) or `Cmd + Shift + R` (Mac).
- **Mobile Browser**: In Settings, select **Privacy & Security → Clear Browsing Data → Cached Images and Files**.
