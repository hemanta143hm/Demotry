const Subject = require('../models/Subject');
const Program = require('../models/Program');
const Department = require('../models/Department');
const Branch = require('../models/Branch');
const Semester = require('../models/Semester');
const AcademicYear = require('../models/AcademicYear');
const {
  validateSubjectInput,
  validateAcademicStatusUpdate,
} = require('../validators/curriculumValidator');

/**
 * Konark Institute of Science and Technology (KIST)
 * Subject Controller - Phase 5 (CREATE ONCE -> STORE ONCE -> USE EVERYWHERE)
 */

// Generate Sequential Subject ID: KIST-SUB-00001
const generateNextSubjectId = async () => {
  const latest = await Subject.findOne({}, { subjectId: 1 })
    .sort({ createdAt: -1, _id: -1 })
    .lean();

  let nextNum = 1;
  if (latest && latest.subjectId) {
    const match = latest.subjectId.match(/KIST-SUB-(\d+)/);
    if (match) {
      nextNum = parseInt(match[1], 10) + 1;
    }
  }

  let candidate = `KIST-SUB-${String(nextNum).padStart(5, '0')}`;
  while (await Subject.exists({ subjectId: candidate })) {
    nextNum++;
    candidate = `KIST-SUB-${String(nextNum).padStart(5, '0')}`;
  }

  return candidate;
};

// 1. Create Subject (OWNER)
exports.createSubject = async (req, res, next) => {
  try {
    const validation = validateSubjectInput(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        message: validation.message,
        errors: validation.errors,
      });
    }

    const {
      subjectCode,
      subjectName,
      shortName,
      programId,
      departmentId,
      branchId,
      semesterId,
      academicYearId,
      subjectType,
      credits,
      lectureHours,
      tutorialHours,
      practicalHours,
      description,
      status,
      subjectId: customSubjectId,
    } = req.body;

    const trimmedCode = subjectCode.trim().toUpperCase();
    const trimmedName = subjectName.trim();

    // Verify Program
    let programDoc = null;
    if (programId.match(/^[0-9a-fA-F]{24}$/)) {
      programDoc = await Program.findById(programId);
    }
    if (!programDoc) {
      programDoc = await Program.findOne({ programId: programId.toUpperCase() });
    }
    if (!programDoc) {
      return res.status(400).json({ success: false, message: 'Selected Program not found.' });
    }

    // Verify Branch
    let branchDoc = null;
    if (branchId.match(/^[0-9a-fA-F]{24}$/)) {
      branchDoc = await Branch.findById(branchId);
    }
    if (!branchDoc) {
      branchDoc = await Branch.findOne({ branchId: branchId.toUpperCase() });
    }
    if (!branchDoc) {
      return res.status(400).json({ success: false, message: 'Selected Branch not found.' });
    }

    // Department: use provided or fallback to Branch's department
    let finalDeptId = null;
    if (departmentId) {
      if (departmentId.match(/^[0-9a-fA-F]{24}$/)) {
        finalDeptId = departmentId;
      } else {
        const d = await Department.findOne({ departmentId: departmentId.toUpperCase() });
        if (d) finalDeptId = d._id;
      }
    }
    if (!finalDeptId && branchDoc.departmentId) {
      finalDeptId = branchDoc.departmentId;
    }

    // Semester verification if provided
    let finalSemesterId = null;
    if (semesterId) {
      if (semesterId.match(/^[0-9a-fA-F]{24}$/)) {
        finalSemesterId = semesterId;
      } else {
        const s = await Semester.findOne({ semesterId: semesterId.toUpperCase() });
        if (s) finalSemesterId = s._id;
      }
    }

    // Academic Year verification if provided
    let finalAyId = null;
    if (academicYearId) {
      if (academicYearId.match(/^[0-9a-fA-F]{24}$/)) {
        finalAyId = academicYearId;
      } else {
        const ay = await AcademicYear.findOne({ academicYearId: academicYearId.toUpperCase() });
        if (ay) finalAyId = ay._id;
      }
    }

    // Check duplicate subject code for the same branch
    const duplicate = await Subject.findOne({
      branchId: branchDoc._id,
      subjectCode: trimmedCode,
    });

    if (duplicate) {
      return res.status(409).json({
        success: false,
        message: `Subject code '${trimmedCode}' already exists for branch '${branchDoc.name}'.`,
      });
    }

    const finalSubjectId = customSubjectId
      ? customSubjectId.trim().toUpperCase()
      : await generateNextSubjectId();

    const lHours = parseFloat(lectureHours) || 0;
    const tHours = parseFloat(tutorialHours) || 0;
    const pHours = parseFloat(practicalHours) || 0;
    const totalHours = lHours + tHours + pHours;

    const subject = new Subject({
      subjectId: finalSubjectId,
      subjectCode: trimmedCode,
      subjectName: trimmedName,
      shortName: shortName?.trim() || '',
      programId: programDoc._id,
      departmentId: finalDeptId,
      branchId: branchDoc._id,
      semesterId: finalSemesterId,
      academicYearId: finalAyId,
      subjectType: subjectType ? subjectType.toUpperCase() : 'THEORY',
      credits: parseFloat(credits) || 0,
      lectureHours: lHours,
      tutorialHours: tHours,
      practicalHours: pHours,
      totalHours: totalHours,
      description: description?.trim() || '',
      status: status ? status.toUpperCase() : 'ACTIVE',
      createdBy: req.user?.email || req.user?.id || 'OWNER',
      updatedBy: req.user?.email || req.user?.id || 'OWNER',
    });

    await subject.save();

    const populated = await Subject.findById(subject._id)
      .populate('programId', 'programId name shortName')
      .populate('departmentId', 'departmentId name shortName')
      .populate('branchId', 'branchId name shortName code')
      .populate('semesterId', 'semesterId semesterNumber semesterName yearNumber')
      .populate('academicYearId', 'academicYearId name isCurrent');

    res.status(201).json({
      success: true,
      message: `Subject '${subject.subjectName} (${subject.subjectCode})' created successfully.`,
      subject: populated.toSafeObject(),
    });
  } catch (error) {
    next(error);
  }
};

// 2. Get All Subjects (with comprehensive filters)
exports.getSubjects = async (req, res, next) => {
  try {
    const {
      programId,
      branchId,
      semesterId,
      academicYearId,
      subjectType,
      status,
      search,
      page = 1,
      limit = 100,
    } = req.query;

    const query = {};

    if (programId) {
      if (programId.match(/^[0-9a-fA-F]{24}$/)) {
        query.programId = programId;
      } else {
        const p = await Program.findOne({ programId: programId.toUpperCase() });
        if (p) query.programId = p._id;
      }
    }

    if (branchId) {
      if (branchId.match(/^[0-9a-fA-F]{24}$/)) {
        query.branchId = branchId;
      } else {
        const b = await Branch.findOne({ branchId: branchId.toUpperCase() });
        if (b) query.branchId = b._id;
      }
    }

    if (semesterId) {
      if (semesterId.match(/^[0-9a-fA-F]{24}$/)) {
        query.semesterId = semesterId;
      } else {
        const s = await Semester.findOne({ semesterId: semesterId.toUpperCase() });
        if (s) query.semesterId = s._id;
      }
    }

    if (academicYearId) {
      if (academicYearId.match(/^[0-9a-fA-F]{24}$/)) {
        query.academicYearId = academicYearId;
      } else {
        const ay = await AcademicYear.findOne({ academicYearId: academicYearId.toUpperCase() });
        if (ay) query.academicYearId = ay._id;
      }
    }

    if (subjectType && subjectType !== 'ALL') {
      query.subjectType = subjectType.toUpperCase();
    }

    if (status && status !== 'ALL') {
      query.status = status.toUpperCase();
    }

    if (search && search.trim()) {
      const term = search.trim();
      query.$or = [
        { subjectCode: { $regex: term, $options: 'i' } },
        { subjectName: { $regex: term, $options: 'i' } },
        { shortName: { $regex: term, $options: 'i' } },
        { subjectId: { $regex: term, $options: 'i' } },
      ];
    }

    const pageNum = parseInt(page, 10) || 1;
    const limitNum = parseInt(limit, 10) || 100;
    const skip = (pageNum - 1) * limitNum;

    const total = await Subject.countDocuments(query);
    const subjects = await Subject.find(query)
      .populate('programId', 'programId name shortName')
      .populate('departmentId', 'departmentId name shortName')
      .populate('branchId', 'branchId name shortName code')
      .populate('semesterId', 'semesterId semesterNumber semesterName yearNumber')
      .populate('academicYearId', 'academicYearId name isCurrent')
      .sort({ subjectCode: 1, createdAt: -1 })
      .skip(skip)
      .limit(limitNum);

    res.status(200).json({
      success: true,
      total,
      page: pageNum,
      limit: limitNum,
      count: subjects.length,
      subjects: subjects.map((sub) => sub.toSafeObject()),
    });
  } catch (error) {
    next(error);
  }
};

// 3. Get Subject by ID or subjectId
exports.getSubjectById = async (req, res, next) => {
  try {
    const { id } = req.params;
    let subject = null;

    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      subject = await Subject.findById(id)
        .populate('programId', 'programId name shortName')
        .populate('departmentId', 'departmentId name shortName')
        .populate('branchId', 'branchId name shortName code')
        .populate('semesterId', 'semesterId semesterNumber semesterName yearNumber')
        .populate('academicYearId', 'academicYearId name isCurrent');
    }
    if (!subject) {
      subject = await Subject.findOne({ subjectId: id.toUpperCase() })
        .populate('programId', 'programId name shortName')
        .populate('departmentId', 'departmentId name shortName')
        .populate('branchId', 'branchId name shortName code')
        .populate('semesterId', 'semesterId semesterNumber semesterName yearNumber')
        .populate('academicYearId', 'academicYearId name isCurrent');
    }

    if (!subject) {
      return res.status(404).json({
        success: false,
        message: 'Subject not found.',
      });
    }

    res.status(200).json({
      success: true,
      subject: subject.toSafeObject(),
    });
  } catch (error) {
    next(error);
  }
};

// 4. Update Subject (OWNER)
exports.updateSubject = async (req, res, next) => {
  try {
    const { id } = req.params;
    const validation = validateSubjectInput(req.body, true);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        message: validation.message,
        errors: validation.errors,
      });
    }

    let subject = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      subject = await Subject.findById(id);
    }
    if (!subject) {
      subject = await Subject.findOne({ subjectId: id.toUpperCase() });
    }

    if (!subject) {
      return res.status(404).json({
        success: false,
        message: 'Subject not found.',
      });
    }

    const {
      subjectCode,
      subjectName,
      shortName,
      subjectType,
      credits,
      lectureHours,
      tutorialHours,
      practicalHours,
      description,
      status,
      semesterId,
      academicYearId,
      departmentId,
    } = req.body;

    if (subjectCode && subjectCode.trim().toUpperCase() !== subject.subjectCode) {
      const trimmedCode = subjectCode.trim().toUpperCase();
      const duplicate = await Subject.findOne({
        _id: { $ne: subject._id },
        branchId: subject.branchId,
        subjectCode: trimmedCode,
      });
      if (duplicate) {
        return res.status(409).json({
          success: false,
          message: `Subject code '${trimmedCode}' is already in use for this branch.`,
        });
      }
      subject.subjectCode = trimmedCode;
    }

    if (subjectName) subject.subjectName = subjectName.trim();
    if (shortName !== undefined) subject.shortName = shortName.trim();
    if (subjectType) subject.subjectType = subjectType.toUpperCase();
    if (credits !== undefined) subject.credits = parseFloat(credits) || 0;

    if (lectureHours !== undefined) subject.lectureHours = parseFloat(lectureHours) || 0;
    if (tutorialHours !== undefined) subject.tutorialHours = parseFloat(tutorialHours) || 0;
    if (practicalHours !== undefined) subject.practicalHours = parseFloat(practicalHours) || 0;

    subject.totalHours = subject.lectureHours + subject.tutorialHours + subject.practicalHours;

    if (description !== undefined) subject.description = description.trim();
    if (status) subject.status = status.toUpperCase();

    if (semesterId) {
      if (semesterId.match(/^[0-9a-fA-F]{24}$/)) {
        subject.semesterId = semesterId;
      } else {
        const s = await Semester.findOne({ semesterId: semesterId.toUpperCase() });
        if (s) subject.semesterId = s._id;
      }
    }

    if (academicYearId) {
      if (academicYearId.match(/^[0-9a-fA-F]{24}$/)) {
        subject.academicYearId = academicYearId;
      } else {
        const ay = await AcademicYear.findOne({ academicYearId: academicYearId.toUpperCase() });
        if (ay) subject.academicYearId = ay._id;
      }
    }

    if (departmentId) {
      if (departmentId.match(/^[0-9a-fA-F]{24}$/)) {
        subject.departmentId = departmentId;
      } else {
        const d = await Department.findOne({ departmentId: departmentId.toUpperCase() });
        if (d) subject.departmentId = d._id;
      }
    }

    subject.updatedBy = req.user?.email || req.user?.id || 'OWNER';
    await subject.save();

    const populated = await Subject.findById(subject._id)
      .populate('programId', 'programId name shortName')
      .populate('departmentId', 'departmentId name shortName')
      .populate('branchId', 'branchId name shortName code')
      .populate('semesterId', 'semesterId semesterNumber semesterName yearNumber')
      .populate('academicYearId', 'academicYearId name isCurrent');

    res.status(200).json({
      success: true,
      message: `Subject '${subject.subjectName}' updated successfully.`,
      subject: populated.toSafeObject(),
    });
  } catch (error) {
    next(error);
  }
};

// 5. Update Subject Status (Safe Deactivation)
exports.updateSubjectStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const validation = validateAcademicStatusUpdate(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        message: validation.message,
      });
    }

    let subject = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      subject = await Subject.findById(id);
    }
    if (!subject) {
      subject = await Subject.findOne({ subjectId: id.toUpperCase() });
    }

    if (!subject) {
      return res.status(404).json({
        success: false,
        message: 'Subject not found.',
      });
    }

    subject.status = req.body.status.toUpperCase();
    subject.updatedBy = req.user?.email || req.user?.id || 'OWNER';
    await subject.save();

    res.status(200).json({
      success: true,
      message: `Subject status updated to '${subject.status}'.`,
      subject: subject.toSafeObject(),
    });
  } catch (error) {
    next(error);
  }
};

// 6. Subject Statistics
exports.getSubjectStats = async (req, res, next) => {
  try {
    const total = await Subject.countDocuments();
    const active = await Subject.countDocuments({ status: 'ACTIVE' });
    const inactive = await Subject.countDocuments({ status: 'INACTIVE' });
    const theory = await Subject.countDocuments({ subjectType: 'THEORY' });
    const practical = await Subject.countDocuments({ subjectType: { $in: ['PRACTICAL', 'LAB'] } });

    res.status(200).json({
      success: true,
      stats: {
        total,
        active,
        inactive,
        theory,
        practical,
      },
    });
  } catch (error) {
    next(error);
  }
};
