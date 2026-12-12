# Worker Route Migration Audit

Legacy Express mounts found: **40**. Worker explicit endpoint groups currently implemented: **11** (some endpoints are not feature-complete equivalents).

## Worker endpoints currently implemented

- `POST /api/auth/login`
- `POST /api/admissions`
- `POST /api/drive/upload`
- `GET /api/drive/files`
- `POST /api/drive/files`
- `POST /api/admin/migration/import`
- `GET /api/admin/migration/runs`
- `GET /api/soc/overview`
- `GET /api/support/tickets`
- `GET /api/health / /health`
- `GET /api/drive/files/:id/download`

## Legacy Express mounts still requiring route-by-route parity review

| Mount | Express router | Status |
|---|---|---|
| `/api/auth` | `authRoutes` | Pending Worker parity review |
| `/api/brand` | `brandRoutes` | Pending Worker parity review |
| `/api/admission` | `admissionRoutes` | Pending Worker parity review |
| `/api/students` | `studentRoutes` | Pending Worker parity review |
| `/api/faculty` | `facultyRoutes` | Pending Worker parity review |
| `/api/programs` | `programRoutes` | Pending Worker parity review |
| `/api/departments` | `departmentRoutes` | Pending Worker parity review |
| `/api/branches` | `branchRoutes` | Pending Worker parity review |
| `/api/academic-years` | `academicYearRoutes` | Pending Worker parity review |
| `/api/semesters` | `semesterRoutes` | Pending Worker parity review |
| `/api/subjects` | `subjectRoutes` | Pending Worker parity review |
| `/api/curriculums` | `curriculumRoutes` | Pending Worker parity review |
| `/api/teaching-assignments` | `teachingAssignmentRoutes` | Pending Worker parity review |
| `/api/syllabus` | `syllabusRoutes` | Pending Worker parity review |
| `/api/syllabi` | `syllabusRoutes` | Pending Worker parity review |
| `/api/study-materials` | `studyMaterialRoutes` | Pending Worker parity review |
| `/api/attendance` | `attendanceRoutes` | Pending Worker parity review |
| `/api/examinations` | `examinationRoutes` | Pending Worker parity review |
| `/api/exam-rooms` | `examRoomRoutes` | Pending Worker parity review |
| `/api/exam-schedules` | `examScheduleRoutes` | Pending Worker parity review |
| `/api` | `marksRoutes` | Pending Worker parity review |
| `/api` | `resultRoutes` | Pending Worker parity review |
| `/api` | `backlogRoutes` | Pending Worker parity review |
| `/api/assignments` | `assignmentRoutes` | Pending Worker parity review |
| `/api/assignment-submissions` | `assignmentSubmissionRoutes` | Pending Worker parity review |
| `/api/projects` | `projectRoutes` | Pending Worker parity review |
| `/api/internships` | `internshipRoutes` | Pending Worker parity review |
| `/api/notices` | `noticeRoutes` | Pending Worker parity review |
| `/api/notifications` | `notificationRoutes` | Pending Worker parity review |
| `/api/discussions` | `discussionRoutes` | Pending Worker parity review |
| `/api/messages` | `messageRoutes` | Pending Worker parity review |
| `/api/library` | `libraryRoutes` | Pending Worker parity review |
| `/api/placements` | `placementRoutes` | Pending Worker parity review |
| `/api/scholarships` | `scholarshipRoutes` | Pending Worker parity review |
| `/api/events` | `eventRoutes` | Pending Worker parity review |
| `/api/owner` | `ownerRoutes` | Pending Worker parity review |
| `/api/chat` | `chatRoutes` | Pending Worker parity review |
| `/api/brand` | `brandRoutes` | Pending Worker parity review |
| `/api/admission` | `admissionRoutes` | Pending Worker parity review |
| `/api/storage` | `storageRoutes` | Pending Worker parity review |

## Cutover rule

Do not switch the production website or Android app to the Worker until each mount has a tested equivalent, role/ownership checks, pagination/filter behavior, error contract, and data migration reconciliation. A matching URL alone is not feature parity.
