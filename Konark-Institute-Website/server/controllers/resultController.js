const mongoose = require('mongoose');
const SemesterResult = require('../models/SemesterResult');
const CumulativeResult = require('../models/CumulativeResult');
const Student = require('../models/Student');
const Faculty = require('../models/Faculty');
const TeachingAssignment = require('../models/TeachingAssignment');
const Marks = require('../models/Marks');
const { generateSemesterResult, recalculateCumulativeResult } = require('../services/resultService');
const { validateGenerateResultInput } = require('../validators/resultValidator');
const { PUBLICATION_STATUSES, MARK_STATUSES } = require('../config/gradeConfig');

/**
 * Konark Institute of Science and Technology (KIST)
 * Result Controller - Phase 11
 */

/**
 * POST /api/results/generate
 * Owner/Admin generates semester results
 */
const generateResults = async (req, res) => {
  try {
    const { studentId, semesterId, academicYearId, examinationId } = req.body;

    const validation = validateGenerateResultInput(req.body);
    if (!validation.isValid) {
      return res.status(400).json({ success: false, message: validation.errors[0], errors: validation.errors });
    }

    if (studentId) {
      // Generate for single student
      const result = await generateSemesterResult({
        studentId,
        semesterId,
        academicYearId,
        examinationId,
        verifiedBy: req.user.id,
      });

      return res.status(200).json({
        success: true,
        message: 'Semester result generated successfully.',
        data: result,
      });
    }

    // Bulk generate for all students in semester with published marks
    const studentIds = await Marks.distinct('studentId', {
      semesterId,
      status: MARK_STATUSES.PUBLISHED,
      ...(academicYearId && { academicYearId }),
      ...(examinationId && { examinationId }),
    });

    if (studentIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No students with published marks found for the selected semester.',
      });
    }

    const generatedResults = [];
    const errors = [];

    for (const sId of studentIds) {
      try {
        const resDoc = await generateSemesterResult({
          studentId: sId,
          semesterId,
          academicYearId,
          examinationId,
          verifiedBy: req.user.id,
        });
        generatedResults.push(resDoc);
      } catch (err) {
        errors.push({ studentId: sId, error: err.message });
      }
    }

    return res.status(200).json({
      success: true,
      message: `Generated results for ${generatedResults.length} student(s).`,
      count: generatedResults.length,
      data: generatedResults,
      errors: errors.length > 0 ? errors : undefined,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * GET /api/results
 * Owner views list of semester results
 */
const getResults = async (req, res) => {
  try {
    const {
      programId,
      branchId,
      academicYearId,
      semesterId,
      publicationStatus,
      resultStatus,
      page = 1,
      limit = 50,
    } = req.query;

    const query = {};
    if (programId && mongoose.Types.ObjectId.isValid(programId)) query.programId = programId;
    if (branchId && mongoose.Types.ObjectId.isValid(branchId)) query.branchId = branchId;
    if (academicYearId && mongoose.Types.ObjectId.isValid(academicYearId)) query.academicYearId = academicYearId;
    if (semesterId && mongoose.Types.ObjectId.isValid(semesterId)) query.semesterId = semesterId;
    if (publicationStatus) query.publicationStatus = publicationStatus.toUpperCase();
    if (resultStatus) query.resultStatus = resultStatus.toUpperCase();

    const skip = (Number(page) - 1) * Number(limit);

    const [total, results] = await Promise.all([
      SemesterResult.countDocuments(query),
      SemesterResult.find(query)
        .populate('studentId', 'studentId firstName lastName rollNumber registrationNumber section')
        .populate('programId', 'name shortName')
        .populate('branchId', 'name code')
        .populate('academicYearId', 'name')
        .populate('semesterId', 'semesterNumber semesterCode')
        .populate('subjectResults.subjectId', 'subjectCode subjectName credits')
        .sort({ updatedAt: -1 })
        .skip(skip)
        .limit(Number(limit)),
    ]);

    return res.status(200).json({
      success: true,
      count: results.length,
      total,
      currentPage: Number(page),
      totalPages: Math.ceil(total / Number(limit)),
      data: results,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * GET /api/results/:id
 */
const getResultById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid result ID format.' });
    }

    const result = await SemesterResult.findById(id)
      .populate('studentId')
      .populate('programId')
      .populate('branchId')
      .populate('academicYearId')
      .populate('semesterId')
      .populate('subjectResults.subjectId');

    if (!result) {
      return res.status(404).json({ success: false, message: 'Semester result not found.' });
    }

    return res.status(200).json({ success: true, data: result });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * POST /api/results/:id/publish
 * Owner publishes a semester result to students
 */
const publishResult = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid result ID format.' });
    }

    const result = await SemesterResult.findById(id);
    if (!result) {
      return res.status(404).json({ success: false, message: 'Semester result not found.' });
    }

    result.publicationStatus = PUBLICATION_STATUSES.PUBLISHED;
    result.publishedAt = new Date();
    result.verifiedBy = req.user.id;
    await result.save();

    // Recalculate CGPA across published semesters
    await recalculateCumulativeResult(result.studentId, result.programId, result.branchId);

    return res.status(200).json({
      success: true,
      message: 'Semester result published successfully.',
      data: result,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * POST /api/results/:id/unpublish
 * Owner unpublishes a result
 */
const unpublishResult = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid result ID format.' });
    }

    const result = await SemesterResult.findById(id);
    if (!result) {
      return res.status(404).json({ success: false, message: 'Semester result not found.' });
    }

    result.publicationStatus = PUBLICATION_STATUSES.GENERATED;
    result.publishedAt = null;
    await result.save();

    // Recalculate CGPA
    await recalculateCumulativeResult(result.studentId, result.programId, result.branchId);

    return res.status(200).json({
      success: true,
      message: 'Semester result unpublished.',
      data: result,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * GET /api/results/student/:id
 * Owner views student results history
 */
const getStudentResults = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid student ID.' });
    }

    const [student, semesterResults, cumulativeResult] = await Promise.all([
      Student.findById(id).populate('programId branchId'),
      SemesterResult.find({ studentId: id })
        .populate('semesterId academicYearId subjectResults.subjectId')
        .sort({ 'semesterId.semesterNumber': 1 }),
      CumulativeResult.findOne({ studentId: id }),
    ]);

    if (!student) {
      return res.status(404).json({ success: false, message: 'Student not found.' });
    }

    return res.status(200).json({
      success: true,
      data: {
        student,
        semesterResults,
        cumulativeResult,
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// =================================================================
// STUDENT SCOPED RESULT ACCESS
// =================================================================

/**
 * GET /api/students/me/results
 * Student views only their own PUBLISHED results
 */
const getStudentOwnResults = async (req, res) => {
  try {
    const student = await Student.findOne({ userId: req.user.id });
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student profile not found.' });
    }

    const results = await SemesterResult.find({
      studentId: student._id,
      publicationStatus: PUBLICATION_STATUSES.PUBLISHED, // NEVER show un-published results
    })
      .populate('semesterId', 'semesterNumber semesterCode')
      .populate('academicYearId', 'name')
      .populate('programId', 'name shortName')
      .populate('branchId', 'name code')
      .populate('subjectResults.subjectId', 'subjectCode subjectName credits')
      .sort({ 'semesterId.semesterNumber': 1 });

    return res.status(200).json({
      success: true,
      count: results.length,
      data: results,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * GET /api/students/me/results/:semesterId
 */
const getStudentOwnSemesterResult = async (req, res) => {
  try {
    const student = await Student.findOne({ userId: req.user.id });
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student profile not found.' });
    }

    const { semesterId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(semesterId)) {
      return res.status(400).json({ success: false, message: 'Invalid semester ID format.' });
    }

    const result = await SemesterResult.findOne({
      studentId: student._id,
      semesterId,
      publicationStatus: PUBLICATION_STATUSES.PUBLISHED,
    })
      .populate('semesterId', 'semesterNumber semesterCode')
      .populate('academicYearId', 'name')
      .populate('subjectResults.subjectId', 'subjectCode subjectName credits');

    if (!result) {
      return res.status(404).json({
        success: false,
        message: 'No published result found for this semester.',
      });
    }

    return res.status(200).json({ success: true, data: result });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * GET /api/students/me/cgpa
 * Student views their Cumulative Result and SGPA progression
 */
const getStudentOwnCGPA = async (req, res) => {
  try {
    const student = await Student.findOne({ userId: req.user.id });
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student profile not found.' });
    }

    const cumulative = await CumulativeResult.findOne({ studentId: student._id })
      .populate('completedSemesters.semesterId', 'semesterNumber semesterCode');

    const publishedSemesters = await SemesterResult.find({
      studentId: student._id,
      publicationStatus: PUBLICATION_STATUSES.PUBLISHED,
    })
      .populate('semesterId', 'semesterNumber semesterCode')
      .sort({ 'semesterId.semesterNumber': 1 });

    return res.status(200).json({
      success: true,
      data: {
        cgpa: cumulative?.cgpa || 0.0,
        totalCredits: cumulative?.totalCredits || 0,
        earnedCredits: cumulative?.earnedCredits || 0,
        overallStatus: cumulative?.overallStatus || 'ACTIVE',
        activeBacklogs: cumulative?.activeBacklogCount || 0,
        clearedBacklogs: cumulative?.clearedBacklogCount || 0,
        completedSemesters: publishedSemesters.map((s) => ({
          semesterNumber: s.semesterId?.semesterNumber || 1,
          semesterCode: s.semesterId?.semesterCode || '',
          sgpa: s.sgpa,
          totalCredits: s.totalCredits,
          earnedCredits: s.earnedCredits,
          resultStatus: s.resultStatus,
          publishedAt: s.publishedAt,
        })),
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// =================================================================
// FACULTY SCOPED RESULT ACCESS
// =================================================================

/**
 * GET /api/faculty/me/results
 * Faculty views student performance/results for their assigned subjects
 */
const getFacultyResults = async (req, res) => {
  try {
    const faculty = await Faculty.findOne({ userId: req.user.id });
    if (!faculty) {
      return res.status(404).json({ success: false, message: 'Faculty profile not found.' });
    }

    const assignments = await TeachingAssignment.find({
      facultyId: faculty._id,
      status: 'ACTIVE',
    });

    if (assignments.length === 0) {
      return res.status(200).json({ success: true, count: 0, data: [] });
    }

    const subjectIds = assignments.map((a) => a.subjectId);

    const marks = await Marks.find({
      subjectId: { $in: subjectIds },
      facultyId: faculty._id,
    })
      .populate('studentId', 'studentId firstName lastName rollNumber registrationNumber section')
      .populate('subjectId', 'subjectCode subjectName credits')
      .populate('examinationId', 'examId title examType')
      .populate('semesterId', 'semesterNumber')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: marks.length,
      data: marks,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = {
  generateResults,
  getResults,
  getResultById,
  publishResult,
  unpublishResult,
  getStudentResults,
  getStudentOwnResults,
  getStudentOwnSemesterResult,
  getStudentOwnCGPA,
  getFacultyResults,
};
