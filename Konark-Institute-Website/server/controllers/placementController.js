const PlacementDrive = require('../models/PlacementDrive');
const PlacementApplication = require('../models/PlacementApplication');
const Student = require('../models/Student');
const User = require('../models/User');
const { createSingleNotification } = require('../services/notificationService');

/**
 * GET /api/placements/drives
 * List drives with optional status & query filters
 */
exports.getDrives = async (req, res, next) => {
  try {
    const { status, search } = req.query;
    const query = {};

    if (status && status !== 'ALL') {
      query.status = status;
    }

    if (search && search.trim()) {
      const s = search.trim();
      query.$or = [
        { company: { $regex: s, $options: 'i' } },
        { jobTitle: { $regex: s, $options: 'i' } },
        { driveId: { $regex: s, $options: 'i' } },
        { location: { $regex: s, $options: 'i' } },
      ];
    }

    const drives = await PlacementDrive.find(query).sort({ driveDate: -1, createdAt: -1 }).lean();

    // If student is viewing, flag drives they already applied to
    if (req.user && req.user.role === 'STUDENT') {
      const myApps = await PlacementApplication.find({ userId: req.user.userId }).select('driveId status').lean();
      const myAppMap = {};
      myApps.forEach((a) => {
        myAppMap[a.driveId] = a.status;
      });

      const enriched = drives.map((d) => ({
        ...d,
        hasApplied: !!myAppMap[d.driveId],
        applicationStatus: myAppMap[d.driveId] || null,
      }));

      return res.status(200).json({
        success: true,
        data: enriched,
      });
    }

    res.status(200).json({
      success: true,
      data: drives,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/placements/drives/:id
 * Retrieve single drive
 */
exports.getDriveById = async (req, res, next) => {
  try {
    const { id } = req.params;
    let drive = null;

    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      drive = await PlacementDrive.findById(id).lean();
    }
    if (!drive) {
      drive = await PlacementDrive.findOne({ driveId: id.toUpperCase() }).lean();
    }

    if (!drive) {
      return res.status(404).json({
        success: false,
        message: `Placement Drive '${id}' not found.`,
      });
    }

    // Include application count for owner
    let applicantCount = 0;
    if (req.user.role === 'OWNER') {
      applicantCount = await PlacementApplication.countDocuments({ driveId: drive.driveId });
    }

    res.status(200).json({
      success: true,
      data: {
        ...drive,
        applicantCount,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/placements/drives
 * Create new placement drive
 * Access: OWNER only
 */
exports.createDrive = async (req, res, next) => {
  try {
    const {
      company,
      jobTitle,
      description,
      eligibility,
      branch,
      program,
      minimumCGPA,
      backlogRule,
      salaryPackage,
      location,
      applicationDeadline,
      driveDate,
      status,
    } = req.body;

    if (!company || !company.trim()) {
      return res.status(400).json({ success: false, message: 'Company name is required.' });
    }
    if (!jobTitle || !jobTitle.trim()) {
      return res.status(400).json({ success: false, message: 'Job title is required.' });
    }
    if (!applicationDeadline) {
      return res.status(400).json({ success: false, message: 'Application deadline is required.' });
    }
    if (!driveDate) {
      return res.status(400).json({ success: false, message: 'Drive date is required.' });
    }

    const driveId = await PlacementDrive.generateDriveId();

    const drive = new PlacementDrive({
      driveId,
      company: company.trim(),
      jobTitle: jobTitle.trim(),
      description: (description || '').trim(),
      eligibility: (eligibility || '').trim(),
      branch: (branch || 'ALL').trim(),
      program: (program || 'ALL').trim(),
      minimumCGPA: parseFloat(minimumCGPA) || 0,
      backlogRule: backlogRule || 'ANY',
      salaryPackage: (salaryPackage || 'Not Disclosed').trim(),
      location: (location || 'Bhubaneswar, Odisha').trim(),
      applicationDeadline: new Date(applicationDeadline),
      driveDate: new Date(driveDate),
      status: status || 'ACTIVE',
      createdBy: req.user.userId,
    });

    await drive.save();

    // Notify active students asynchronously
    (async () => {
      try {
        const students = await Student.find({ status: { $ne: 'SUSPENDED' } }).select('userId').lean();
        for (const s of students) {
          createSingleNotification({
            userId: s.userId,
            title: `New Placement Drive: ${drive.company}`,
            message: `${drive.company} is hiring for ${drive.jobTitle} (Package: ${drive.salaryPackage}). Deadline: ${new Date(drive.applicationDeadline).toLocaleDateString()}.`,
            notificationType: 'PLACEMENT',
            priority: 'NORMAL',
            actionUrl: 'placement.html',
          }).catch(() => {});
        }
      } catch (_) {}
    })();

    res.status(201).json({
      success: true,
      message: `Placement drive for '${drive.company}' announced successfully.`,
      data: drive,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PUT /api/placements/drives/:id
 * Update drive
 * Access: OWNER only
 */
exports.updateDrive = async (req, res, next) => {
  try {
    const { id } = req.params;
    const drive = await PlacementDrive.findOne({
      $or: [{ driveId: id.toUpperCase() }, ...(id.match(/^[0-9a-fA-F]{24}$/) ? [{ _id: id }] : [])],
    });

    if (!drive) {
      return res.status(404).json({ success: false, message: `Drive '${id}' not found.` });
    }

    const fields = [
      'company',
      'jobTitle',
      'description',
      'eligibility',
      'branch',
      'program',
      'salaryPackage',
      'location',
      'status',
      'backlogRule',
    ];

    fields.forEach((f) => {
      if (req.body[f] !== undefined) drive[f] = req.body[f];
    });

    if (req.body.minimumCGPA !== undefined) drive.minimumCGPA = parseFloat(req.body.minimumCGPA) || 0;
    if (req.body.applicationDeadline) drive.applicationDeadline = new Date(req.body.applicationDeadline);
    if (req.body.driveDate) drive.driveDate = new Date(req.body.driveDate);

    await drive.save();

    res.status(200).json({
      success: true,
      message: 'Drive updated successfully.',
      data: drive,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/placements/drives/:id/status
 * Access: OWNER only
 */
exports.updateDriveStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!['UPCOMING', 'ACTIVE', 'COMPLETED', 'CANCELLED'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status must be 'UPCOMING', 'ACTIVE', 'COMPLETED', or 'CANCELLED'.",
      });
    }

    const drive = await PlacementDrive.findOne({
      $or: [{ driveId: id.toUpperCase() }, ...(id.match(/^[0-9a-fA-F]{24}$/) ? [{ _id: id }] : [])],
    });

    if (!drive) {
      return res.status(404).json({ success: false, message: `Drive '${id}' not found.` });
    }

    drive.status = status;
    await drive.save();

    res.status(200).json({
      success: true,
      message: `Drive status updated to '${status}'.`,
      data: drive,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/placements/applications
 * Student applies for placement drive
 * Access: STUDENT only
 */
exports.applyForDrive = async (req, res, next) => {
  try {
    const { driveId, resumeUrl, remarks } = req.body;

    if (!driveId || !driveId.trim()) {
      return res.status(400).json({ success: false, message: 'Valid drive ID is required.' });
    }

    // Find student profile
    const student = await Student.findOne({ userId: req.user.userId });
    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student record not found for authenticated user.',
      });
    }

    // Find drive
    const drive = await PlacementDrive.findOne({
      $or: [
        { driveId: driveId.trim().toUpperCase() },
        ...(driveId.match(/^[0-9a-fA-F]{24}$/) ? [{ _id: driveId }] : []),
      ],
    });

    if (!drive) {
      return res.status(404).json({ success: false, message: `Drive '${driveId}' not found.` });
    }

    if (drive.status !== 'ACTIVE') {
      return res.status(400).json({
        success: false,
        message: `Applications for this drive are not active (Status: ${drive.status}).`,
      });
    }

    if (new Date() > new Date(drive.applicationDeadline)) {
      return res.status(400).json({
        success: false,
        message: `Application deadline of ${new Date(drive.applicationDeadline).toLocaleDateString()} has passed.`,
      });
    }

    // Check duplicate
    const existing = await PlacementApplication.findOne({
      driveId: drive.driveId,
      studentId: student.studentId,
    });

    if (existing) {
      return res.status(409).json({
        success: false,
        message: `You have already applied for this drive on ${new Date(existing.appliedAt).toLocaleDateString()} (Status: ${existing.status}).`,
      });
    }

    // Optional CGPA check if minimumCGPA is specified
    if (drive.minimumCGPA > 0 && student.cgpa && student.cgpa < drive.minimumCGPA) {
      return res.status(400).json({
        success: false,
        message: `Your CGPA (${student.cgpa}) does not meet the minimum requirement (${drive.minimumCGPA}) for this drive.`,
      });
    }

    const applicationId = await PlacementApplication.generateApplicationId();

    const application = new PlacementApplication({
      applicationId,
      driveId: drive.driveId,
      studentId: student.studentId,
      userId: req.user.userId,
      resumeUrl: (resumeUrl || '').trim(),
      remarks: (remarks || '').trim(),
      status: 'APPLIED',
      appliedAt: new Date(),
    });

    await application.save();

    res.status(201).json({
      success: true,
      message: `Successfully applied to ${drive.company} for ${drive.jobTitle}!`,
      data: application,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/placements/applications/me
 * Student view own applications
 * Access: STUDENT
 */
exports.getMyApplications = async (req, res, next) => {
  try {
    const applications = await PlacementApplication.find({ userId: req.user.userId })
      .sort({ appliedAt: -1 })
      .lean();

    const enriched = await Promise.all(
      applications.map(async (app) => {
        const drive = await PlacementDrive.findOne({ driveId: app.driveId }).lean();
        return {
          ...app,
          drive: drive || null,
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
 * GET /api/placements/applications
 * Owner views applications
 * Access: OWNER only
 */
exports.getAllApplications = async (req, res, next) => {
  try {
    const { driveId, status, studentId } = req.query;
    const query = {};

    if (driveId && driveId !== 'ALL') query.driveId = driveId.trim().toUpperCase();
    if (status && status !== 'ALL') query.status = status;
    if (studentId) query.studentId = { $regex: studentId.trim(), $options: 'i' };

    const applications = await PlacementApplication.find(query).sort({ appliedAt: -1 }).lean();

    const enriched = await Promise.all(
      applications.map(async (app) => {
        const [drive, student, user] = await Promise.all([
          PlacementDrive.findOne({ driveId: app.driveId }).select('company jobTitle driveDate').lean(),
          Student.findOne({ studentId: app.studentId }).select('name rollNumber branch program cgpa').lean(),
          User.findOne({ userId: app.userId }).select('email').lean(),
        ]);

        return {
          ...app,
          company: drive ? drive.company : 'Unknown',
          jobTitle: drive ? drive.jobTitle : 'Unknown',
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
 * PATCH /api/placements/applications/:id/status
 * Owner updates student application status
 * Access: OWNER only
 */
exports.updateApplicationStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status, remarks } = req.body;

    if (!['APPLIED', 'SHORTLISTED', 'SELECTED', 'REJECTED'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status must be 'APPLIED', 'SHORTLISTED', 'SELECTED', or 'REJECTED'.",
      });
    }

    const application = await PlacementApplication.findOne({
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
    await application.save();

    // Fetch drive details for notification
    const drive = await PlacementDrive.findOne({ driveId: application.driveId }).lean();
    const company = drive ? drive.company : 'Placement Drive';

    // Notify student
    createSingleNotification({
      userId: application.userId,
      title: `Placement Application Update: ${company}`,
      message: `Your application status for ${company} has been updated to: ${status}. ${
        remarks ? `Remarks: ${remarks}` : ''
      }`,
      notificationType: 'PLACEMENT',
      priority: status === 'SELECTED' ? 'URGENT' : 'HIGH',
      actionUrl: 'placement.html',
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
 * GET /api/placements/stats
 * Placement statistics
 */
exports.getStats = async (req, res, next) => {
  try {
    const [totalDrives, activeDrives, totalApplications, selectedCount, shortlistedCount] =
      await Promise.all([
        PlacementDrive.countDocuments(),
        PlacementDrive.countDocuments({ status: 'ACTIVE' }),
        PlacementApplication.countDocuments(),
        PlacementApplication.countDocuments({ status: 'SELECTED' }),
        PlacementApplication.countDocuments({ status: 'SHORTLISTED' }),
      ]);

    res.status(200).json({
      success: true,
      data: {
        totalDrives,
        activeDrives,
        totalApplications,
        selectedCount,
        shortlistedCount,
      },
    });
  } catch (error) {
    next(error);
  }
};
