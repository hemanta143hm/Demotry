const Marks = require('../models/Marks');
const Subject = require('../models/Subject');
const Student = require('../models/Student');
const SemesterResult = require('../models/SemesterResult');
const CumulativeResult = require('../models/CumulativeResult');
const Backlog = require('../models/Backlog');
const { calculateSGPA } = require('./sgpaService');
const { calculateCGPA } = require('./cgpaService');
const { MARK_STATUSES, RESULT_STATUSES, PUBLICATION_STATUSES, BACKLOG_STATUSES } = require('../config/gradeConfig');

/**
 * Konark Institute of Science and Technology (KIST)
 * Result Service - Phase 11 Evaluation System
 * Coordinates Semester Results, Backlogs, SGPA, and Cumulative CGPA
 */

/**
 * Generates or recalculates semester result for a student from PUBLISHED marks
 * @param {Object} params
 * @param {string|ObjectId} params.studentId
 * @param {string|ObjectId} params.semesterId
 * @param {string|ObjectId} [params.academicYearId]
 * @param {string|ObjectId} [params.examinationId]
 * @param {string|ObjectId} [params.verifiedBy]
 * @returns {Promise<SemesterResult>}
 */
const generateSemesterResult = async ({
  studentId,
  semesterId,
  academicYearId,
  examinationId,
  verifiedBy = null,
}) => {
  const student = await Student.findById(studentId);
  if (!student) {
    throw new Error(`Student not found with ID: ${studentId}`);
  }

  // Fetch only PUBLISHED marks for this student and semester
  const query = {
    studentId,
    semesterId,
    status: MARK_STATUSES.PUBLISHED,
  };
  if (academicYearId) query.academicYearId = academicYearId;
  if (examinationId) query.examinationId = examinationId;

  const marksList = await Marks.find(query).populate('subjectId');

  if (!marksList || marksList.length === 0) {
    throw new Error('No published marks found for this student and semester. Results cannot be generated from unpublished or missing marks.');
  }

  // Build subject performance array referencing authoritative Subject credits
  let totalMarks = 0;
  let maximumMarks = 0;
  let backlogCount = 0;
  const subjectResults = [];

  for (const mark of marksList) {
    const subject = mark.subjectId;
    const credits = typeof mark.subjectId?.credits === 'number' ? mark.subjectId.credits : (subject?.credits || 3);

    totalMarks += Number(mark.totalMarks) || 0;
    maximumMarks += Number(mark.maximumMarks) || 0;

    const isFail = mark.resultStatus === RESULT_STATUSES.FAIL || mark.grade === 'F' || mark.gradePoint === 0;
    if (isFail) {
      backlogCount++;
    }

    subjectResults.push({
      subjectId: subject?._id || mark.subjectId,
      subjectCode: subject?.subjectCode || 'SUB',
      subjectName: subject?.subjectName || 'Subject',
      credits,
      totalMarks: mark.totalMarks,
      maximumMarks: mark.maximumMarks,
      grade: mark.grade,
      gradePoint: mark.gradePoint,
      resultStatus: mark.resultStatus,
    });

    // Update Backlog ledger
    await updateBacklogForSubject({
      studentId,
      programId: student.programId,
      branchId: student.branchId,
      academicYearId: mark.academicYearId,
      semesterId,
      subjectId: subject?._id || mark.subjectId,
      examinationId: mark.examinationId,
      isFail,
      mark,
    });
  }

  // Calculate SGPA
  const sgpaData = calculateSGPA(subjectResults);

  const percentage = maximumMarks > 0 ? Number(((totalMarks / maximumMarks) * 100).toFixed(2)) : 0;
  const resultStatus = backlogCount > 0 ? RESULT_STATUSES.FAIL : RESULT_STATUSES.PASS;

  // Find or create SemesterResult
  const semesterResult = await SemesterResult.findOneAndUpdate(
    { studentId, semesterId },
    {
      studentId,
      programId: student.programId,
      branchId: student.branchId,
      academicYearId: academicYearId || marksList[0].academicYearId,
      semesterId,
      examinationId: examinationId || marksList[0].examinationId,
      totalCredits: sgpaData.totalCredits,
      earnedCredits: sgpaData.earnedCredits,
      totalMarks,
      maximumMarks,
      percentage,
      sgpa: sgpaData.sgpa,
      resultStatus,
      backlogCount,
      subjectResults,
      publicationStatus: PUBLICATION_STATUSES.GENERATED,
      generatedAt: new Date(),
      verifiedBy,
    },
    { new: true, upsert: true, runValidators: true }
  );

  // Recalculate Cumulative CGPA
  await recalculateCumulativeResult(studentId, student.programId, student.branchId);

  return semesterResult;
};

/**
 * Handles backlog lifecycle on subject evaluation:
 * Clears active backlog if passed, or registers/updates active backlog if failed.
 */
const updateBacklogForSubject = async ({
  studentId,
  programId,
  branchId,
  academicYearId,
  semesterId,
  subjectId,
  examinationId,
  isFail,
  mark,
}) => {
  const existingBacklog = await Backlog.findOne({ studentId, subjectId });

  if (isFail) {
    if (existingBacklog) {
      existingBacklog.attempts = (existingBacklog.attempts || 1) + 1;
      existingBacklog.latestAttempt = existingBacklog.attempts;
      existingBacklog.status = BACKLOG_STATUSES.ACTIVE;
      existingBacklog.clearedAt = null;
      existingBacklog.clearedInExaminationId = null;
      existingBacklog.examinationId = examinationId;
      existingBacklog.attemptHistory.push({
        attempt: existingBacklog.attempts,
        examinationId,
        marksObtained: mark.totalMarks,
        grade: mark.grade,
        gradePoint: mark.gradePoint,
        resultStatus: RESULT_STATUSES.FAIL,
        date: new Date(),
      });
      await existingBacklog.save();
    } else {
      await Backlog.create({
        studentId,
        programId,
        branchId,
        academicYearId,
        semesterId,
        subjectId,
        examinationId,
        reason: `Failed with grade ${mark.grade} (${mark.totalMarks}/${mark.maximumMarks})`,
        status: BACKLOG_STATUSES.ACTIVE,
        attempts: 1,
        latestAttempt: 1,
        attemptHistory: [
          {
            attempt: 1,
            examinationId,
            marksObtained: mark.totalMarks,
            grade: mark.grade,
            gradePoint: mark.gradePoint,
            resultStatus: RESULT_STATUSES.FAIL,
            date: new Date(),
          },
        ],
      });
    }
  } else if (existingBacklog && existingBacklog.status === BACKLOG_STATUSES.ACTIVE) {
    // Student passed a previous backlog subject!
    existingBacklog.status = BACKLOG_STATUSES.CLEARED;
    existingBacklog.clearedAt = new Date();
    existingBacklog.clearedInExaminationId = examinationId;
    existingBacklog.attemptHistory.push({
      attempt: (existingBacklog.attempts || 1) + 1,
      examinationId,
      marksObtained: mark.totalMarks,
      grade: mark.grade,
      gradePoint: mark.gradePoint,
      resultStatus: RESULT_STATUSES.PASS,
      date: new Date(),
    });
    await existingBacklog.save();
  }
};

/**
 * Recomputes cumulative result (CGPA) across all published semester results
 */
const recalculateCumulativeResult = async (studentId, programId, branchId) => {
  // Only use PUBLISHED semester results for official cumulative CGPA
  const publishedSemesters = await SemesterResult.find({
    studentId,
    publicationStatus: PUBLICATION_STATUSES.PUBLISHED,
  }).populate('semesterId');

  const semesterSummary = publishedSemesters.map((res) => ({
    semesterId: res.semesterId?._id || res.semesterId,
    semesterNumber: res.semesterId?.semesterNumber || 1,
    sgpa: res.sgpa,
    totalCredits: res.totalCredits,
    earnedCredits: res.earnedCredits,
    resultStatus: res.resultStatus,
    publishedAt: res.publishedAt,
  }));

  const cgpaData = calculateCGPA(semesterSummary);

  const activeBacklogs = await Backlog.countDocuments({
    studentId,
    status: BACKLOG_STATUSES.ACTIVE,
  });

  const clearedBacklogs = await Backlog.countDocuments({
    studentId,
    status: BACKLOG_STATUSES.CLEARED,
  });

  const overallStatus = activeBacklogs > 0 ? 'FAIL' : semesterSummary.length > 0 ? 'PASS' : 'ACTIVE';

  const cumulativeResult = await CumulativeResult.findOneAndUpdate(
    { studentId },
    {
      studentId,
      programId,
      branchId,
      completedSemesters: semesterSummary,
      totalCredits: cgpaData.totalCredits,
      earnedCredits: cgpaData.earnedCredits,
      cgpa: cgpaData.cgpa,
      overallStatus,
      activeBacklogCount: activeBacklogs,
      clearedBacklogCount: clearedBacklogs,
    },
    { new: true, upsert: true, runValidators: true }
  );

  return cumulativeResult;
};

module.exports = {
  generateSemesterResult,
  updateBacklogForSubject,
  recalculateCumulativeResult,
};
