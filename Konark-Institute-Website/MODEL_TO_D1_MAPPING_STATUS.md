# KIST MongoDB Model → D1 Coverage (Migration 0005)

This migration creates a D1 destination for every unique legacy model and adds a lossless JSON archive column to existing domain tables. It does **not** claim that all legacy business logic has been ported. `legacy_data_json` is a preservation/import layer until each model is normalized and every route is verified.

| MongoDB model | D1 destination | Migration 0005 action |
|---|---|---|
| `AcademicYear` | `academic_years` | Creates table with legacy_source_id + legacy_data_json |
| `AdmissionApplication` | `admissions` | Adds legacy_source_id + legacy_data_json |
| `Assignment` | `assignments` | Adds legacy_source_id + legacy_data_json |
| `AssignmentSubmission` | `assignment_submissions` | Adds legacy_source_id + legacy_data_json |
| `Attendance` | `attendance` | Adds legacy_source_id + legacy_data_json |
| `AuditLog` | `audit_logs` | Adds legacy_source_id + legacy_data_json |
| `Backlog` | `backlogs` | Creates table with legacy_source_id + legacy_data_json |
| `Branch` | `branches` | Creates table with legacy_source_id + legacy_data_json |
| `BrandSetting` | `brand_settings` | Creates table with legacy_source_id + legacy_data_json |
| `CampusEvent` | `events` | Creates table with legacy_source_id + legacy_data_json |
| `Event` | `events` | Alias (same collection as CampusEvent) |
| `ChatMessage` | `chat_messages` | Adds legacy_source_id + legacy_data_json |
| `Conversation` | `conversations` | Creates table with legacy_source_id + legacy_data_json |
| `CumulativeResult` | `cumulative_results` | Creates table with legacy_source_id + legacy_data_json |
| `Curriculum` | `curriculums` | Creates table with legacy_source_id + legacy_data_json |
| `Department` | `departments` | Adds legacy_source_id + legacy_data_json |
| `DeviceToken` | `device_tokens` | Creates table with legacy_source_id + legacy_data_json |
| `Discussion` | `discussions` | Creates table with legacy_source_id + legacy_data_json |
| `DiscussionMessage` | `discussion_messages` | Creates table with legacy_source_id + legacy_data_json |
| `EventRegistration` | `event_registrations` | Creates table with legacy_source_id + legacy_data_json |
| `ExamRoom` | `exam_rooms` | Creates table with legacy_source_id + legacy_data_json |
| `ExamSchedule` | `exam_schedules` | Creates table with legacy_source_id + legacy_data_json |
| `Examination` | `examinations` | Creates table with legacy_source_id + legacy_data_json |
| `Faculty` | `faculty` | Adds legacy_source_id + legacy_data_json |
| `Internship` | `internships` | Creates table with legacy_source_id + legacy_data_json |
| `LibraryBook` | `library_books` | Creates table with legacy_source_id + legacy_data_json |
| `LibraryTransaction` | `library_transactions` | Creates table with legacy_source_id + legacy_data_json |
| `Marks` | `marks` | Creates table with legacy_source_id + legacy_data_json |
| `Message` | `messages` | Creates table with legacy_source_id + legacy_data_json |
| `Notice` | `notices` | Adds legacy_source_id + legacy_data_json |
| `NoticeRead` | `notice_reads` | Creates table with legacy_source_id + legacy_data_json |
| `Notification` | `notifications` | Creates table with legacy_source_id + legacy_data_json |
| `PasswordResetToken` | `password_reset_tokens` | Creates table with legacy_source_id + legacy_data_json |
| `PlacementApplication` | `placement_applications` | Adds legacy_source_id + legacy_data_json |
| `PlacementDrive` | `placement_drives` | Creates table with legacy_source_id + legacy_data_json |
| `Program` | `programs` | Creates table with legacy_source_id + legacy_data_json |
| `Project` | `projects` | Creates table with legacy_source_id + legacy_data_json |
| `Scholarship` | `scholarships` | Creates table with legacy_source_id + legacy_data_json |
| `ScholarshipApplication` | `scholarship_applications` | Creates table with legacy_source_id + legacy_data_json |
| `Semester` | `semesters` | Creates table with legacy_source_id + legacy_data_json |
| `SemesterResult` | `semester_results` | Creates table with legacy_source_id + legacy_data_json |
| `Student` | `students` | Adds legacy_source_id + legacy_data_json |
| `StudyMaterial` | `study_materials` | Adds legacy_source_id + legacy_data_json |
| `Subject` | `subjects` | Adds legacy_source_id + legacy_data_json |
| `Syllabus` | `syllabi` | Creates table with legacy_source_id + legacy_data_json |
| `TeachingAssignment` | `teaching_assignments` | Creates table with legacy_source_id + legacy_data_json |
| `User` | `users` | Adds legacy_source_id + legacy_data_json |

## Important limits
- Existing table columns are not yet a field-for-field replacement for every Mongoose field, nested object, array, enum, or middleware hook.
- Imported records must first be exported from the old data source and inserted into the legacy archive; this ZIP cannot access your private database credentials.
- Worker CRUD routes and all 37 Express route modules still require feature-by-feature porting and tests.
- Do not remove the old backend or source data until record counts and application behavior are reconciled.
