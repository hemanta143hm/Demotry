const mongoose = require('mongoose');
const Marks = require('../models/Marks');
const Student = require('../models/Student');
const Faculty = require('../models/Faculty');
const Subject = require('../models/Subject');
const Examination = require('../models/Examination');
const TeachingAssignment = require('../models/TeachingAssignment');
const { calculateGrade, validateMarkComponents } = require('../services/gradeService');
const { validateSingleMarkInput, validateBulkMarksInput } = require('../validators/marksValidator');
const { MARK_STATUSES, RESULT_STATUSES } = require('../config/gradeConfig');

/**
 * Konark Institute of Science and Technology (KIST)
 * Marks Controller - Phase 11
 */

/**
 * GET /api/marks
 * Owner/Admin list and filter marks
 */
const getMarks = async (req, res) => {
  try {
    const {
      programId,
      branchId,
      academicYearId,
      semesterId,
      subjectId,
      examinationId,
      facultyId,
      section,
      status,
      resultStatus,
      studentId,
      search,
      page = 1,
      limit = 50,
    } = req.query;

    const query = {};

    if (programId && mongoose.Types.ObjectId.isValid(programId)) query.programId = programId;
    if (branchId && mongoose.Types.ObjectId.isValid(branchId)) query.branchId = branchId;
    if (academicYearId && mongoose.Types.ObjectId.isValid(academicYearId)) query.academicYearId = academicYearId;
    if (semesterId && mongoose.Types.ObjectId.isValid(semesterId)) query.semesterId = semesterId;
    if (subjectId && mongoose.Types.ObjectId.isValid(subjectId)) query.subjectId = subjectId;
    if (examinationId && mongoose.Types.ObjectId.isValid(examinationId)) query.examinationId = examinationId;
    if (facultyId && mongoose.Types.ObjectId.isValid(facultyId)) query.facultyId = facultyId;
    if (studentId && mongoose.Types.ObjectId.isValid(studentId)) query.studentId = studentId;
    if (section) query.section = section.toUpperCase();
    if (status) query.status = status.toUpperCase();
    if (resultStatus) query.resultStatus = resultStatus.toUpperCase();

    const skip = (Number(page) - 1) * Number(limit);

    let mongoQuery = Marks.find(query)
      .populate('studentId', 'studentId firstName lastName rollNumber registrationNumber currentSemester section')
      .populate('subjectId', 'subjectCode subjectName credits type')
      .populate('examinationId', 'examId title examType academicYearId semesterId')
      .populate('facultyId', 'facultyId name email')
      .populate('academicYearId', 'name')
      .populate('semesterId', 'semesterNumber semesterCode')
      .populate('programId', 'name shortName')
      .populate('branchId', 'name code')
      .sort({ updatedAt: -1 });

    const [total, marks] = await Promise.all([
      Marks.countDocuments(query),
      mongoQuery.skip(skip).limit(Number(limit)),
    ]);

    return res.status(200).json({
      success: true,
      count: marks.length,
      total,
      currentPage: Number(page),
      totalPages: Math.ceil(total / Number(limit)),
      data: marks,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve marks.',
      error: error.message,
    });
  }
};

/**
 * GET /api/marks/:id
 */
const getMarkById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid marks ID format.' });
    }

    const mark = await Marks.findById(id)
      .populate('studentId')
      .populate('subjectId')
      .populate('examinationId')
      .populate('facultyId', 'facultyId name email')
      .populate('enteredBy', 'userId name email role')
      .populate('verifiedBy', 'userId name email role');

    if (!mark) {
      return res.status(404).json({ success: false, message: 'Marks record not found.' });
    }

    return res.status(200).json({ success: true, data: mark });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Error retrieving mark.', error: error.message });
  }
};

/**
 * POST /api/marks
 * Owner or Admin creates single or bulk marks
 */
const createMarks = async (req, res) => {
  try {
    const {
      studentId,
      examinationId,
      subjectId,
      internalMarks = 0,
      practicalMarks = 0,
      externalMarks = 0,
      maximumMarks = 100,
      totalMarks,
      remarks,
      status = MARK_STATUSES.VERIFIED,
    } = req.body;

    const validation = validateSingleMarkInput(req.body);
    if (!validation.isValid) {
      return res.status(400).json({ success: false, message: validation.errors[0], errors: validation.errors });
    }

    // Verify entities
    const [student, exam, subject] = await Promise.all([
      Student.findById(studentId),
      Examination.findById(examinationId),
      Subject.findById(subjectId),
    ]);

    if (!student) return res.status(404).json({ success: false, message: 'Student not found.' });
    if (!exam) return res.status(404).json({ success: false, message: 'Examination not found.' });
    if (!subject) return res.status(404).json({ success: false, message: 'Subject not found.' });

    // Validate academic structure match
    if (student.programId.toString() !== subject.programId.toString()) {
      return res.status(400).json({ success: false, message: 'Student program does not match subject program.' });
    }

    const computedTotal = totalMarks !== undefined
      ? Number(totalMarks)
      : Number(internalMarks) + Number(practicalMarks) + Number(externalMarks);

    const gradeData = calculateGrade({
      totalMarks: computedTotal,
      maximumMarks: Number(maximumMarks),
      internalMarks: Number(internalMarks),
      practicalMarks: Number(practicalMarks),
      externalMarks: Number(externalMarks),
    });

    const markRecord = await Marks.findOneAndUpdate(
      { studentId, examinationId, subjectId, attempt: 1 },
      {
        studentId,
        userId: student.userId,
        examinationId,
        subjectId,
        programId: student.programId,
        branchId: student.branchId,
        academicYearId: exam.academicYearId || student.academicYearId,
        semesterId: subject.semesterId || student.currentSemester,
        section: student.section || 'A',
        internalMarks: Number(internalMarks),
        practicalMarks: Number(practicalMarks),
        externalMarks: Number(externalMarks),
        totalMarks: computedTotal,
        maximumMarks: Number(maximumMarks),
        percentage: gradeData.percentage,
        grade: gradeData.grade,
        gradePoint: gradeData.gradePoint,
        resultStatus: gradeData.resultStatus,
        remarks: remarks || '',
        status: status || MARK_STATUSES.DRAFT,
        enteredBy: req.user.id,
      },
      { new: true, upsert: true, runValidators: true }
    );

    return res.status(201).json({
      success: true,
      message: 'Marks entry recorded successfully.',
      data: markRecord,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * PUT /api/marks/:id
 * Owner updates/corrects mark
 */
const updateMark = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid marks ID.' });
    }

    const mark = await Marks.findById(id);
    if (!mark) {
      return res.status(404).json({ success: false, message: 'Marks record not found.' });
    }

    const maximumMarks = req.body.maximumMarks !== undefined ? Number(req.body.maximumMarks) : mark.maximumMarks;
    const internalMarks = req.body.internalMarks !== undefined ? Number(req.body.internalMarks) : mark.internalMarks;
    const practicalMarks = req.body.practicalMarks !== undefined ? Number(req.body.practicalMarks) : mark.practicalMarks;
    const externalMarks = req.body.externalMarks !== undefined ? Number(req.body.externalMarks) : mark.externalMarks;

    const totalMarks = req.body.totalMarks !== undefined
      ? Number(req.body.totalMarks)
      : internalMarks + practicalMarks + externalMarks;

    if (totalMarks < 0 || totalMarks > maximumMarks) {
      return res.status(400).json({
        success: false,
        message: `Total marks (${totalMarks}) must be between 0 and maximum marks (${maximumMarks}).`,
      });
    }

    const gradeData = calculateGrade({
      totalMarks,
      maximumMarks,
      internalMarks,
      practicalMarks,
      externalMarks,
    });

    mark.internalMarks = internalMarks;
    mark.practicalMarks = practicalMarks;
    mark.externalMarks = externalMarks;
    mark.totalMarks = totalMarks;
    mark.maximumMarks = maximumMarks;
    mark.percentage = gradeData.percentage;
    mark.grade = gradeData.grade;
    mark.gradePoint = gradeData.gradePoint;
    mark.resultStatus = gradeData.resultStatus;
    if (req.body.remarks !== undefined) mark.remarks = req.body.remarks;
    if (req.body.status) mark.status = req.body.status;
    mark.verifiedBy = req.user.id;

    await mark.save();

    return res.status(200).json({
      success: true,
      message: 'Marks updated and recalculated successfully.',
      data: mark,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * PATCH /api/marks/:id/status
 * Changes status (DRAFT, SUBMITTED, VERIFIED, PUBLISHED, REJECTED)
 */
const updateMarkStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!Object.values(MARK_STATUSES).includes(status)) {
      return res.status(400).json({ success: false, message: `Invalid status '${status}'.` });
    }

    const updateFields = { status };
    if (status === MARK_STATUSES.VERIFIED) {
      updateFields.verifiedBy = req.user.id;
    }
    if (status === MARK_STATUSES.PUBLISHED) {
      updateFields.publishedAt = new Date();
      updateFields.verifiedBy = req.user.id;
    }

    const mark = await Marks.findByIdAndUpdate(id, updateFields, { new: true });
    if (!mark) {
      return res.status(404).json({ success: false, message: 'Marks record not found.' });
    }

    return res.status(200).json({
      success: true,
      message: `Mark status updated to ${status}.`,
      data: mark,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * PATCH /api/marks/bulk-status
 * Bulk update marks lifecycle status (e.g. Publish All or Verify All)
 */
const bulkUpdateStatus = async (req, res) => {
  try {
    const { markIds, status, filter } = req.body;

    if (!status || !Object.values(MARK_STATUSES).includes(status)) {
      return res.status(400).json({ success: false, message: `Invalid status '${status}'.` });
    }

    const updateFields = { status };
    if (status === MARK_STATUSES.PUBLISHED) {
      updateFields.publishedAt = new Date();
      updateFields.verifiedBy = req.user.id;
    } else if (status === MARK_STATUSES.VERIFIED) {
      updateFields.verifiedBy = req.user.id;
    }

    let query = {};
    if (Array.isArray(markIds) && markIds.length > 0) {
      query._id = { $in: markIds };
    } else if (filter && typeof filter === 'object') {
      if (filter.examinationId) query.examinationId = filter.examinationId;
      if (filter.subjectId) query.subjectId = filter.subjectId;
      if (filter.semesterId) query.semesterId = filter.semesterId;
    } else {
      return res.status(400).json({ success: false, message: 'Either markIds or a filter must be provided.' });
    }

    const result = await Marks.updateMany(query, { $set: updateFields });

    return res.status(200).json({
      success: true,
      message: `Successfully updated ${result.modifiedCount} marks record(s) to ${status}.`,
      modifiedCount: result.modifiedCount,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// =================================================================
// FACULTY MARK ENTRY
// =================================================================

/**
 * GET /api/faculty/me/marks
 * Faculty views marks only for assigned subjects
 */
const getFacultyMarks = async (req, res) => {
  try {
    const faculty = await Faculty.findOne({ userId: req.user.id });
    if (!faculty) {
      return res.status(404).json({ success: false, message: 'Faculty profile not found.' });
    }

    const { subjectId, examinationId, section } = req.query;

    // Verify faculty has teaching assignment for this subject if specified
    const assignmentQuery = { facultyId: faculty._id, status: 'ACTIVE' };
    if (subjectId) assignmentQuery.subjectId = subjectId;
    const assignments = await TeachingAssignment.find(assignmentQuery);

    if (assignments.length === 0) {
      return res.status(200).json({ success: true, count: 0, data: [] });
    }

    const assignedSubjectIds = assignments.map((a) => a.subjectId);

    const query = {
      subjectId: { $in: assignedSubjectIds },
    };
    if (subjectId) query.subjectId = subjectId;
    if (examinationId) query.examinationId = examinationId;
    if (section) query.section = section.toUpperCase();

    const marks = await Marks.find(query)
      .populate('studentId', 'studentId firstName lastName rollNumber registrationNumber section')
      .populate('subjectId', 'subjectCode subjectName credits')
      .populate('examinationId', 'examId title examType')
      .sort({ 'studentId.rollNumber': 1 });

    return res.status(200).json({ success: true, count: marks.length, data: marks });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * POST /api/faculty/me/marks
 * Faculty bulk enters/submits student marks
 */
const saveFacultyMarks = async (req, res) => {
  try {
    const faculty = await Faculty.findOne({ userId: req.user.id });
    if (!faculty) {
      return res.status(404).json({ success: false, message: 'Faculty profile not found.' });
    }
    if (faculty.status !== 'ACTIVE') {
      return res.status(403).json({ success: false, message: 'Only ACTIVE faculty members can enter marks.' });
    }

    const {
      assignmentId,
      examinationId,
      subjectId,
      section = 'A',
      records,
      status = MARK_STATUSES.DRAFT,
    } = req.body;

    const validation = validateBulkMarksInput({ examinationId, subjectId, records });
    if (!validation.isValid) {
      return res.status(400).json({ success: false, message: validation.errors[0], errors: validation.errors });
    }

    // Authorization: Must have active TeachingAssignment matching subject & faculty
    let assignment = null;
    if (assignmentId && mongoose.Types.ObjectId.isValid(assignmentId)) {
      assignment = await TeachingAssignment.findOne({
        _id: assignmentId,
        facultyId: faculty._id,
        status: 'ACTIVE',
      });
    } else {
      assignment = await TeachingAssignment.findOne({
        facultyId: faculty._id,
        subjectId,
        status: 'ACTIVE',
      });
    }

    if (!assignment) {
      return res.status(403).json({
        success: false,
        message: 'Unauthorized. You do not have an active teaching assignment for this subject and class.',
      });
    }

    // Verify examination
    const examination = await Examination.findById(examinationId);
    if (!examination) {
      return res.status(404).json({ success: false, message: 'Examination not found.' });
    }

    const subject = await Subject.findById(subjectId);
    if (!subject) {
      return res.status(404).json({ success: false, message: 'Subject not found.' });
    }

    const savedMarks = [];

    for (const rec of records) {
      const student = await Student.findById(rec.studentId);
      if (!student) {
        return res.status(400).json({ success: false, message: `Student ID ${rec.studentId} not found.` });
      }

      // Ensure student belongs to the assigned program & branch
      if (
        student.programId.toString() !== assignment.programId.toString() ||
        student.branchId.toString() !== assignment.branchId.toString()
      ) {
        return res.status(400).json({
          success: false,
          message: `Student ${student.studentId} is outside the assigned academic structure.`,
        });
      }

      // Check if marks already exist and are PUBLISHED
      const existing = await Marks.findOne({
        studentId: student._id,
        examinationId,
        subjectId,
        attempt: 1,
      });

      if (existing && existing.status === MARK_STATUSES.PUBLISHED) {
        return res.status(403).json({
          success: false,
          message: `Cannot modify marks for student ${student.studentId} because they are already PUBLISHED.`,
        });
      }

      const maxMarks = Number(rec.maximumMarks || 100);
      const internal = Number(rec.internalMarks || 0);
      const practical = Number(rec.practicalMarks || 0);
      const external = Number(rec.externalMarks || 0);
      const total = rec.totalMarks !== undefined ? Number(rec.totalMarks) : (internal + practical + external);

      const gradeData = calculateGrade({
        totalMarks: total,
        maximumMarks: maxMarks,
        internalMarks: internal,
        practicalMarks: practical,
        externalMarks: external,
      });

      const markDoc = await Marks.findOneAndUpdate(
        {
          studentId: student._id,
          examinationId,
          subjectId,
          attempt: 1,
        },
        {
          studentId: student._id,
          userId: student.userId,
          examinationId,
          examScheduleId: rec.examScheduleId || null,
          programId: assignment.programId,
          departmentId: assignment.departmentId || null,
          branchId: assignment.branchId,
          academicYearId: assignment.academicYearId,
          semesterId: assignment.semesterId,
          subjectId,
          facultyId: faculty._id,
          assignmentId: assignment._id,
          section: section.toUpperCase(),
          internalMarks: internal,
          practicalMarks: practical,
          externalMarks: external,
          totalMarks: total,
          maximumMarks: maxMarks,
          percentage: gradeData.percentage,
          grade: gradeData.grade,
          gradePoint: gradeData.gradePoint,
          resultStatus: gradeData.resultStatus,
          remarks: rec.remarks || '',
          status: status === MARK_STATUSES.SUBMITTED ? MARK_STATUSES.SUBMITTED : MARK_STATUSES.DRAFT,
          enteredBy: req.user.id,
        },
        { new: true, upsert: true, runValidators: true }
      );

      savedMarks.push(markDoc);
    }

    return res.status(200).json({
      success: true,
      message: `Successfully saved marks for ${savedMarks.length} student(s) as ${status}.`,
      count: savedMarks.length,
      data: savedMarks,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// =================================================================
// STUDENT SCOPED MARKS ACCESS
// =================================================================

/**
 * GET /api/students/me/marks
 * Student views only their own PUBLISHED marks
 */
const getStudentMarks = async (req, res) => {
  try {
    const student = await Student.findOne({ userId: req.user.id });
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student profile not found.' });
    }

    const { semesterId, examinationId } = req.query;

    const query = {
      studentId: student._id,
      status: MARK_STATUSES.PUBLISHED, // NEVER show un-published marks to students
    };

    if (semesterId && mongoose.Types.ObjectId.isValid(semesterId)) query.semesterId = semesterId;
    if (examinationId && mongoose.Types.ObjectId.isValid(examinationId)) query.examinationId = examinationId;

    const marks = await Marks.find(query)
      .populate('subjectId', 'subjectCode subjectName credits type')
      .populate('examinationId', 'examId title examType')
      .populate('semesterId', 'semesterNumber semesterCode')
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
  getMarks,
  getMarkById,
  createMarks,
  updateMark,
  updateMarkStatus,
  bulkUpdateStatus,
  getFacultyMarks,
  saveFacultyMarks,
  getStudentMarks,
};
