# KIST Digital College Portal Pro — Complete Email Communication System Guide

**Access Route:** `/owner/email-center`  
**Required Role:** Owner, Admin, HOD, or Faculty.

---

## 1. Overview
The Email Communication System integrates reliable transactional email delivery with faculty study material distribution, HOD announcements, and broadcast messaging.

## 2. Core Capabilities
- **Faculty Delivery Options**: When faculty publish study materials or assignments, they can choose Option A (Portal only) or Option B (Portal + Email notification with secure Google Drive links).
- **HOD & Admin Broadcasts**: Department-scoped announcements for HODs and campus-wide emergency broadcasts for Admins.
- **Email Delivery Queue (`email_jobs`)**: D1-backed reliable queue with retry logic, idempotency, and failed delivery tracking.
- **Notification Preferences**: User-managed preferences for email and push notifications.
