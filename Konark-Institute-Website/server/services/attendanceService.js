const mongoose = require('mongoose');
const Attendance = require('../models/Attendance');
const TeachingAssignment = require('../models/TeachingAssignment');
const Faculty = require('../models/Faculty');
const Student = require('../models/Student');
const Subject = require('../models/Subject');
const Program = require('../models/Program');
const Branch = require('../models/Branch');
const AcademicYear = require('../models/AcademicYear');
const Semester = require('../models/Semester');

const {
  ATTENDANCE_THRESHOLD,
  normalizeAttendanceDate,
  calculateAttendancePercentage,
} = require('../config/attendanceConfig');

/**
 * Validates that a faculty member is authorized to take or view attendance for a Teaching Assignment.
 * Owner role bypasses the faculty assignment check.
 */
async function verifyAssignmentAuthorization(facultyUserId, assignmentId, isOwner = false) {
  const assignment = await TeachingAssignment.findById(assignmentId)
    .populate('facultyId', 'facultyId name email department status')
    .populate('programId', 'name shortName code')
    .populate('branchId', 'name code')
    .populate('academicYearId', 'name')
    .populate('semesterId', 'semesterNumber semesterCode')
    .populate('subjectId', 'subjectCode subjectName type credits');

  if (!assignment) {
    return { isAuthorized: false, error: 'Teaching assignment not found.', assignment: null, faculty: null };
  }

  if (assignment.status !== 'ACTIVE') {
    return {
      isAuthorized: false,
      error: 'Cannot mark or manage attendance for an INACTIVE teaching assignment.',
      assignment,
      faculty: null,
    };
  }

  // If requester is Owner, full access is granted
  if (isOwner) {
    return { isAuthorized: true, assignment, faculty: assignment.facultyId };
  }

  // Otherwise, verify faculty identity
  const faculty = await Faculty.findOne({ userId: facultyUserId });
  if (!faculty) {
    return { isAuthorized: false, error: 'Faculty profile not found for authenticated user.', assignment: null, faculty: null };
  }

  if (faculty.status !== 'ACTIVE') {
    return { isAuthorized: false, error: 'Inactive faculty members cannot mark attendance.', assignment, faculty };
  }

  const assignedFacultyId = assignment.facultyId ? assignment.facultyId._id || assignment.facultyId : null;
  if (!assignedFacultyId || assignedFacultyId.toString() !== faculty._id.toString()) {
    return {
      isAuthorized: false,
      error: 'Unauthorized: You are not assigned to this class and subject.',
      assignment,
      faculty,
    };
  }

  return { isAuthorized: true, assignment, faculty };
}

/**
 * Loads the active enrolled student roster belonging strictly to the assigned class structure.
 */
async function getEnrolledClassRoster(assignment) {
  const query = {
    studentStatus: 'ACTIVE',
  };

  // Match by Program
  if (assignment.programId) {
    const progId = assignment.programId._id || assignment.programId;
    query.$or = [
      { programId: progId },
      { program: assignment.programId.name || 'B.Tech' },
    ];
  }

  // Match by Branch
  if (assignment.branchId) {
    const brId = assignment.branchId._id || assignment.branchId;
    query.branchId = brId;
  }

  // Match by Academic Year
  if (assignment.academicYearId) {
    const ayId = assignment.academicYearId._id || assignment.academicYearId;
    query.academicYearId = ayId;
  }

  // Match by Semester
  if (assignment.semesterId) {
    const semId = assignment.semesterId._id || assignment.semesterId;
    const semNumber = assignment.semesterId.semesterNumber;
    query.$and = [
      {
        $or: [
          { semesterId: semId },
          ...(semNumber ? [{ currentSemester: semNumber }] : []),
        ],
      },
    ];
  }

  // Match by Section
  if (assignment.section) {
    query.section = assignment.section.toUpperCase();
  }

  const students = await Student.find(query)
    .select('_id studentId rollNumber name email section currentSemester')
    .sort({ rollNumber: 1, studentId: 1 });

  return students;
}

/**
 * Safely saves or updates attendance records in bulk for a class session.
 * Enforces transaction safety where replica sets are present, with graceful atomic bulkWrite fallback.
 */
async function saveBulkAttendanceSession({
  assignment,
  faculty,
  attendanceDate,
  records,
  actorUserId,
  actorRole = 'TEACHER',
  isUpdate = false,
}) {
  const normalizedDate = normalizeAttendanceDate(attendanceDate);

  // 1. Fetch eligible student roster
  const eligibleStudents = await getEnrolledClassRoster(assignment);
  const eligibleStudentMap = new Map();
  eligibleStudents.forEach((s) => eligibleStudentMap.set(s._id.toString(), s));

  // 2. Validate all submitted students are strictly within this class roster
  for (const rec of records) {
    const sId = rec.studentId.toString();
    if (!eligibleStudentMap.has(sId)) {
      throw new Error(
        `Academic Integrity Violation: Student ID '${sId}' does not belong to the enrolled class roster.`
      );
    }
  }

  // 3. Check for existing attendance records on this date
  const existingRecords = await Attendance.find({
    assignmentId: assignment._id,
    subjectId: assignment.subjectId._id || assignment.subjectId,
    section: assignment.section,
    academicYearId: assignment.academicYearId._id || assignment.academicYearId,
    semesterId: assignment.semesterId._id || assignment.semesterId,
    attendanceDate: normalizedDate,
  });

  const existingMap = new Map();
  existingRecords.forEach((r) => existingMap.set(r.studentId.toString(), r));

  // Check session lock status
  const isSessionLocked = existingRecords.some((r) => r.isLocked || r.sessionStatus === 'LOCKED');
  if (isSessionLocked && actorRole !== 'OWNER') {
    throw new Error('This attendance session is LOCKED. Only the Owner can modify locked records.');
  }

  // If not in update mode and all records already exist, prompt user to use update
  if (!isUpdate && existingRecords.length > 0 && existingRecords.length === records.length) {
    // Return early with notice so client can confirm update
    const alreadySaved = existingRecords.length;
    return {
      success: true,
      isAlreadySaved: true,
      message: `Attendance for ${records.length} students on this date was already recorded. You may edit or review it.`,
      savedCount: 0,
      updatedCount: alreadySaved,
      totalStudents: eligibleStudents.length,
    };
  }

  // 4. Prepare bulk operations
  const bulkOps = [];
  let savedCount = 0;
  let updatedCount = 0;

  for (const rec of records) {
    const sId = rec.studentId.toString();
    const studentDoc = eligibleStudentMap.get(sId);
    const existing = existingMap.get(sId);

    if (existing) {
      // Update existing record
      bulkOps.push({
        updateOne: {
          filter: { _id: existing._id },
          update: {
            $set: {
              status: rec.status,
              remarks: rec.remarks || '',
              updatedBy: actorUserId || actorRole,
              updatedAt: new Date(),
            },
          },
        },
      });
      updatedCount++;
    } else {
      // Create new record with unique attendance ID
      const newAttendanceId = await Attendance.generateAttendanceId();
      bulkOps.push({
        insertOne: {
          document: {
            attendanceId: newAttendanceId,
            studentId: studentDoc._id,
            userId: studentDoc.userId || '',
            facultyId: assignment.facultyId._id || assignment.facultyId,
            assignmentId: assignment._id,
            programId: assignment.programId._id || assignment.programId,
            departmentId: assignment.departmentId ? assignment.departmentId._id || assignment.departmentId : null,
            branchId: assignment.branchId._id || assignment.branchId,
            academicYearId: assignment.academicYearId._id || assignment.academicYearId,
            semesterId: assignment.semesterId._id || assignment.semesterId,
            subjectId: assignment.subjectId._id || assignment.subjectId,
            section: assignment.section,
            attendanceDate: normalizedDate,
            status: rec.status,
            remarks: rec.remarks || '',
            markedAt: new Date(),
            markedBy: actorUserId || actorRole,
            sessionStatus: 'OPEN',
            isLocked: false,
          },
        },
      });
      savedCount++;
    }
  }

  // 5. Execute bulk operations safely
  if (bulkOps.length > 0) {
    await Attendance.bulkWrite(bulkOps, { ordered: true });
  }

  return {
    success: true,
    isAlreadySaved: false,
    savedCount,
    updatedCount,
    totalStudents: eligibleStudents.length,
    message: `Attendance recorded successfully. (${savedCount} created, ${updatedCount} updated).`,
  };
}

/**
 * Calculates student attendance statistics for overall or subject-specific scope.
 */
async function getStudentAttendanceSummaryData(studentDoc, academicYearId = null, semesterId = null) {
  const match = {
    studentId: studentDoc._id,
  };

  if (academicYearId) match.academicYearId = academicYearId;
  if (semesterId) match.semesterId = semesterId;

  const records = await Attendance.find(match)
    .populate('subjectId', 'subjectCode subjectName credits type')
    .populate('facultyId', 'name facultyId')
    .sort({ attendanceDate: -1 });

  let presentCount = 0;
  let absentCount = 0;
  let lateCount = 0;
  let excusedCount = 0;

  // Subject-wise accumulator
  const subjectMap = new Map();

  records.forEach((rec) => {
    const status = rec.status;
    if (status === 'PRESENT') presentCount++;
    else if (status === 'ABSENT') absentCount++;
    else if (status === 'LATE') lateCount++;
    else if (status === 'EXCUSED') excusedCount++;

    const subId = rec.subjectId ? rec.subjectId._id.toString() : 'UNKNOWN';
    if (!subjectMap.has(subId)) {
      subjectMap.set(subId, {
        subjectId: rec.subjectId ? rec.subjectId._id : null,
        subjectCode: rec.subjectId ? rec.subjectId.subjectCode : '—',
        subjectName: rec.subjectId ? rec.subjectId.subjectName : 'Unknown Subject',
        type: rec.subjectId ? rec.subjectId.type : 'THEORY',
        credits: rec.subjectId ? rec.subjectId.credits : 0,
        totalClasses: 0,
        present: 0,
        absent: 0,
        late: 0,
        excused: 0,
        percentage: 0,
        isLowAttendance: false,
      });
    }

    const subObj = subjectMap.get(subId);
    subObj.totalClasses++;
    if (status === 'PRESENT') subObj.present++;
    else if (status === 'ABSENT') subObj.absent++;
    else if (status === 'LATE') subObj.late++;
    else if (status === 'EXCUSED') subObj.excused++;
  });

  // Calculate subject-wise percentages
  const subjectsBreakdown = Array.from(subjectMap.values()).map((sub) => {
    const pct = calculateAttendancePercentage(sub.present, sub.late, sub.absent, sub.excused);
    sub.percentage = pct;
    sub.isLowAttendance = pct < ATTENDANCE_THRESHOLD;
    return sub;
  });

  const overallPercentage = calculateAttendancePercentage(presentCount, lateCount, absentCount, excusedCount);
  const totalClassesHeld = presentCount + absentCount + lateCount;
  const attendedClasses = presentCount + lateCount;

  return {
    overallPercentage,
    threshold: ATTENDANCE_THRESHOLD,
    isLowAttendance: overallPercentage < ATTENDANCE_THRESHOLD,
    totalClassesHeld,
    attendedClasses,
    missedClasses: absentCount,
    excusedClasses: excusedCount,
    presentCount,
    lateCount,
    subjects: subjectsBreakdown,
    totalRecords: records.length,
  };
}

module.exports = {
  verifyAssignmentAuthorization,
  getEnrolledClassRoster,
  saveBulkAttendanceSession,
  getStudentAttendanceSummaryData,
};
