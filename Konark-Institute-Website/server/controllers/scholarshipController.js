const Scholarship = require('../models/Scholarship');
const ScholarshipApplication = require('../models/ScholarshipApplication');
const Student = require('../models/Student');
const User = require('../models/User');
const { createSingleNotification } = require('../services/notificationService');

/**
 * GET /api/scholarships
 * List scholarships with optional filters
 */
exports.getScholarships = async (req, res, next) => {
  try {
    const { status, category, search } = req.query;
    const query = {};

    if (req.user && req.user.role === 'OWNER') {
      if (status && status !== 'ALL') query.status = status;
    } else {
      query.status = { $ne: 'ARCHIVED' };
      if (status && status !== 'ALL') query.status = status;
    }

    if (category && category !== 'ALL') {
      query.category = category.toUpperCase();
    }

    if (search && search.trim()) {
      const s = search.trim();
      query.$or = [
        { name: { $regex: s, $options: 'i' } },
        { provider: { $regex: s, $options: 'i' } },
        { scholarshipId: { $regex: s, $options: 'i' } },
      ];
    }

    const scholarships = await Scholarship.find(query).sort({ deadline: 1, createdAt: -1 }).lean();

    // If student, enrich with application status
    if (req.user && req.user.role === 'STUDENT') {
      const myApps = await ScholarshipApplication.find({ userId: req.user.userId })
        .select('scholarshipId status')
        .lean();
      const map = {};
      myApps.forEach((a) => {
        map[a.scholarshipId] = a.status;
      });

      const enriched = scholarships.map((s) => ({
        ...s,
        hasApplied: !!map[s.scholarshipId],
        applicationStatus: map[s.scholarshipId] || null,
      }));

      return res.status(200).json({
        success: true,
        data: enriched,
      });
    }

    res.status(200).json({
      success: true,
      data: scholarships,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/scholarships/:id
 * Retrieve single scholarship
 */
exports.getScholarshipById = async (req, res, next) => {
  try {
    const { id } = req.params;
    let scholarship = null;

    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      scholarship = await Scholarship.findById(id).lean();
    }
    if (!scholarship) {
      scholarship = await Scholarship.findOne({ scholarshipId: id.toUpperCase() }).lean();
    }

    if (!scholarship) {
      return res.status(404).json({
        success: false,
        message: `Scholarship '${id}' not found.`,
      });
    }

    let applicantCount = 0;
    if (req.user.role === 'OWNER') {
      applicantCount = await ScholarshipApplication.countDocuments({
        scholarshipId: scholarship.scholarshipId,
      });
    }

    res.status(200).json({
      success: true,
      data: {
        ...scholarship,
        applicantCount,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/scholarships
 * Create new scholarship
 * Access: OWNER only
 */
exports.createScholarship = async (req, res, next) => {
  try {
    const {
      name,
      provider,
      description,
      eligibility,
      category,
      amount,
      deadline,
      requiredDocuments,
      status,
    } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: 'Scholarship name is required.' });
    }
    if (!provider || !provider.trim()) {
      return res.status(400).json({ success: false, message: 'Provider name is required.' });
    }
    if (amount === undefined || isNaN(Number(amount)) || Number(amount) < 0) {
      return res.status(400).json({ success: false, message: 'Valid non-negative amount is required.' });
    }
    if (!deadline) {
      return res.status(400).json({ success: false, message: 'Application deadline is required.' });
    }

    const scholarshipId = await Scholarship.generateScholarshipId();

    const scholarship = new Scholarship({
      scholarshipId,
      name: name.trim(),
      provider: provider.trim(),
      description: (description || '').trim(),
      eligibility: (eligibility || '').trim(),
      category: category || 'MERIT',
      amount: Number(amount),
      deadline: new Date(deadline),
      requiredDocuments: Array.isArray(requiredDocuments)
        ? requiredDocuments
        : typeof requiredDocuments === 'string'
        ? requiredDocuments.split(',').map((d) => d.trim()).filter(Boolean)
        : ['Academic Marksheet', 'Income Certificate', 'Aadhaar Card'],
      status: status || 'ACTIVE',
      createdBy: req.user.userId,
    });

    await scholarship.save();

    // Notify active students asynchronously
    (async () => {
      try {
        const students = await Student.find({ status: { $ne: 'SUSPENDED' } }).select('userId').lean();
        for (const s of students) {
          createSingleNotification({
            userId: s.userId,
            title: `New Scholarship: ${scholarship.name}`,
            message: `${scholarship.provider} announced ${scholarship.name} (Amount: ₹${scholarship.amount}). Deadline: ${new Date(scholarship.deadline).toLocaleDateString()}.`,
            notificationType: 'SCHOLARSHIP',
            priority: 'NORMAL',
            actionUrl: 'scholarship.html',
          }).catch(() => {});
        }
      } catch (_) {}
    })();

    res.status(201).json({
      success: true,
      message: `Scholarship '${scholarship.name}' announced successfully.`,
      data: scholarship,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PUT /api/scholarships/:id
 * Update scholarship
 * Access: OWNER only
 */
exports.updateScholarship = async (req, res, next) => {
  try {
    const { id } = req.params;
    const scholarship = await Scholarship.findOne({
      $or: [{ scholarshipId: id.toUpperCase() }, ...(id.match(/^[0-9a-fA-F]{24}$/) ? [{ _id: id }] : [])],
    });

    if (!scholarship) {
      return res.status(404).json({ success: false, message: `Scholarship '${id}' not found.` });
    }

    const fields = ['name', 'provider', 'description', 'eligibility', 'category', 'status'];
    fields.forEach((f) => {
      if (req.body[f] !== undefined) scholarship[f] = req.body[f];
    });

    if (req.body.amount !== undefined) scholarship.amount = Number(req.body.amount);
    if (req.body.deadline) scholarship.deadline = new Date(req.body.deadline);
    if (req.body.requiredDocuments !== undefined) {
      scholarship.requiredDocuments = Array.isArray(req.body.requiredDocuments)
        ? req.body.requiredDocuments
        : req.body.requiredDocuments.split(',').map((d) => d.trim()).filter(Boolean);
    }

    await scholarship.save();

    res.status(200).json({
      success: true,
      message: 'Scholarship updated successfully.',
      data: scholarship,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/scholarships/:id/status
 * Access: OWNER only
 */
exports.updateScholarshipStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!['ACTIVE', 'CLOSED', 'ARCHIVED'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status must be 'ACTIVE', 'CLOSED', or 'ARCHIVED'.",
      });
    }

    const scholarship = await Scholarship.findOne({
      $or: [{ scholarshipId: id.toUpperCase() }, ...(id.match(/^[0-9a-fA-F]{24}$/) ? [{ _id: id }] : [])],
    });

    if (!scholarship) {
      return res.status(404).json({ success: false, message: `Scholarship '${id}' not found.` });
    }

    scholarship.status = status;
    await scholarship.save();

    res.status(200).json({
      success: true,
      message: `Scholarship status updated to '${status}'.`,
      data: scholarship,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/scholarships/applications
 * Student applies for scholarship
 * Access: STUDENT only
 */
exports.applyForScholarship = async (req, res, next) => {
  try {
    const { scholarshipId, documents, remarks } = req.body;

    if (!scholarshipId || !scholarshipId.trim()) {
      return res.status(400).json({ success: false, message: 'Valid scholarship ID is required.' });
    }

    // Find student profile
    const student = await Student.findOne({ userId: req.user.userId });
    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student record not found for authenticated user.',
      });
    }

    // Find scholarship
    const scholarship = await Scholarship.findOne({
      $or: [
        { scholarshipId: scholarshipId.trim().toUpperCase() },
        ...(scholarshipId.match(/^[0-9a-fA-F]{24}$/) ? [{ _id: scholarshipId }] : []),
      ],
    });

    if (!scholarship) {
      return res.status(404).json({ success: false, message: `Scholarship '${scholarshipId}' not found.` });
    }

    if (scholarship.status !== 'ACTIVE') {
      return res.status(400).json({
        success: false,
        message: `Applications for this scholarship are currently closed (Status: ${scholarship.status}).`,
      });
    }

    if (new Date() > new Date(scholarship.deadline)) {
      return res.status(400).json({
        success: false,
        message: `Application deadline of ${new Date(scholarship.deadline).toLocaleDateString()} has passed.`,
      });
    }

    // Check duplicate
    const existing = await ScholarshipApplication.findOne({
      scholarshipId: scholarship.scholarshipId,
      studentId: student.studentId,
    });

    if (existing) {
      return res.status(409).json({
        success: false,
        message: `You have already applied for this scholarship on ${new Date(existing.submittedAt).toLocaleDateString()} (Status: ${existing.status}).`,
      });
    }

    const applicationId = await ScholarshipApplication.generateApplicationId();

    const application = new ScholarshipApplication({
      applicationId,
      scholarshipId: scholarship.scholarshipId,
      studentId: student.studentId,
      userId: req.user.userId,
      documents: documents || [],
      remarks: (remarks || '').trim(),
      status: 'SUBMITTED',
      submittedAt: new Date(),
    });

    await application.save();

    res.status(201).json({
      success: true,
      message: `Successfully submitted application for ${scholarship.name}!`,
      data: application,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/scholarships/applications/me
 * Student view own scholarship applications
 * Access: STUDENT
 */
exports.getMyApplications = async (req, res, next) => {
  try {
    const applications = await ScholarshipApplication.find({ userId: req.user.userId })
      .sort({ submittedAt: -1 })
      .lean();

    const enriched = await Promise.all(
      applications.map(async (app) => {
        const scholarship = await Scholarship.findOne({ scholarshipId: app.scholarshipId }).lean();
        return {
          ...app,
          scholarship: scholarship || null,
        };
      })
    );

    res.status(200).json({
      success: true,
      data: enriched,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/scholarships/applications
 * Owner views all applications
 * Access: OWNER only
 */
exports.getAllApplications = async (req, res, next) => {
  try {
    const { scholarshipId, status, studentId } = req.query;
    const query = {};

    if (scholarshipId && scholarshipId !== 'ALL') query.scholarshipId = scholarshipId.trim().toUpperCase();
    if (status && status !== 'ALL') query.status = status;
    if (studentId) query.studentId = { $regex: studentId.trim(), $options: 'i' };

    const applications = await ScholarshipApplication.find(query).sort({ submittedAt: -1 }).lean();

    const enriched = await Promise.all(
      applications.map(async (app) => {
        const [scholarship, student, user] = await Promise.all([
          Scholarship.findOne({ scholarshipId: app.scholarshipId }).select('name provider amount').lean(),
          Student.findOne({ studentId: app.studentId }).select('name rollNumber branch program cgpa').lean(),
          User.findOne({ userId: app.userId }).select('email').lean(),
        ]);

        return {
          ...app,
          scholarshipName: scholarship ? scholarship.name : 'Unknown',
          scholarshipProvider: scholarship ? scholarship.provider : '',
          scholarshipAmount: scholarship ? scholarship.amount : 0,
          studentName: student ? student.name : 'Unknown',
          studentRoll: student ? student.rollNumber : '',
          studentBranch: student ? student.branch : '',
          studentCGPA: student ? student.cgpa : '',
          studentEmail: user ? user.email : '',
        };
      })
    );

    res.status(200).json({
      success: true,
      data: enriched,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/scholarships/applications/:id/review
 * Owner approves, rejects, or marks application under review
 * Access: OWNER only
 */
exports.reviewApplication = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status, remarks } = req.body;

    if (!['SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'REJECTED'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status must be 'SUBMITTED', 'UNDER_REVIEW', 'APPROVED', or 'REJECTED'.",
      });
    }

    const application = await ScholarshipApplication.findOne({
      $or: [
        { applicationId: id.toUpperCase() },
        ...(id.match(/^[0-9a-fA-F]{24}$/) ? [{ _id: id }] : []),
      ],
    });

    if (!application) {
      return res.status(404).json({ success: false, message: `Application '${id}' not found.` });
    }

    application.status = status;
    if (remarks !== undefined) application.remarks = remarks.trim();
    application.reviewedBy = req.user.userId;
    application.reviewedAt = new Date();

    await application.save();

    // Fetch scholarship info for notification
    const scholarship = await Scholarship.findOne({ scholarshipId: application.scholarshipId }).lean();
    const scholName = scholarship ? scholarship.name : 'Scholarship';

    // Notify student
    createSingleNotification({
      userId: application.userId,
      title: `Scholarship Application Update: ${scholName}`,
      message: `Your application for ${scholName} is now: ${status}. ${
        remarks ? `Remarks: ${remarks}` : ''
      }`,
      notificationType: 'SCHOLARSHIP',
      priority: status === 'APPROVED' ? 'URGENT' : 'NORMAL',
      actionUrl: 'scholarship.html',
    }).catch(() => {});

    res.status(200).json({
      success: true,
      message: `Application status updated to '${status}'.`,
      data: application,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/scholarships/stats
 * Statistics for scholarships
 */
exports.getStats = async (req, res, next) => {
  try {
    const [totalScholarships, activeScholarships, totalApplications, approvedCount] =
      await Promise.all([
        Scholarship.countDocuments(),
        Scholarship.countDocuments({ status: 'ACTIVE' }),
        ScholarshipApplication.countDocuments(),
        ScholarshipApplication.countDocuments({ status: 'APPROVED' }),
      ]);

    // Aggregate total approved amount
    const approvedApps = await ScholarshipApplication.find({ status: 'APPROVED' }).select('scholarshipId').lean();
    let totalApprovedFunds = 0;
    if (approvedApps.length > 0) {
      const scholIds = approvedApps.map((a) => a.scholarshipId);
      const matchedSchols = await Scholarship.find({ scholarshipId: { $in: scholIds } }).select('amount scholarshipId').lean();
      const amountMap = {};
      matchedSchols.forEach((s) => {
        amountMap[s.scholarshipId] = s.amount || 0;
      });
      approvedApps.forEach((a) => {
        totalApprovedFunds += amountMap[a.scholarshipId] || 0;
      });
    }

    res.status(200).json({
      success: true,
      data: {
        totalScholarships,
        activeScholarships,
        totalApplications,
        approvedCount,
        totalApprovedFunds,
      },
    });
  } catch (error) {
    next(error);
  }
};
