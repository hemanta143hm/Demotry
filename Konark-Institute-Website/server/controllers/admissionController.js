const mongoose = require('mongoose');
const AdmissionApplication = require('../models/AdmissionApplication');
const { logAuditEvent } = require('../services/auditService');

// In-memory fallback for testing when DB is disconnected
const inMemoryAdmissionStore = [];

/**
 * Sanitize plain string input to prevent XSS
 */
const sanitize = (str) => {
  if (!str || typeof str !== 'string') return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
    .trim();
};

/**
 * Generate unique Application ID
 */
const generateApplicationId = () => {
  const year = new Date().getFullYear();
  const randomSuffix = Math.random().toString(36).substring(2, 7).toUpperCase();
  return `ADM-${year}-${randomSuffix}`;
};

/**
 * POST /api/admission/apply
 * Public Endpoint: Prospective students can submit admission applications without login.
 * Securely saves application in MongoDB.
 * Does NOT create student account.
 */
exports.submitApplication = async (req, res) => {
  try {
    const {
      fullName,
      email,
      phone,
      dateOfBirth,
      gender,
      program,
      branch,
      tenthPercentage,
      twelfthPercentage,
      entranceExam,
      entranceScore,
      guardianName,
      guardianPhone,
      city,
      state,
      pincode,
    } = req.body;

    // Validation
    if (!fullName || typeof fullName !== 'string' || !fullName.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Full name is required.',
      });
    }

    if (!email || typeof email !== 'string' || !email.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Email address is required.',
      });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid email address.',
      });
    }

    if (!phone || typeof phone !== 'string' || !phone.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Phone number is required.',
      });
    }

    if (!program || typeof program !== 'string' || !program.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Please select a program.',
      });
    }

    if (!branch || typeof branch !== 'string' || !branch.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Please select a branch / specialization.',
      });
    }

    // Percentage validations
    let p10 = tenthPercentage !== undefined && tenthPercentage !== null && tenthPercentage !== '' ? Number(tenthPercentage) : null;
    let p12 = twelfthPercentage !== undefined && twelfthPercentage !== null && twelfthPercentage !== '' ? Number(twelfthPercentage) : null;

    if (p10 !== null && (isNaN(p10) || p10 < 0 || p10 > 100)) {
      return res.status(400).json({
        success: false,
        message: '10th percentage must be between 0 and 100.',
      });
    }

    if (p12 !== null && (isNaN(p12) || p12 < 0 || p12 > 100)) {
      return res.status(400).json({
        success: false,
        message: '12th percentage must be between 0 and 100.',
      });
    }

    const applicationId = generateApplicationId();
    const cleanEmail = email.trim().toLowerCase();
    const cleanFullName = sanitize(fullName);
    const cleanPhone = phone.trim();
    const cleanProgram = program.trim();
    const cleanBranch = branch.trim();

    const applicationData = {
      applicationId,
      fullName: cleanFullName,
      email: cleanEmail,
      phone: cleanPhone,
      dateOfBirth: dateOfBirth ? String(dateOfBirth).trim() : '',
      gender: gender ? String(gender).trim() : '',
      program: cleanProgram,
      branch: cleanBranch,
      tenthPercentage: p10,
      twelfthPercentage: p12,
      entranceExam: entranceExam ? String(entranceExam).trim() : 'None',
      entranceScore: entranceScore ? String(entranceScore).trim() : '',
      guardianName: guardianName ? sanitize(guardianName) : '',
      guardianPhone: guardianPhone ? String(guardianPhone).trim() : '',
      address: {
        city: city ? sanitize(city) : '',
        state: state ? sanitize(state) : '',
        pincode: pincode ? String(pincode).trim() : '',
      },
      status: 'SUBMITTED',
      adminNotes: '',
      reviewedBy: null,
      reviewedAt: null,
      ipAddress: req.ip || '',
    };

    let savedApp;

    if (mongoose.connection && mongoose.connection.readyState === 1) {
      const appDoc = new AdmissionApplication(applicationData);
      await appDoc.save();
      savedApp = appDoc.toSafeObject();

      // Log event to audit service
      try {
        await logAuditEvent({
          actorUserId: 'PUBLIC_APPLICANT',
          actorRole: 'ANONYMOUS',
          action: 'ADMISSION_APPLICATION_SUBMITTED',
          targetResource: `admission:${applicationId}`,
          details: `Public admission application submitted for ${cleanProgram} (${cleanBranch}) by ${cleanEmail}`,
          ipAddress: req.ip,
        });
      } catch (auditErr) {
        console.warn('[Admission] Audit log failed:', auditErr.message);
      }
    } else {
      savedApp = {
        ...applicationData,
        id: `mock-${Date.now()}`,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      inMemoryAdmissionStore.push(savedApp);
    }

    return res.status(201).json({
      success: true,
      message: 'Admission application submitted successfully. The KIST Admissions Office will review your application.',
      applicationId,
      data: {
        applicationId: savedApp.applicationId,
        fullName: savedApp.fullName,
        email: savedApp.email,
        program: savedApp.program,
        branch: savedApp.branch,
        status: savedApp.status,
        createdAt: savedApp.createdAt,
      },
    });
  } catch (err) {
    console.error('[AdmissionController] Error submitting application:', err);
    return res.status(500).json({
      success: false,
      message: 'Failed to process admission application. Please try again.',
    });
  }
};

/**
 * GET /api/admission/applications
 * Protected Endpoint: Only OWNER or ADMIN can view applications.
 */
exports.getApplications = async (req, res) => {
  try {
    const userRole = (req.user?.role || '').toUpperCase();
    if (userRole !== 'OWNER' && userRole !== 'ADMIN') {
      return res.status(403).json({
        success: false,
        message: 'Access denied: Only Owner/Admin can access admission applications.',
      });
    }

    const { status, program, q, page = 1, limit = 50 } = req.query;
    const pageNum = Math.max(parseInt(page, 10) || 1, 1);
    const limitNum = Math.min(Math.max(parseInt(limit, 10) || 50, 1), 100);

    if (mongoose.connection && mongoose.connection.readyState === 1) {
      const filter = {};
      if (status) filter.status = status.toUpperCase();
      if (program) filter.program = program;
      if (q) {
        const queryRegex = new RegExp(q.trim(), 'i');
        filter.$or = [
          { applicationId: queryRegex },
          { fullName: queryRegex },
          { email: queryRegex },
          { phone: queryRegex },
        ];
      }

      const total = await AdmissionApplication.countDocuments(filter);
      const docs = await AdmissionApplication.find(filter)
        .sort({ createdAt: -1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum);

      return res.status(200).json({
        success: true,
        count: docs.length,
        total,
        page: pageNum,
        totalPages: Math.ceil(total / limitNum) || 1,
        applications: docs.map((doc) => doc.toSafeObject()),
      });
    }

    // In-memory fallback
    let results = [...inMemoryAdmissionStore];
    if (status) results = results.filter((a) => a.status === status.toUpperCase());
    if (program) results = results.filter((a) => a.program === program);
    if (q) {
      const lower = q.toLowerCase();
      results = results.filter(
        (a) =>
          a.applicationId.toLowerCase().includes(lower) ||
          a.fullName.toLowerCase().includes(lower) ||
          a.email.toLowerCase().includes(lower)
      );
    }
    const total = results.length;
    const paged = results.slice((pageNum - 1) * limitNum, pageNum * limitNum);

    return res.status(200).json({
      success: true,
      count: paged.length,
      total,
      page: pageNum,
      totalPages: Math.ceil(total / limitNum) || 1,
      applications: paged,
    });
  } catch (err) {
    console.error('[AdmissionController] Error fetching applications:', err);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve admission applications.',
    });
  }
};

/**
 * GET /api/admission/applications/:applicationId
 * Protected Endpoint: Retrieve single application details (OWNER/ADMIN only)
 */
exports.getApplicationById = async (req, res) => {
  try {
    const userRole = (req.user?.role || '').toUpperCase();
    if (userRole !== 'OWNER' && userRole !== 'ADMIN') {
      return res.status(403).json({
        success: false,
        message: 'Access denied: Only Owner/Admin can view admission application details.',
      });
    }

    const { applicationId } = req.params;

    if (mongoose.connection && mongoose.connection.readyState === 1) {
      const doc = await AdmissionApplication.findOne({ applicationId: applicationId.toUpperCase() });
      if (!doc) {
        return res.status(404).json({
          success: false,
          message: `Admission application '${applicationId}' not found.`,
        });
      }
      return res.status(200).json({
        success: true,
        application: doc.toSafeObject(),
      });
    }

    const item = inMemoryAdmissionStore.find((a) => a.applicationId === applicationId.toUpperCase());
    if (!item) {
      return res.status(404).json({
        success: false,
        message: `Admission application '${applicationId}' not found.`,
      });
    }

    return res.status(200).json({
      success: true,
      application: item,
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve admission application.',
    });
  }
};

/**
 * PATCH /api/admission/applications/:applicationId/status
 * Protected Endpoint: Update application review status & notes (OWNER/ADMIN only)
 */
exports.updateApplicationStatus = async (req, res) => {
  try {
    const userRole = (req.user?.role || '').toUpperCase();
    if (userRole !== 'OWNER' && userRole !== 'ADMIN') {
      return res.status(403).json({
        success: false,
        message: 'Access denied: Only Owner/Admin can update admission applications.',
      });
    }

    const { applicationId } = req.params;
    const { status, adminNotes } = req.body;

    const validStatuses = ['SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'REJECTED'];
    if (!status || !validStatuses.includes(status.toUpperCase())) {
      return res.status(400).json({
        success: false,
        message: `Invalid status. Must be one of: ${validStatuses.join(', ')}`,
      });
    }

    const newStatus = status.toUpperCase();
    const reviewerId = req.user.userId || req.user.id || 'OWNER';

    if (mongoose.connection && mongoose.connection.readyState === 1) {
      const doc = await AdmissionApplication.findOne({ applicationId: applicationId.toUpperCase() });
      if (!doc) {
        return res.status(404).json({
          success: false,
          message: `Admission application '${applicationId}' not found.`,
        });
      }

      doc.status = newStatus;
      if (adminNotes !== undefined) {
        doc.adminNotes = sanitize(adminNotes);
      }
      doc.reviewedBy = reviewerId;
      doc.reviewedAt = new Date();
      await doc.save();

      // Audit log
      try {
        await logAuditEvent({
          actorUserId: reviewerId,
          actorRole: userRole,
          action: 'ADMISSION_APPLICATION_STATUS_UPDATED',
          targetResource: `admission:${applicationId}`,
          details: `Application status changed to ${newStatus} by ${reviewerId}`,
          ipAddress: req.ip,
        });
      } catch (auditErr) {
        console.warn('[Admission] Audit log failed:', auditErr.message);
      }

      return res.status(200).json({
        success: true,
        message: `Admission application status updated to ${newStatus}.`,
        application: doc.toSafeObject(),
      });
    }

    const item = inMemoryAdmissionStore.find((a) => a.applicationId === applicationId.toUpperCase());
    if (!item) {
      return res.status(404).json({
        success: false,
        message: `Admission application '${applicationId}' not found.`,
      });
    }

    item.status = newStatus;
    if (adminNotes !== undefined) item.adminNotes = sanitize(adminNotes);
    item.reviewedBy = reviewerId;
    item.reviewedAt = new Date();
    item.updatedAt = new Date();

    return res.status(200).json({
      success: true,
      message: `Admission application status updated to ${newStatus}.`,
      application: item,
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: 'Failed to update admission application status.',
    });
  }
};

/**
 * GET /api/admission/stats
 * Protected Endpoint: Summary statistics for Owner Dashboard
 */
exports.getAdmissionStats = async (req, res) => {
  try {
    const userRole = (req.user?.role || '').toUpperCase();
    if (userRole !== 'OWNER' && userRole !== 'ADMIN') {
      return res.status(403).json({
        success: false,
        message: 'Access denied.',
      });
    }

    if (mongoose.connection && mongoose.connection.readyState === 1) {
      const [total, submitted, underReview, approved, rejected] = await Promise.all([
        AdmissionApplication.countDocuments(),
        AdmissionApplication.countDocuments({ status: 'SUBMITTED' }),
        AdmissionApplication.countDocuments({ status: 'UNDER_REVIEW' }),
        AdmissionApplication.countDocuments({ status: 'APPROVED' }),
        AdmissionApplication.countDocuments({ status: 'REJECTED' }),
      ]);

      return res.status(200).json({
        success: true,
        stats: {
          total,
          submitted,
          underReview,
          approved,
          rejected,
        },
      });
    }

    return res.status(200).json({
      success: true,
      stats: {
        total: inMemoryAdmissionStore.length,
        submitted: inMemoryAdmissionStore.filter((a) => a.status === 'SUBMITTED').length,
        underReview: inMemoryAdmissionStore.filter((a) => a.status === 'UNDER_REVIEW').length,
        approved: inMemoryAdmissionStore.filter((a) => a.status === 'APPROVED').length,
        rejected: inMemoryAdmissionStore.filter((a) => a.status === 'REJECTED').length,
      },
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve admission statistics.',
    });
  }
};
