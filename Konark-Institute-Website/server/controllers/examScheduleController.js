const ExamSchedule = require('../models/ExamSchedule');
const Examination = require('../models/Examination');
const ExamRoom = require('../models/ExamRoom');
const Student = require('../models/Student');
const Faculty = require('../models/Faculty');
const TeachingAssignment = require('../models/TeachingAssignment');
const { validateExamSchedulePayload } = require('../validators/examScheduleValidator');
const {
  normalizeDateToUTC,
  validateAcademicHierarchy,
  validateRoomConflict,
  validateSubjectConflict,
} = require('../services/examConflictService');

/**
 * Derives day name and formatted date from a Date object
 */
const deriveDateDetails = (dateObj) => {
  const d = new Date(dateObj);
  const dayName = d.toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' });
  const formattedDate = d.toLocaleDateString('en-US', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
  return { dayName, formattedDate };
};

/**
 * POST /api/exam-schedules
 * Creates a new subject exam schedule entry (Owner only)
 */
const createExamSchedule = async (req, res) => {
  try {
    const validation = validateExamSchedulePayload(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        message: validation.errors[0],
        errors: validation.errors,
      });
    }

    const {
      examinationId,
      programId,
      departmentId,
      branchId,
      academicYearId,
      semesterId,
      subjectId,
      section = 'ALL',
      examDate,
      startTime,
      endTime,
      reportingTime = '',
      roomId,
      examMode = 'OFFLINE',
      instructions = '',
      status,
    } = req.body;

    // 1. Check parent examination
    const examination = await Examination.findById(examinationId);
    if (!examination) {
      return res.status(404).json({ success: false, message: 'Examination not found' });
    }

    // 2. Validate Academic Hierarchy (Program, Branch, AcademicYear, Semester, Subject)
    const academicCheck = await validateAcademicHierarchy({
      programId,
      branchId,
      academicYearId,
      semesterId,
      subjectId,
    });
    if (!academicCheck.isValid) {
      return res.status(400).json({ success: false, message: academicCheck.message });
    }

    // 3. Validate Room availability & Time conflict
    const roomCheck = await validateRoomConflict({
      roomId,
      examDate,
      startTime,
      endTime,
    });
    if (!roomCheck.isValid) {
      return res.status(400).json({ success: false, message: roomCheck.message });
    }

    // 4. Validate Subject duplication conflict in this exam cycle
    const subjectCheck = await validateSubjectConflict({
      examinationId,
      subjectId,
      branchId,
      semesterId,
      section: section.trim().toUpperCase(),
    });
    if (!subjectCheck.isValid) {
      return res.status(400).json({ success: false, message: subjectCheck.message });
    }

    const scheduleId = await ExamSchedule.generateScheduleId();
    const normalizedExamDate = normalizeDateToUTC(examDate);

    const schedule = new ExamSchedule({
      scheduleId,
      examinationId,
      programId,
      departmentId: departmentId || academicCheck.branch.departmentId || null,
      branchId,
      academicYearId,
      semesterId,
      subjectId,
      section: section.trim().toUpperCase(),
      examDate: normalizedExamDate,
      startTime: startTime.trim(),
      endTime: endTime.trim(),
      reportingTime: reportingTime ? reportingTime.trim() : '',
      roomId,
      roomName: roomCheck.room.roomName,
      examMode,
      instructions: instructions ? instructions.trim() : '',
      // If examination is already PUBLISHED, default new schedule to PUBLISHED, otherwise DRAFT
      status: status || (examination.status === 'PUBLISHED' ? 'PUBLISHED' : 'DRAFT'),
      createdBy: req.user?.username || 'OWNER',
      updatedBy: req.user?.username || 'OWNER',
    });

    await schedule.save();

    const populated = await ExamSchedule.findById(schedule._id)
      .populate('examinationId', 'name examinationId examType status')
      .populate('programId', 'name shortName programId')
      .populate('branchId', 'name shortName code branchId')
      .populate('academicYearId', 'name academicYearId')
      .populate('semesterId', 'semesterNumber semesterName yearNumber')
      .populate('subjectId', 'name code credits subjectType')
      .populate('roomId', 'roomName building floor capacity');

    return res.status(201).json({
      success: true,
      message: `Exam Schedule created for ${populated.subjectId?.name || 'Subject'} on ${startTime} - ${endTime}`,
      data: populated.toSafeObject(),
    });
  } catch (error) {
    console.error('[Create Exam Schedule Error]', error.message);
    return res.status(500).json({
      success: false,
      message: 'Failed to create exam schedule: ' + error.message,
    });
  }
};

/**
 * GET /api/exam-schedules
 * Query schedules with multiple filters (Owner / Staff)
 */
const getExamSchedules = async (req, res) => {
  try {
    const {
      examinationId,
      programId,
      branchId,
      academicYearId,
      semesterId,
      subjectId,
      roomId,
      examDate,
      status,
      search,
      page = 1,
      limit = 100,
    } = req.query;

    const query = {};

    if (examinationId) query.examinationId = examinationId;
    if (programId) query.programId = programId;
    if (branchId) query.branchId = branchId;
    if (academicYearId) query.academicYearId = academicYearId;
    if (semesterId) query.semesterId = semesterId;
    if (subjectId) query.subjectId = subjectId;
    if (roomId) query.roomId = roomId;
    if (status) query.status = status;

    if (examDate) {
      const normalized = normalizeDateToUTC(examDate);
      const nextDay = new Date(normalized);
      nextDay.setUTCDate(nextDay.getUTCDate() + 1);
      query.examDate = { $gte: normalized, $lt: nextDay };
    }

    const skip = (parseInt(page, 10) - 1) * parseInt(limit, 10);
    const total = await ExamSchedule.countDocuments(query);

    const schedules = await ExamSchedule.find(query)
      .populate('examinationId', 'name examinationId examType status')
      .populate('programId', 'name shortName programId')
      .populate('branchId', 'name shortName code branchId')
      .populate('academicYearId', 'name academicYearId')
      .populate('semesterId', 'semesterNumber semesterName yearNumber')
      .populate('subjectId', 'name code credits subjectType')
      .populate('roomId', 'roomName building floor capacity facilities status')
      .sort({ examDate: 1, startTime: 1 })
      .skip(skip)
      .limit(parseInt(limit, 10));

    const enriched = schedules.map((s) => {
      const plain = s.toSafeObject();
      const dateInfo = deriveDateDetails(s.examDate);
      return {
        ...plain,
        day: dateInfo.dayName,
        formattedDate: dateInfo.formattedDate,
      };
    });

    return res.status(200).json({
      success: true,
      data: enriched,
      pagination: {
        total,
        page: parseInt(page, 10),
        limit: parseInt(limit, 10),
        totalPages: Math.ceil(total / parseInt(limit, 10)),
      },
    });
  } catch (error) {
    console.error('[Get Exam Schedules Error]', error.message);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve exam schedules: ' + error.message,
    });
  }
};

/**
 * GET /api/exam-schedules/:id
 */
const getExamScheduleById = async (req, res) => {
  try {
    const { id } = req.params;
    let schedule = null;

    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      schedule = await ExamSchedule.findById(id);
    }
    if (!schedule) {
      schedule = await ExamSchedule.findOne({ scheduleId: id.toUpperCase() });
    }

    if (!schedule) {
      return res.status(404).json({ success: false, message: 'Exam schedule not found' });
    }

    const populated = await ExamSchedule.findById(schedule._id)
      .populate('examinationId', 'name examinationId examType status')
      .populate('programId', 'name shortName programId')
      .populate('branchId', 'name shortName code branchId')
      .populate('academicYearId', 'name academicYearId')
      .populate('semesterId', 'semesterNumber semesterName yearNumber')
      .populate('subjectId', 'name code credits subjectType')
      .populate('roomId', 'roomName building floor capacity facilities status');

    const dateInfo = deriveDateDetails(populated.examDate);

    return res.status(200).json({
      success: true,
      data: {
        ...populated.toSafeObject(),
        day: dateInfo.dayName,
        formattedDate: dateInfo.formattedDate,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve exam schedule: ' + error.message,
    });
  }
};

/**
 * PUT /api/exam-schedules/:id
 */
const updateExamSchedule = async (req, res) => {
  try {
    const { id } = req.params;
    let schedule = await ExamSchedule.findById(id);
    if (!schedule) {
      schedule = await ExamSchedule.findOne({ scheduleId: id.toUpperCase() });
    }

    if (!schedule) {
      return res.status(404).json({ success: false, message: 'Exam schedule not found' });
    }

    const {
      subjectId,
      section,
      examDate,
      startTime,
      endTime,
      reportingTime,
      roomId,
      examMode,
      instructions,
      status,
    } = req.body;

    const targetDate = examDate ? normalizeDateToUTC(examDate) : schedule.examDate;
    const targetStart = startTime || schedule.startTime;
    const targetEnd = endTime || schedule.endTime;
    const targetRoomId = roomId || schedule.roomId;

    // Room conflict check (excluding current schedule)
    const roomCheck = await validateRoomConflict({
      roomId: targetRoomId,
      examDate: targetDate,
      startTime: targetStart,
      endTime: targetEnd,
      excludeScheduleId: schedule._id,
    });
    if (!roomCheck.isValid) {
      return res.status(400).json({ success: false, message: roomCheck.message });
    }

    // Subject conflict check if subject/section changed
    const targetSubjectId = subjectId || schedule.subjectId;
    const targetSection = (section || schedule.section).trim().toUpperCase();

    const subjectCheck = await validateSubjectConflict({
      examinationId: schedule.examinationId,
      subjectId: targetSubjectId,
      branchId: schedule.branchId,
      semesterId: schedule.semesterId,
      section: targetSection,
      excludeScheduleId: schedule._id,
    });
    if (!subjectCheck.isValid) {
      return res.status(400).json({ success: false, message: subjectCheck.message });
    }

    if (subjectId) schedule.subjectId = subjectId;
    if (section) schedule.section = targetSection;
    if (examDate) schedule.examDate = targetDate;
    if (startTime) schedule.startTime = targetStart;
    if (endTime) schedule.endTime = targetEnd;
    if (reportingTime !== undefined) schedule.reportingTime = reportingTime.trim();
    if (roomId) {
      schedule.roomId = targetRoomId;
      schedule.roomName = roomCheck.room.roomName;
    }
    if (examMode) schedule.examMode = examMode;
    if (instructions !== undefined) schedule.instructions = instructions.trim();
    if (status) schedule.status = status;

    schedule.updatedBy = req.user?.username || 'OWNER';
    await schedule.save();

    const populated = await ExamSchedule.findById(schedule._id)
      .populate('examinationId', 'name examinationId examType status')
      .populate('programId', 'name shortName')
      .populate('branchId', 'name shortName code')
      .populate('semesterId', 'semesterNumber semesterName')
      .populate('subjectId', 'name code')
      .populate('roomId', 'roomName building capacity');

    return res.status(200).json({
      success: true,
      message: 'Exam schedule updated successfully',
      data: populated.toSafeObject(),
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to update exam schedule: ' + error.message,
    });
  }
};

/**
 * PATCH /api/exam-schedules/:id/status
 */
const updateExamScheduleStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!['DRAFT', 'PUBLISHED', 'COMPLETED', 'CANCELLED'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid schedule status' });
    }

    let schedule = await ExamSchedule.findById(id);
    if (!schedule) {
      schedule = await ExamSchedule.findOne({ scheduleId: id.toUpperCase() });
    }

    if (!schedule) {
      return res.status(404).json({ success: false, message: 'Exam schedule not found' });
    }

    schedule.status = status;
    schedule.updatedBy = req.user?.username || 'OWNER';
    await schedule.save();

    return res.status(200).json({
      success: true,
      message: `Schedule status updated to ${status}`,
      data: schedule.toSafeObject(),
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to update schedule status: ' + error.message,
    });
  }
};

/**
 * DELETE /api/exam-schedules/:id
 */
const deleteExamSchedule = async (req, res) => {
  try {
    const { id } = req.params;
    let schedule = await ExamSchedule.findById(id);
    if (!schedule) {
      schedule = await ExamSchedule.findOne({ scheduleId: id.toUpperCase() });
    }

    if (!schedule) {
      return res.status(404).json({ success: false, message: 'Exam schedule not found' });
    }

    await ExamSchedule.findByIdAndDelete(schedule._id);

    return res.status(200).json({
      success: true,
      message: 'Exam schedule deleted successfully',
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to delete exam schedule: ' + error.message,
    });
  }
};

/**
 * GET /api/exam-schedules/calendar
 * Comprehensive calendar / chronological schedule list
 */
const getExamCalendar = async (req, res) => {
  try {
    const { startDate, endDate, programId, branchId, semesterId } = req.query;
    const query = { status: { $ne: 'CANCELLED' } };

    if (programId) query.programId = programId;
    if (branchId) query.branchId = branchId;
    if (semesterId) query.semesterId = semesterId;

    if (startDate || endDate) {
      query.examDate = {};
      if (startDate) query.examDate.$gte = normalizeDateToUTC(startDate);
      if (endDate) {
        const nextDay = normalizeDateToUTC(endDate);
        nextDay.setUTCDate(nextDay.getUTCDate() + 1);
        query.examDate.$lt = nextDay;
      }
    }

    const schedules = await ExamSchedule.find(query)
      .populate('examinationId', 'name examinationId examType status')
      .populate('subjectId', 'name code credits subjectType')
      .populate('roomId', 'roomName building floor capacity')
      .populate('programId', 'shortName')
      .populate('branchId', 'shortName code')
      .populate('semesterId', 'semesterNumber')
      .sort({ examDate: 1, startTime: 1 });

    const formatted = schedules.map((s) => {
      const dateInfo = deriveDateDetails(s.examDate);
      return {
        _id: s._id,
        scheduleId: s.scheduleId,
        examination: s.examinationId?.name || '',
        examType: s.examinationId?.examType || '',
        subjectName: s.subjectId?.name || '',
        subjectCode: s.subjectId?.code || '',
        program: s.programId?.shortName || '',
        branch: s.branchId?.code || '',
        semester: s.semesterId?.semesterNumber || '',
        section: s.section,
        examDate: s.examDate,
        date: dateInfo.formattedDate,
        day: dateInfo.dayName,
        startTime: s.startTime,
        endTime: s.endTime,
        reportingTime: s.reportingTime,
        roomName: s.roomName,
        building: s.roomId?.building || '',
        floor: s.roomId?.floor || '',
        status: s.status,
      };
    });

    return res.status(200).json({ success: true, data: formatted });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch exam calendar: ' + error.message,
    });
  }
};

/**
 * ====================================================================
 * STUDENT EXAMINATION ENDPOINTS (JWT-based, Secure & Scoped)
 * ====================================================================
 */

/**
 * GET /api/students/me/examinations
 * Returns active/published examinations applicable to the authenticated student
 */
const getStudentExaminations = async (req, res) => {
  try {
    const student = await Student.findOne({
      $or: [{ userId: req.user.userId }, { email: req.user.email.toLowerCase() }],
    });

    if (!student) {
      return res.status(404).json({ success: false, message: 'Student profile not found' });
    }

    // Student sees exams matching their program, branch, and semester
    // Student NEVER sees DRAFT examinations! Only PUBLISHED, ONGOING, COMPLETED, CANCELLED
    const query = {
      status: { $in: ['PUBLISHED', 'ONGOING', 'COMPLETED', 'CANCELLED'] },
    };

    if (student.programId) query.programId = student.programId;
    if (student.branchId) query.branchId = student.branchId;
    if (student.semesterId) query.semesterId = student.semesterId;

    const examinations = await Examination.find(query)
      .populate('programId', 'name shortName')
      .populate('branchId', 'name shortName code')
      .populate('academicYearId', 'name')
      .populate('semesterId', 'semesterNumber semesterName')
      .sort({ startDate: -1 });

    return res.status(200).json({
      success: true,
      data: examinations.map((e) => e.toSafeObject()),
      studentContext: {
        studentId: student.studentId,
        program: student.program,
        branch: student.branch,
        currentSemester: student.currentSemester,
        section: student.section,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch student examinations: ' + error.message,
    });
  }
};

/**
 * GET /api/students/me/exam-schedule
 * Returns detailed exam timetable for the student's branch, semester, and section
 */
const getStudentExamSchedule = async (req, res) => {
  try {
    const student = await Student.findOne({
      $or: [{ userId: req.user.userId }, { email: req.user.email.toLowerCase() }],
    });

    if (!student) {
      return res.status(404).json({ success: false, message: 'Student profile not found' });
    }

    const query = {
      status: { $in: ['PUBLISHED', 'ONGOING', 'COMPLETED', 'CANCELLED'] },
    };

    if (student.programId) query.programId = student.programId;
    if (student.branchId) query.branchId = student.branchId;
    if (student.semesterId) query.semesterId = student.semesterId;

    // Filter by student's section or schedules marked for ALL sections
    if (student.section) {
      query.section = { $in: ['ALL', student.section.toUpperCase()] };
    }

    const schedules = await ExamSchedule.find(query)
      .populate({
        path: 'examinationId',
        match: { status: { $in: ['PUBLISHED', 'ONGOING', 'COMPLETED', 'CANCELLED'] } },
        select: 'name examinationId examType status startDate endDate',
      })
      .populate('subjectId', 'name code credits subjectType')
      .populate('roomId', 'roomName building floor capacity')
      .populate('semesterId', 'semesterNumber semesterName')
      .sort({ examDate: 1, startTime: 1 });

    // Filter out schedules where examination is null (e.g. if exam was DRAFT)
    const filtered = schedules.filter((s) => s.examinationId !== null);

    const formatted = filtered.map((s) => {
      const dateInfo = deriveDateDetails(s.examDate);
      return {
        scheduleId: s.scheduleId,
        examName: s.examinationId?.name || '',
        examType: s.examinationId?.examType || '',
        subjectCode: s.subjectId?.code || '',
        subjectName: s.subjectId?.name || '',
        subjectCredits: s.subjectId?.credits || 0,
        subjectType: s.subjectId?.subjectType || 'THEORY',
        date: dateInfo.formattedDate,
        day: dateInfo.dayName,
        examDate: s.examDate,
        startTime: s.startTime,
        endTime: s.endTime,
        reportingTime: s.reportingTime || '',
        room: s.roomName,
        building: s.roomId?.building || '',
        floor: s.roomId?.floor || '',
        semester: s.semesterId?.semesterNumber || student.currentSemester,
        section: s.section,
        instructions: s.instructions || '',
        status: s.status, // CANCELLED status will be cleanly displayed
      };
    });

    return res.status(200).json({
      success: true,
      data: formatted,
      studentContext: {
        studentId: student.studentId,
        name: student.name,
        branch: student.branch,
        semester: student.currentSemester,
        section: student.section,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch student exam timetable: ' + error.message,
    });
  }
};

/**
 * ====================================================================
 * FACULTY EXAMINATION ENDPOINTS (Assigned Subjects Only)
 * ====================================================================
 */

/**
 * GET /api/faculty/me/examinations
 */
const getFacultyExaminations = async (req, res) => {
  try {
    const faculty = await Faculty.findOne({
      $or: [{ userId: req.user.userId }, { email: req.user.email.toLowerCase() }],
    });

    if (!faculty) {
      return res.status(404).json({ success: false, message: 'Faculty profile not found' });
    }

    // Find active teaching assignments for this faculty
    const assignments = await TeachingAssignment.find({
      facultyId: faculty._id,
      status: 'ACTIVE',
    });

    const branchIds = assignments.map((a) => a.branchId);
    const semesterIds = assignments.map((a) => a.semesterId);

    const examinations = await Examination.find({
      branchId: { $in: branchIds },
      semesterId: { $in: semesterIds },
      status: { $in: ['PUBLISHED', 'ONGOING', 'COMPLETED', 'CANCELLED'] },
    })
      .populate('programId', 'name shortName')
      .populate('branchId', 'name shortName code')
      .populate('academicYearId', 'name')
      .populate('semesterId', 'semesterNumber semesterName')
      .sort({ startDate: -1 });

    return res.status(200).json({
      success: true,
      data: examinations.map((e) => e.toSafeObject()),
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch faculty examinations: ' + error.message,
    });
  }
};

/**
 * GET /api/faculty/me/exam-schedule
 * Returns exam schedules corresponding to the faculty's active teaching assignments
 */
const getFacultyExamSchedule = async (req, res) => {
  try {
    const faculty = await Faculty.findOne({
      $or: [{ userId: req.user.userId }, { email: req.user.email.toLowerCase() }],
    });

    if (!faculty) {
      return res.status(404).json({ success: false, message: 'Faculty profile not found' });
    }

    // Find all active teaching assignments for this faculty
    const assignments = await TeachingAssignment.find({
      facultyId: faculty._id,
      status: 'ACTIVE',
    });

    if (!assignments || assignments.length === 0) {
      return res.status(200).json({ success: true, data: [] });
    }

    const assignedSubjectIds = assignments.map((a) => a.subjectId);
    const assignedBranchIds = assignments.map((a) => a.branchId);

    const schedules = await ExamSchedule.find({
      subjectId: { $in: assignedSubjectIds },
      branchId: { $in: assignedBranchIds },
      status: { $in: ['PUBLISHED', 'ONGOING', 'COMPLETED', 'CANCELLED'] },
    })
      .populate('examinationId', 'name examinationId examType status')
      .populate('programId', 'name shortName')
      .populate('branchId', 'name shortName code')
      .populate('semesterId', 'semesterNumber semesterName')
      .populate('subjectId', 'name code credits subjectType')
      .populate('roomId', 'roomName building floor capacity')
      .sort({ examDate: 1, startTime: 1 });

    const formatted = schedules.map((s) => {
      const dateInfo = deriveDateDetails(s.examDate);
      return {
        scheduleId: s.scheduleId,
        exam: s.examinationId?.name || '',
        examType: s.examinationId?.examType || '',
        subject: `${s.subjectId?.name || ''} (${s.subjectId?.code || ''})`,
        subjectCode: s.subjectId?.code || '',
        subjectName: s.subjectId?.name || '',
        program: s.programId?.shortName || '',
        branch: s.branchId?.code || s.branchId?.shortName || '',
        semester: s.semesterId?.semesterNumber || '',
        date: dateInfo.formattedDate,
        day: dateInfo.dayName,
        examDate: s.examDate,
        time: `${s.startTime} - ${s.endTime}`,
        startTime: s.startTime,
        endTime: s.endTime,
        reportingTime: s.reportingTime || '',
        room: s.roomName,
        building: s.roomId?.building || '',
        section: s.section,
        status: s.status,
      };
    });

    return res.status(200).json({ success: true, data: formatted });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch faculty exam schedule: ' + error.message,
    });
  }
};

module.exports = {
  createExamSchedule,
  getExamSchedules,
  getExamScheduleById,
  updateExamSchedule,
  updateExamScheduleStatus,
  deleteExamSchedule,
  getExamCalendar,
  getStudentExaminations,
  getStudentExamSchedule,
  getFacultyExaminations,
  getFacultyExamSchedule,
};
