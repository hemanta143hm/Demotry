/**
 * Konark Institute of Science and Technology (KIST)
 * Assignment Submission Controller - Phase 12 Step 2
 */

const mongoose = require('mongoose');
const Assignment = require('../models/Assignment');
const AssignmentSubmission = require('../models/AssignmentSubmission');
const Faculty = require('../models/Faculty');
const Student = require('../models/Student');
const TeachingAssignment = require('../models/TeachingAssignment');
const Subject = require('../models/Subject');

const {
  validateSubmissionInput,
  validateEvaluationInput,
} = require('../validators/assignmentValidator');
const {
  saveAssignmentSubmissionFile,
  getSubmissionStorageFilePath,
  isFirebaseConfigured,
  getStorageBucket,
} = require('../services/storageService');

/**
 * Helper to resolve logged-in faculty
 */
async function resolveFaculty(user) {
  if (!user) return null;
  return await Faculty.findOne({
    $or: [
      { userId: user.userId },
      { facultyId: user.userId },
      { email: (user.email || '').toLowerCase() },
    ],
  });
}

/**
 * Helper to resolve logged-in student
 */
async function resolveStudent(user) {
  if (!user) return null;
  return await Student.findOne({
    $or: [
      { userId: user.userId },
      { studentId: user.userId },
      { email: (user.email || '').toLowerCase() },
    ],
  });
}

/**
 * Helper to verify student applicability to assignment
 */
function verifyStudentApplicability(student, assignment) {
  const studentSection = (student.section || 'A').trim().toUpperCase();
  const assignmentSection = (assignment.section || 'A').trim().toUpperCase();

  if (studentSection !== assignmentSection) {
    return { isApplicable: false, message: 'This assignment belongs to a different section.' };
  }

  if (student.branchId && assignment.branchId) {
    const sBranch = student.branchId._id ? student.branchId._id.toString() : student.branchId.toString();
    const aBranch = assignment.branchId._id ? assignment.branchId._id.toString() : assignment.branchId.toString();
    if (sBranch !== aBranch) {
      return { isApplicable: false, message: 'This assignment belongs to a different branch.' };
    }
  }

  if (student.semesterId && assignment.semesterId) {
    const sSem = student.semesterId._id ? student.semesterId._id.toString() : student.semesterId.toString();
    const aSem = assignment.semesterId._id ? assignment.semesterId._id.toString() : assignment.semesterId.toString();
    if (sSem !== aSem) {
      return { isApplicable: false, message: 'This assignment belongs to a different semester.' };
    }
  }

  if (student.programId && assignment.programId) {
    const sProg = student.programId._id ? student.programId._id.toString() : student.programId.toString();
    const aProg = assignment.programId._id ? assignment.programId._id.toString() : assignment.programId.toString();
    if (sProg !== aProg) {
      return { isApplicable: false, message: 'This assignment belongs to a different program.' };
    }
  }

  return { isApplicable: true };
}

/**
 * POST /api/assignment-submissions
 * Submit work for an assignment by a student
 */
async function submitAssignment(req, res, next) {
  try {
    if (req.user.role !== 'STUDENT') {
      return res.status(403).json({
        success: false,
        message: 'Only students can submit assignments.',
      });
    }

    const student = await resolveStudent(req.user);
    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student profile not found.',
      });
    }

    // Syntactic validation
    const validation = validateSubmissionInput(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        message: validation.errors[0],
        errors: validation.errors,
      });
    }

    // Fetch assignment
    const assignment = await Assignment.findById(req.body.assignmentId)
      .populate('subjectId', 'subjectName subjectCode')
      .populate('facultyId', 'facultyId name email')
      .populate('branchId', 'name code')
      .populate('semesterId', 'semesterNumber');

    if (!assignment) {
      return res.status(404).json({
        success: false,
        message: 'Assignment not found.',
      });
    }

    // Must be published or open for submission
    if (assignment.status !== 'PUBLISHED' && assignment.status !== 'CLOSED') {
      return res.status(400).json({
        success: false,
        message: 'Assignment is not open for submission. Submissions can only be made to published assignments.',
      });
    }

    if (!assignment.submissionAllowed) {
      return res.status(400).json({
        success: false,
        message: 'Submissions are currently disabled for this assignment.',
      });
    }

    // Verify student academic applicability
    const applicability = verifyStudentApplicability(student, assignment);
    if (!applicability.isApplicable) {
      return res.status(403).json({
        success: false,
        message: applicability.message,
      });
    }

    // Due date logic
    const now = new Date();
    const dueDate = new Date(assignment.dueDate);
    let isLate = false;
    let initialStatus = 'SUBMITTED';

    if (now > dueDate) {
      if (!assignment.lateSubmissionAllowed) {
        return res.status(400).json({
          success: false,
          message: 'The due date for this assignment has passed and late submissions are not allowed.',
        });
      }
      isLate = true;
      initialStatus = 'LATE';
    }

    // Determine attempt number
    const previousSubmissionsCount = await AssignmentSubmission.countDocuments({
      assignmentId: assignment._id,
      studentId: student._id,
    });
    const currentAttempt = previousSubmissionsCount + 1;

    // Check file upload if provided
    let fileResult = null;
    if (req.body.fileName) {
      const allowedExts = assignment.allowedFileTypes && assignment.allowedFileTypes.length > 0
        ? assignment.allowedFileTypes
        : [];
      const maxBytes = assignment.maxFileSize
        ? assignment.maxFileSize * 1024 * 1024
        : 25 * 1024 * 1024;

      fileResult = await saveAssignmentSubmissionFile({
        fileName: req.body.fileName,
        fileSize: req.body.fileSize,
        mimeType: req.body.mimeType,
        fileData: req.body.fileData,
        allowedExtensions: allowedExts,
        maxSizeBytes: maxBytes,
      });

      if (!fileResult.success) {
        return res.status(400).json({
          success: false,
          message: fileResult.errors[0],
          errors: fileResult.errors,
        });
      }
    }

    const submission = new AssignmentSubmission({
      assignmentId: assignment._id,
      studentId: student._id,
      userId: req.user.id || student.userId,
      subjectId: assignment.subjectId._id || assignment.subjectId,
      facultyId: assignment.facultyId._id || assignment.facultyId,
      attempt: currentAttempt,
      fileName: fileResult ? fileResult.fileName : '',
      fileUrl: fileResult ? fileResult.fileUrl : '',
      storageReference: fileResult ? fileResult.storageReference : '',
      storageProvider: fileResult ? (fileResult.storageProvider || 'local') : 'local',
      storagePath: fileResult ? (fileResult.storagePath || (fileResult.storageReference ? `assignment-submissions/${fileResult.storageReference}` : '')) : '',
      fileSize: fileResult ? fileResult.fileSize : 0,
      mimeType: fileResult ? fileResult.mimeType : '',
      externalLink: req.body.externalLink ? req.body.externalLink.trim() : '',
      textResponse: req.body.textResponse ? req.body.textResponse.trim() : '',
      submittedAt: now,
      status: initialStatus,
      lateSubmission: isLate,
    });

    await submission.save();

    return res.status(201).json({
      success: true,
      message: isLate
        ? 'Assignment submitted successfully as late submission.'
        : 'Assignment submitted successfully.',
      data: submission,
    });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'Duplicate submission attempt detected for this assignment.',
      });
    }
    next(err);
  }
}

/**
 * GET /api/assignment-submissions/my
 * Get all submissions for logged-in student
 */
async function getMySubmissions(req, res, next) {
  try {
    if (req.user.role !== 'STUDENT') {
      return res.status(403).json({
        success: false,
        message: 'Only students can access their personal submissions.',
      });
    }

    const student = await resolveStudent(req.user);
    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student profile not found.',
      });
    }

    const filter = { studentId: student._id };
    if (req.query.assignmentId) {
      filter.assignmentId = req.query.assignmentId;
    }

    const submissions = await AssignmentSubmission.find(filter)
      .populate('assignmentId', 'title assignmentType dueDate maximumMarks section status')
      .populate('subjectId', 'subjectName subjectCode')
      .populate('facultyId', 'facultyId name email')
      .sort({ submittedAt: -1 })
      .lean();

    // Sanitize any credentials
    submissions.forEach(sub => {
      if (sub.facultyId) {
        delete sub.facultyId.password;
        delete sub.facultyId.passwordHash;
      }
    });

    return res.status(200).json({
      success: true,
      count: submissions.length,
      data: submissions,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/assignment-submissions/:id
 * Retrieve submission by ID
 */
async function getSubmissionById(req, res, next) {
  try {
    const { id } = req.params;
    const submission = await AssignmentSubmission.findById(id)
      .populate('assignmentId', 'title description instructions dueDate maximumMarks allowedFileTypes maxFileSize section status')
      .populate('studentId', 'studentId rollNumber name email section')
      .populate('subjectId', 'subjectName subjectCode')
      .populate('facultyId', 'facultyId name email')
      .populate('evaluatedBy', 'facultyId name');

    if (!submission) {
      return res.status(404).json({
        success: false,
        message: 'Assignment submission not found.',
      });
    }

    const isStudent = req.user.role === 'STUDENT';
    const isTeacher = req.user.role === 'TEACHER';
    const isOwner = req.user.role === 'OWNER';

    if (isStudent) {
      const student = await resolveStudent(req.user);
      if (!student || submission.studentId._id.toString() !== student._id.toString()) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. You can only view your own submission.',
        });
      }
    } else if (isTeacher) {
      const faculty = await resolveFaculty(req.user);
      if (!faculty || submission.facultyId._id.toString() !== faculty._id.toString()) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. You can only view submissions for assignments you own.',
        });
      }
    } else if (!isOwner) {
      return res.status(403).json({
        success: false,
        message: 'Access denied.',
      });
    }

    // Sanitize any credentials
    const data = submission.toObject();
    if (data.studentId) {
      delete data.studentId.password;
      delete data.studentId.passwordHash;
    }
    if (data.facultyId) {
      delete data.facultyId.password;
      delete data.facultyId.passwordHash;
    }

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * PUT /api/assignment-submissions/:id
 * Update/edit draft or un-evaluated submission by student
 */
async function updateSubmission(req, res, next) {
  try {
    if (req.user.role !== 'STUDENT') {
      return res.status(403).json({
        success: false,
        message: 'Only students can update submissions.',
      });
    }

    const student = await resolveStudent(req.user);
    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student profile not found.',
      });
    }

    const submission = await AssignmentSubmission.findById(req.params.id);
    if (!submission) {
      return res.status(404).json({
        success: false,
        message: 'Submission not found.',
      });
    }

    if (submission.studentId.toString() !== student._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only modify your own submission.',
      });
    }

    if (submission.status === 'EVALUATED') {
      return res.status(400).json({
        success: false,
        message: 'Cannot modify a submission that has already been evaluated.',
      });
    }

    const assignment = await Assignment.findById(submission.assignmentId);
    if (!assignment) {
      return res.status(404).json({
        success: false,
        message: 'Associated assignment not found.',
      });
    }

    // Check if new file is uploaded
    if (req.body.fileName) {
      const allowedExts = assignment.allowedFileTypes && assignment.allowedFileTypes.length > 0
        ? assignment.allowedFileTypes
        : [];
      const maxBytes = assignment.maxFileSize
        ? assignment.maxFileSize * 1024 * 1024
        : 25 * 1024 * 1024;

      const fileResult = await saveAssignmentSubmissionFile({
        fileName: req.body.fileName,
        fileSize: req.body.fileSize,
        mimeType: req.body.mimeType,
        fileData: req.body.fileData,
        allowedExtensions: allowedExts,
        maxSizeBytes: maxBytes,
      });

      if (!fileResult.success) {
        return res.status(400).json({
          success: false,
          message: fileResult.errors[0],
          errors: fileResult.errors,
        });
      }

      submission.fileName = fileResult.fileName;
      submission.fileUrl = fileResult.fileUrl;
      submission.storageReference = fileResult.storageReference;
      submission.storageProvider = fileResult.storageProvider || 'local';
      submission.storagePath = fileResult.storagePath || (fileResult.storageReference ? `assignment-submissions/${fileResult.storageReference}` : '');
      submission.fileSize = fileResult.fileSize;
      submission.mimeType = fileResult.mimeType;
    }

    if (req.body.textResponse !== undefined) {
      submission.textResponse = req.body.textResponse.trim();
    }
    if (req.body.externalLink !== undefined) {
      const link = req.body.externalLink.trim();
      if (link && !/^https?:\/\/.+/i.test(link)) {
        return res.status(400).json({
          success: false,
          message: 'External link must start with http:// or https://',
        });
      }
      submission.externalLink = link;
    }

    submission.updatedAt = new Date();
    await submission.save();

    return res.status(200).json({
      success: true,
      message: 'Submission updated successfully.',
      data: submission,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/assignment-submissions/:id/resubmit
 * Create a new attempt for an assignment submission
 */
async function resubmitAssignment(req, res, next) {
  try {
    if (req.user.role !== 'STUDENT') {
      return res.status(403).json({
        success: false,
        message: 'Only students can resubmit assignments.',
      });
    }

    const student = await resolveStudent(req.user);
    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student profile not found.',
      });
    }

    const originalSubmission = await AssignmentSubmission.findById(req.params.id);
    if (!originalSubmission) {
      return res.status(404).json({
        success: false,
        message: 'Previous submission not found.',
      });
    }

    if (originalSubmission.studentId.toString() !== student._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only resubmit your own assignment.',
      });
    }

    const assignment = await Assignment.findById(originalSubmission.assignmentId);
    if (!assignment) {
      return res.status(404).json({
        success: false,
        message: 'Assignment not found.',
      });
    }

    // Due date logic
    const now = new Date();
    const dueDate = new Date(assignment.dueDate);
    let isLate = false;
    let initialStatus = 'RESUBMITTED';

    if (now > dueDate) {
      if (!assignment.lateSubmissionAllowed) {
        return res.status(400).json({
          success: false,
          message: 'The due date has passed and late resubmissions are not permitted.',
        });
      }
      isLate = true;
    }

    // Calculate new attempt number
    const previousAttemptsCount = await AssignmentSubmission.countDocuments({
      assignmentId: assignment._id,
      studentId: student._id,
    });
    const nextAttempt = previousAttemptsCount + 1;

    // File validation and saving
    let fileResult = null;
    if (req.body.fileName) {
      const allowedExts = assignment.allowedFileTypes && assignment.allowedFileTypes.length > 0
        ? assignment.allowedFileTypes
        : [];
      const maxBytes = assignment.maxFileSize
        ? assignment.maxFileSize * 1024 * 1024
        : 25 * 1024 * 1024;

      fileResult = await saveAssignmentSubmissionFile({
        fileName: req.body.fileName,
        fileSize: req.body.fileSize,
        mimeType: req.body.mimeType,
        fileData: req.body.fileData,
        allowedExtensions: allowedExts,
        maxSizeBytes: maxBytes,
      });

      if (!fileResult.success) {
        return res.status(400).json({
          success: false,
          message: fileResult.errors[0],
          errors: fileResult.errors,
        });
      }
    }

    const newSubmission = new AssignmentSubmission({
      assignmentId: assignment._id,
      studentId: student._id,
      userId: req.user.id || student.userId,
      subjectId: originalSubmission.subjectId,
      facultyId: originalSubmission.facultyId,
      attempt: nextAttempt,
      fileName: fileResult ? fileResult.fileName : originalSubmission.fileName,
      fileUrl: fileResult ? fileResult.fileUrl : originalSubmission.fileUrl,
      storageReference: fileResult ? fileResult.storageReference : originalSubmission.storageReference,
      storageProvider: fileResult ? (fileResult.storageProvider || 'local') : (originalSubmission.storageProvider || 'local'),
      storagePath: fileResult ? (fileResult.storagePath || `assignment-submissions/${fileResult.storageReference}`) : (originalSubmission.storagePath || ''),
      fileSize: fileResult ? fileResult.fileSize : originalSubmission.fileSize,
      mimeType: fileResult ? fileResult.mimeType : originalSubmission.mimeType,
      externalLink: req.body.externalLink !== undefined ? req.body.externalLink.trim() : originalSubmission.externalLink,
      textResponse: req.body.textResponse !== undefined ? req.body.textResponse.trim() : originalSubmission.textResponse,
      submittedAt: now,
      status: initialStatus,
      lateSubmission: isLate,
    });

    await newSubmission.save();

    return res.status(201).json({
      success: true,
      message: `Resubmitted assignment successfully (Attempt ${nextAttempt}).`,
      data: newSubmission,
    });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'Duplicate submission attempt detected for this assignment.',
      });
    }
    next(err);
  }
}

/**
 * GET /api/assignments/:id/submissions
 * Faculty or Owner view submissions for an assignment
 */
async function getAssignmentSubmissions(req, res, next) {
  try {
    const { id } = req.params;
    const assignment = await Assignment.findById(id);

    if (!assignment) {
      return res.status(404).json({
        success: false,
        message: 'Assignment not found.',
      });
    }

    const isTeacher = req.user.role === 'TEACHER';
    const isOwner = req.user.role === 'OWNER';

    let facultyDoc = null;
    if (isTeacher) {
      facultyDoc = await resolveFaculty(req.user);
      if (!facultyDoc || assignment.facultyId.toString() !== facultyDoc._id.toString()) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. You can only view submissions for assignments you created.',
        });
      }
    } else if (!isOwner) {
      return res.status(403).json({
        success: false,
        message: 'Access denied.',
      });
    }

    const filter = { assignmentId: assignment._id };
    if (req.query.status) {
      filter.status = req.query.status;
    }

    const submissions = await AssignmentSubmission.find(filter)
      .populate('studentId', 'studentId rollNumber name email section')
      .populate('subjectId', 'subjectName subjectCode')
      .populate('evaluatedBy', 'facultyId name')
      .sort({ submittedAt: -1 })
      .lean();

    // Sanitize credentials
    submissions.forEach(sub => {
      if (sub.studentId) {
        delete sub.studentId.password;
        delete sub.studentId.passwordHash;
      }
    });

    return res.status(200).json({
      success: true,
      count: submissions.length,
      assignment: {
        _id: assignment._id,
        assignmentId: assignment.assignmentId,
        title: assignment.title,
        maximumMarks: assignment.maximumMarks,
        dueDate: assignment.dueDate,
        status: assignment.status,
      },
      data: submissions,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * PUT /api/assignment-submissions/:id/evaluate
 * Faculty or Owner evaluate and score an assignment submission
 */
async function evaluateSubmission(req, res, next) {
  try {
    const { id } = req.params;
    const submission = await AssignmentSubmission.findById(id)
      .populate('assignmentId');

    if (!submission) {
      return res.status(404).json({
        success: false,
        message: 'Submission not found.',
      });
    }

    const assignment = submission.assignmentId;
    if (!assignment) {
      return res.status(404).json({
        success: false,
        message: 'Associated assignment not found.',
      });
    }

    const isTeacher = req.user.role === 'TEACHER';
    const isOwner = req.user.role === 'OWNER';

    let facultyDoc = null;
    if (isTeacher) {
      facultyDoc = await resolveFaculty(req.user);
      if (!facultyDoc || assignment.facultyId.toString() !== facultyDoc._id.toString()) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. You can only evaluate submissions for your own assignments.',
        });
      }
    } else if (!isOwner) {
      return res.status(403).json({
        success: false,
        message: 'Access denied.',
      });
    }

    // Syntactic validation of marks and feedback
    const validation = validateEvaluationInput(req.body, assignment.maximumMarks || 100);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        message: validation.errors[0],
        errors: validation.errors,
      });
    }

    const marks = Number(req.body.marks);
    const feedback = req.body.feedback !== undefined ? req.body.feedback.trim() : '';

    submission.marks = marks;
    submission.feedback = feedback;
    submission.status = 'EVALUATED';
    submission.evaluatedBy = facultyDoc ? facultyDoc._id : null;
    submission.evaluatedAt = new Date();

    await submission.save();

    return res.status(200).json({
      success: true,
      message: 'Submission evaluated successfully.',
      data: submission,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/assignment-submissions/owner/all
 * Owner view institutional assignment submissions
 */
async function getInstitutionalSubmissions(req, res, next) {
  try {
    if (req.user.role !== 'OWNER') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Owner privilege required.',
      });
    }

    const filter = {};
    if (req.query.status) {
      filter.status = req.query.status;
    }
    if (req.query.subjectId) {
      filter.subjectId = req.query.subjectId;
    }
    if (req.query.facultyId) {
      filter.facultyId = req.query.facultyId;
    }

    const submissions = await AssignmentSubmission.find(filter)
      .populate('assignmentId', 'title assignmentId dueDate maximumMarks section status')
      .populate('studentId', 'studentId rollNumber name email section')
      .populate('subjectId', 'subjectName subjectCode')
      .populate('facultyId', 'facultyId name email')
      .populate('evaluatedBy', 'facultyId name')
      .sort({ submittedAt: -1 })
      .lean();

    // Sanitize credentials
    submissions.forEach(sub => {
      if (sub.studentId) {
        delete sub.studentId.password;
        delete sub.studentId.passwordHash;
      }
      if (sub.facultyId) {
        delete sub.facultyId.password;
        delete sub.facultyId.passwordHash;
      }
    });

    return res.status(200).json({
      success: true,
      count: submissions.length,
      data: submissions,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/assignment-submissions/download/:reference
 * Download or stream an assignment submission file
 */
async function downloadSubmissionFile(req, res, next) {
  try {
    const { reference } = req.params;

    // 1. If Firebase Storage is configured, check cloud storage
    if (isFirebaseConfigured()) {
      const bucket = getStorageBucket();
      if (bucket) {
        const cloudPath = `assignment-submissions/${path.basename(reference)}`;
        const file = bucket.file(cloudPath);
        const [exists] = await file.exists();
        if (exists) {
          return file.createReadStream().pipe(res);
        }
      }
    }

    // 2. Fall back to local disk storage
    const filePath = getSubmissionStorageFilePath(reference);

    if (!filePath) {
      return res.status(404).json({
        success: false,
        message: 'Submission file not found or has expired.',
      });
    }

    return res.sendFile(filePath);
  } catch (err) {
    next(err);
  }
}

module.exports = {
  submitAssignment,
  getMySubmissions,
  getSubmissionById,
  updateSubmission,
  resubmitAssignment,
  getAssignmentSubmissions,
  evaluateSubmission,
  getInstitutionalSubmissions,
  downloadSubmissionFile,
};
