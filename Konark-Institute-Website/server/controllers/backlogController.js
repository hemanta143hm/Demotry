const mongoose = require('mongoose');
const Backlog = require('../models/Backlog');
const Student = require('../models/Student');

/**
 * Konark Institute of Science and Technology (KIST)
 * Backlog Controller - Phase 11
 */

/**
 * GET /api/backlogs
 * Owner views institutional backlog ledger
 */
const getBacklogs = async (req, res) => {
  try {
    const {
      programId,
      branchId,
      semesterId,
      status,
      studentId,
      page = 1,
      limit = 50,
    } = req.query;

    const query = {};
    if (programId && mongoose.Types.ObjectId.isValid(programId)) query.programId = programId;
    if (branchId && mongoose.Types.ObjectId.isValid(branchId)) query.branchId = branchId;
    if (semesterId && mongoose.Types.ObjectId.isValid(semesterId)) query.semesterId = semesterId;
    if (studentId && mongoose.Types.ObjectId.isValid(studentId)) query.studentId = studentId;
    if (status) query.status = status.toUpperCase();

    const skip = (Number(page) - 1) * Number(limit);

    const [total, backlogs] = await Promise.all([
      Backlog.countDocuments(query),
      Backlog.find(query)
        .populate('studentId', 'studentId firstName lastName rollNumber registrationNumber section')
        .populate('subjectId', 'subjectCode subjectName credits')
        .populate('semesterId', 'semesterNumber semesterCode')
        .populate('examinationId', 'examId title')
        .populate('clearedInExaminationId', 'examId title')
        .populate('programId', 'name shortName')
        .populate('branchId', 'name code')
        .sort({ updatedAt: -1 })
        .skip(skip)
        .limit(Number(limit)),
    ]);

    return res.status(200).json({
      success: true,
      count: backlogs.length,
      total,
      currentPage: Number(page),
      totalPages: Math.ceil(total / Number(limit)),
      data: backlogs,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * GET /api/backlogs/:id
 */
const getBacklogById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid backlog ID format.' });
    }

    const backlog = await Backlog.findById(id)
      .populate('studentId')
      .populate('subjectId')
      .populate('semesterId')
      .populate('examinationId')
      .populate('clearedInExaminationId');

    if (!backlog) {
      return res.status(404).json({ success: false, message: 'Backlog record not found.' });
    }

    return res.status(200).json({ success: true, data: backlog });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * GET /api/students/me/backlogs
 * Student views only their own backlog records
 */
const getStudentOwnBacklogs = async (req, res) => {
  try {
    const student = await Student.findOne({ userId: req.user.id });
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student profile not found.' });
    }

    const backlogs = await Backlog.find({ studentId: student._id })
      .populate('subjectId', 'subjectCode subjectName credits')
      .populate('semesterId', 'semesterNumber semesterCode')
      .populate('examinationId', 'examId title')
      .populate('clearedInExaminationId', 'examId title')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: backlogs.length,
      data: backlogs,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = {
  getBacklogs,
  getBacklogById,
  getStudentOwnBacklogs,
};
