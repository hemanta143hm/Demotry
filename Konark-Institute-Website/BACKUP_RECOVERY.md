# KIST Digital College Portal Pro — Backup & Recovery Guide

---

## 1. Cloudflare D1 Database Backups
Cloudflare D1 provides automated point-in-time recovery and export capabilities.
To export a D1 database snapshot manually:
```bash
wrangler d1 export kist-college-db --remote --output=backup-d1.sql
```

## 2. Restoring from Backup
To restore D1 from an SQL backup export:
```bash
wrangler d1 execute kist-college-db --remote --file=backup-d1.sql
```

## 3. Google Drive Academic Files Backup
Academic files remain safely in Google Drive. Google Drive maintains version history and trash recovery for 30 days.
