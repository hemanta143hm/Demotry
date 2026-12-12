const express = require('express');
const cors = require('cors');
const path = require('path');
const dotenv = require('dotenv');

// Load environment variables from .env if present
dotenv.config({ path: path.join(__dirname, '../.env') });

const connectDB = require('./config/db');
const authRoutes = require('./routes/auth');
const studentRoutes = require('./routes/students');
const facultyRoutes = require('./routes/faculty');
const programRoutes = require('./routes/programs');
const departmentRoutes = require('./routes/departments');
const branchRoutes = require('./routes/branches');
const academicYearRoutes = require('./routes/academicYears');
const semesterRoutes = require('./routes/semesters');
const subjectRoutes = require('./routes/subjects');
const curriculumRoutes = require('./routes/curriculums');
const teachingAssignmentRoutes = require('./routes/teachingAssignments');
const syllabusRoutes = require('./routes/syllabus');
const studyMaterialRoutes = require('./routes/studyMaterials');
const attendanceRoutes = require('./routes/attendance');
const examinationRoutes = require('./routes/examinations');
const examRoomRoutes = require('./routes/examRooms');
const examScheduleRoutes = require('./routes/examSchedules');
const marksRoutes = require('./routes/marks');
const resultRoutes = require('./routes/results');
const backlogRoutes = require('./routes/backlogs');
const assignmentRoutes = require('./routes/assignments');
const assignmentSubmissionRoutes = require('./routes/assignmentSubmissions');
const projectRoutes = require('./routes/projects');
const internshipRoutes = require('./routes/internships');
const noticeRoutes = require('./routes/noticeRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const discussionRoutes = require('./routes/discussionRoutes');
const messageRoutes = require('./routes/messageRoutes');
const libraryRoutes = require('./routes/library');
const placementRoutes = require('./routes/placementRoutes');
const scholarshipRoutes = require('./routes/scholarshipRoutes');
const eventRoutes = require('./routes/eventRoutes');
const ownerRoutes = require('./routes/ownerRoutes');
const chatRoutes = require('./routes/chatRoutes');
const brandRoutes = require('./routes/brandRoutes');
const admissionRoutes = require('./routes/admissionRoutes');
const storageRoutes = require('./routes/storageRoutes');
const { initSocketServer } = require('./services/socketService');
const initAcademicStructure = require('./seed/initAcademic');
const { securityHeaders, secureCors, mongoSanitize } = require('./middleware/security');
const { generalRateLimiter } = require('./middleware/rateLimiter');

const app = express();

// Configure trust proxy safely for reverse proxies (Render, Cloud Run, AWS ALB, Nginx)
app.set('trust proxy', 1);

// Production-safe HTTP security headers (nosniff, clickjacking, XSS filter, referrer-policy)
app.use(securityHeaders);

// Secure CORS configuration
app.use(secureCors);

// Rate limiting for general API requests
app.use(generalRateLimiter);

// Parse JSON request bodies with safe 25MB limit for study materials
app.use(express.json({ limit: '25mb' }));
app.use(express.urlencoded({ extended: true, limit: '25mb' }));

// NoSQL query and parameter injection sanitization
app.use(mongoSanitize);

// Serve static frontend files from parent directory
app.use(express.static(path.join(__dirname, '../')));

// Health check endpoint - safe service information only (never exposes secrets or URIs)
app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'KIST Digital College Portal',
    success: true,
    message: 'KIST Digital College Portal API is operational',
    phase: 'Phase 5, Phase 6, Phase 7, Phase 8, Phase 9, Phase 10, Phase 11 - Marks, Results, Grade, SGPA, CGPA & Backlog Management',
    modules: {
      examinations: 'operational',
      exam_schedules: 'operational',
      exam_rooms: 'operational',
      marks: 'operational',
      results: 'operational',
      backlogs: 'operational',
      discussions: 'operational',
      messages: 'operational',
    },
    environment: process.env.NODE_ENV || 'development',
    timestamp: new Date().toISOString(),
  });
});

// Readiness check endpoint - verifies MongoDB connection availability without exposing credentials
app.get('/api/ready', (req, res) => {
  const mongoose = require('mongoose');
  // 1 = connected, 0 = disconnected, 2 = connecting, 3 = disconnecting
  const isDbConnected = Boolean(mongoose.connection && mongoose.connection.readyState === 1);

  if (isDbConnected) {
    return res.status(200).json({
      status: 'ready',
      database: 'connected',
      service: 'KIST Digital College Portal',
      timestamp: new Date().toISOString(),
    });
  }

  return res.status(503).json({
    status: 'not_ready',
    database: 'disconnected',
    service: 'KIST Digital College Portal',
    message: 'Database connection is not established',
    timestamp: new Date().toISOString(),
  });
});

// Mount Authentication Routes
app.use('/api/auth', authRoutes);

// Mount Brand Asset Management Routes (Phase 20.1)
app.use('/api/brand', brandRoutes);

// Mount Public Admission Routes (Phase 20.3)
app.use('/api/admission', admissionRoutes);

// Mount Student Management Routes (Phase 2)
app.use('/api/students', studentRoutes);

// Mount Faculty Management Routes (Phase 3 & 7)
app.use('/api/faculty', facultyRoutes);

// Mount Academic Hierarchy Routes (Phase 4)
app.use('/api/programs', programRoutes);
app.use('/api/departments', departmentRoutes);
app.use('/api/branches', branchRoutes);

// Mount Academic Structure & Curriculum Routes (Phase 5)
app.use('/api/academic-years', academicYearRoutes);
app.use('/api/semesters', semesterRoutes);
app.use('/api/subjects', subjectRoutes);
app.use('/api/curriculums', curriculumRoutes);

// Mount Teaching Assignment Routes (Phase 7)
app.use('/api/teaching-assignments', teachingAssignmentRoutes);

// Mount Syllabus & Study Material Routes (Phase 8)
app.use('/api/syllabus', syllabusRoutes);
app.use('/api/syllabi', syllabusRoutes); // Alias
app.use('/api/study-materials', studyMaterialRoutes);

// Mount Attendance Routes (Phase 9)
app.use('/api/attendance', attendanceRoutes);

// Mount Examination & Timetable Routes (Phase 10)
app.use('/api/examinations', examinationRoutes);
app.use('/api/exam-rooms', examRoomRoutes);
app.use('/api/exam-schedules', examScheduleRoutes);

// Mount Marks, Evaluation, Results & Backlog Routes (Phase 11)
app.use('/api', marksRoutes);
app.use('/api', resultRoutes);
app.use('/api', backlogRoutes);

// Mount Assignment, Project & Internship Routes (Phase 12)
app.use('/api/assignments', assignmentRoutes);
app.use('/api/assignment-submissions', assignmentSubmissionRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/internships', internshipRoutes);

// Mount Notice Management Routes (Phase 13 Step 1)
app.use('/api/notices', noticeRoutes);

// Mount Notification Management Routes (Phase 13 Step 3)
app.use('/api/notifications', notificationRoutes);

// Mount Discussion Management Routes (Phase 14 Step 1)
app.use('/api/discussions', discussionRoutes);

// Mount Private Academic Messaging Routes (Phase 14 Step 2)
app.use('/api/messages', messageRoutes);

// Mount Library Management Routes (Phase 15 Part A)
app.use('/api/library', libraryRoutes);

// Mount Placement Management Routes (Phase 15 Part B)
app.use('/api/placements', placementRoutes);

// Mount Scholarship Management Routes (Phase 15 Part C)
app.use('/api/scholarships', scholarshipRoutes);

// Mount Campus Events & Activities Routes (Phase 15 Part D)
app.use('/api/events', eventRoutes);

// Mount Owner Full Control Center & System Oversight Routes (Phase 16)
app.use('/api/owner', ownerRoutes);

// Mount Campus Live Chat Routes (Phase 20)
app.use('/api/chat', chatRoutes);

// Mount Institutional Branding Routes (Phase 20.6)
app.use('/api/brand', brandRoutes);

// Mount Online Admission Routes
app.use('/api/admission', admissionRoutes);

// Mount Storage & Cloud Migration Routes
app.use('/api/storage', storageRoutes);

// 404 Handler for undefined API routes
app.use('/api/*', (req, res) => {
  res.status(404).json({
    success: false,
    message: `API endpoint '${req.originalUrl}' not found.`,
  });
});

// Centralized Error Handling Middleware (Section 19)
// Never expose stack traces, secrets, or internal DB errors
app.use((err, req, res, next) => {
  if (process.env.NODE_ENV !== 'test') {
    console.error('[Server Error]', err.message);
  }

  const statusCode = err.statusCode || (err.name === 'ValidationError' || err.name === 'CastError' ? 400 : 500);

  // Sanitized message for client
  let message = err.message || 'An unexpected internal server error occurred.';

  // In production, mask unhandled 500 server errors to prevent internal disclosure
  if (process.env.NODE_ENV === 'production' && statusCode === 500) {
    message = 'An unexpected internal server error occurred. Please try again later.';
  }

  // Handle Mongoose duplicate key error
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0] || 'field';
    message = `An account with this ${field} already exists.`;
  } else if (err.name === 'CastError') {
    message = `Invalid format for resource identifier.`;
  }

  res.status(statusCode).json({
    success: false,
    message: message,
  });
});

// Port and Host configuration: Supports Render, cloud hosting, and local development
const PORT = process.env.PORT || 10000;
const HOST = '0.0.0.0';

let server = null;

if (require.main === module) {
  const startServer = async () => {
    try {
      if (process.env.MONGODB_URI) {
        await connectDB();
        // Idempotent academic hierarchy initialization (preserves all existing data)
        await initAcademicStructure();
      } else {
        console.warn('[Database] MONGODB_URI not provided. Running in memory/mock-ready mode.');
      }
    } catch (dbErr) {
      const safeDbErr = (dbErr.message || '').replace(/\/\/[^@]+@/, '//***:***@');
      console.error('[Database Warning] Failed to connect on startup:', safeDbErr);
      // Let server continue running for frontend static asset serving
    }

    server = app.listen(PORT, HOST, () => {
      // Initialize Socket.IO Real-Time Campus Live Chat server
      try {
        initSocketServer(server, app);
      } catch (sockErr) {
        console.warn('[Socket.IO Warning] Could not initialize real-time server:', sockErr.message);
      }

      console.log('====================================================');
      console.log('  Konark Institute of Science and Technology (KIST)');
      console.log('  Digital College Portal - Production Ready');
      console.log(`  Environment      : ${process.env.NODE_ENV || 'development'}`);
      console.log(`  Server running at: http://${HOST}:${PORT}`);
      console.log(`  Homepage         : http://${HOST}:${PORT}/index.html`);
      console.log(`  Login Page       : http://${HOST}:${PORT}/login.html`);
      console.log(`  Health Check     : http://${HOST}:${PORT}/api/health`);
      console.log(`  Readiness Check  : http://${HOST}:${PORT}/api/ready`);
      console.log('====================================================');
    });
  };

  // Graceful shutdown handler for SIGTERM and SIGINT (Render, Kubernetes, Docker)
  const gracefulShutdown = (signal) => {
    console.log(`[Server] Received ${signal}. Starting graceful shutdown...`);
    if (server) {
      server.close(async () => {
        console.log('[Server] HTTP server closed.');
        try {
          const mongoose = require('mongoose');
          if (mongoose.connection && mongoose.connection.readyState !== 0) {
            await mongoose.connection.close(false);
            console.log('[Database] MongoDB connection closed safely.');
          }
        } catch (err) {
          console.error('[Database Error] Error during connection close:', err.message);
        }
        process.exit(0);
      });

      // Force terminate if graceful shutdown takes longer than 10 seconds
      setTimeout(() => {
        console.error('[Server] Graceful shutdown timed out. Forcing process exit.');
        process.exit(1);
      }, 10000).unref();
    } else {
      process.exit(0);
    }
  };

  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
  process.on('SIGINT', () => gracefulShutdown('SIGINT'));

  startServer();
}

module.exports = app;
