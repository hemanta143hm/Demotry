# KIST Digital College Portal Pro — Cloudflare D1 Database Schema Documentation

**Database:** Cloudflare D1 (SQLite-compatible serverless SQL database)  
**Migrations:** `migrations/0001_initial_schema.sql`, `migrations/0002_advanced_schema.sql`, `migrations/0003_soc_support_email.sql`

---

## Complete Table Summary
1. `users` — Authentication credentials & roles (`OWNER`, `ADMIN`, `FACULTY`, `STUDENT`)
2. `students` — Student profiles, roll numbers, course, branch, semester
3. `faculty` — Faculty profiles, department, designation
4. `departments`, `courses`, `subjects` — Academic hierarchy
5. `admissions` — Online admission applications & review workflow
6. `study_materials` — Google Drive file links & metadata
7. `assignments`, `assignment_submissions` — Coursework and student submissions
8. `notices` — Official circulars and announcements
9. `attendance`, `results` — Attendance records and CGPA/SGPA marks history
10. `chat_messages`, `chat_groups`, `chat_group_members` — Campus live chat & rooms
11. `app_settings`, `integration_secrets` — Platform settings & encrypted OAuth tokens
12. `companies`, `job_postings`, `placement_applications` — Placement cell data
13. `digital_ids` — Student digital ID cards with secure QR verification tokens
14. `login_attempts`, `security_alerts` — SOC cybersecurity telemetry & alerts
15. `support_tickets` — Centralized IT support ticketing system
16. `email_jobs` — Reliable email delivery queue
17. `notification_preferences` — User communication settings
18. `audit_logs`, `system_logs` — Activity and diagnostic logging
