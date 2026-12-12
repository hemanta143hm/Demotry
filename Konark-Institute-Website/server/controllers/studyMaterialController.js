const path = require('path');
const StudyMaterial = require('../models/StudyMaterial');
const Faculty = require('../models/Faculty');
const Student = require('../models/Student');
const TeachingAssignment = require('../models/TeachingAssignment');
const Subject = require('../models/Subject');

const { generateMaterialId } = require('../utils/materialIdGenerator');
const {
  validateStudyMaterialInput,
  validateFacultyTeachingAssignment,
  checkDuplicateMaterial,
} = require('../validators/studyMaterialValidator');
const {
  saveStudyMaterialFile,
  getStorageFilePath,
  getFileStream,
  isFirebaseConfigured,
  getStorageBucket,
} = require('../services/storageService');

/**
 * Creates and uploads a new study material.
 * POST /api/study-materials
 */
async function createStudyMaterial(req, res) {
  try {
    // 1. Syntactic validation
    const inputVal = validateStudyMaterialInput(req.body, false);
    if (!inputVal.isValid) {
      return res.status(400).json({
        success: false,
        message: inputVal.errors[0],
        errors: inputVal.errors,
      });
    }

    let facultyId = null;
    let programId = req.body.programId;
    let branchId = req.body.branchId;
    let academicYearId = req.body.academicYearId;
    let semesterId = req.body.semesterId;
    let departmentId = req.body.departmentId;
    let assignmentId = null;

    // 2. Authorization & Teaching Assignment Verification
    if (req.user.role === 'TEACHER') {
      const assignmentCheck = await validateFacultyTeachingAssignment(req.user.id, req.body.subjectId);
      if (!assignmentCheck.isValid) {
        return res.status(403).json({
          success: false,
          message: assignmentCheck.errors[0],
          errors: assignmentCheck.errors,
        });
      }

      facultyId = assignmentCheck.faculty._id;
      assignmentId = assignmentCheck.assignment._id;
      programId = assignmentCheck.assignment.programId._id || assignmentCheck.assignment.programId;
      branchId = assignmentCheck.assignment.branchId._id || assignmentCheck.assignment.branchId;
      academicYearId = assignmentCheck.assignment.academicYearId._id || assignmentCheck.assignment.academicYearId;
      semesterId = assignmentCheck.assignment.semesterId._id || assignmentCheck.assignment.semesterId;
    } else if (req.user.role === 'OWNER') {
      if (req.body.facultyId) {
        const fac = await Faculty.findById(req.body.facultyId);
        if (!fac) {
          return res.status(400).json({
            success: false,
            message: 'Specified faculty does not exist.',
          });
        }
        facultyId = fac._id;
      } else {
        // Fallback: pick primary faculty assigned to this subject or first active faculty in department
        const ta = await TeachingAssignment.findOne({ subjectId: req.body.subjectId, status: 'ACTIVE' });
        if (ta) {
          facultyId = ta.facultyId;
          assignmentId = ta._id;
          programId = programId || ta.programId;
          branchId = branchId || ta.branchId;
          academicYearId = academicYearId || ta.academicYearId;
          semesterId = semesterId || ta.semesterId;
        } else {
          const anyFac = await Faculty.findOne({ status: 'ACTIVE' });
          if (!anyFac) {
            return res.status(400).json({
              success: false,
              message: 'No active faculty found to associate with this study material.',
            });
          }
          facultyId = anyFac._id;
        }
      }
    } else {
      return res.status(403).json({
        success: false,
        message: 'Students cannot upload study materials.',
      });
    }

    // 3. Prevent duplicate material (same title + subject + faculty + active status)
    const dupCheck = await checkDuplicateMaterial({
      title: req.body.title,
      subjectId: req.body.subjectId,
      facultyId,
    });
    if (dupCheck.isDuplicate) {
      return res.status(400).json({
        success: false,
        message: dupCheck.message,
      });
    }

    // 4. File persistence via Storage Service
    const storageResult = await saveStudyMaterialFile({
      fileName: req.body.fileName,
      fileSize: req.body.fileSize,
      mimeType: req.body.mimeType,
      fileData: req.body.fileData,
      fileUrl: req.body.fileUrl,
      materialType: req.body.materialType,
    });

    if (!storageResult.success) {
      return res.status(400).json({
        success: false,
        message: storageResult.errors[0],
        errors: storageResult.errors,
      });
    }

    // 5. Generate Material ID
    const materialId = await generateMaterialId();

    const studyMaterial = new StudyMaterial({
      materialId,
      title: req.body.title.trim(),
      description: req.body.description ? req.body.description.trim() : '',
      materialType: req.body.materialType || 'PDF',
      fileName: storageResult.fileName || req.body.fileName || 'Resource',
      fileUrl: storageResult.fileUrl || req.body.fileUrl || '',
      storageReference: storageResult.storageReference || '',
      storageProvider: storageResult.storageProvider || 'local',
      storagePath: storageResult.storagePath || (storageResult.storageReference ? `study-materials/${storageResult.storageReference}` : ''),
      fileSize: storageResult.fileSize || 0,
      mimeType: storageResult.mimeType || 'application/octet-stream',
      programId,
      departmentId,
      branchId,
      academicYearId,
      semesterId,
      subjectId: req.body.subjectId,
      facultyId,
      assignmentId,
      unitId: req.body.unitId ? String(req.body.unitId).trim() : '',
      visibility: req.body.visibility || 'PUBLISHED',
      status: req.body.status || 'ACTIVE',
      uploadedBy: req.user.id,
    });

    await studyMaterial.save();

    const populated = await StudyMaterial.findById(studyMaterial._id)
      .populate('subjectId', 'subjectCode subjectName credits type')
      .populate('facultyId', 'name facultyId email department branch')
      .populate('programId', 'name shortName code')
      .populate('branchId', 'name shortName code')
      .populate('semesterId', 'semesterNumber')
      .populate('academicYearId', 'name');

    return res.status(201).json({
      success: true,
      message: `Study material "${studyMaterial.title}" uploaded successfully.`,
      material: populated,
    });
  } catch (err) {
    console.error('[createStudyMaterial error]:', err);
    return res.status(500).json({
      success: false,
      message: 'Internal server error while saving study material.',
    });
  }
}

/**
 * Retrieves all study materials with search and filters (Owner/Admin).
 * GET /api/study-materials
 */
async function getStudyMaterials(req, res) {
  try {
    const {
      programId,
      branchId,
      semesterId,
      subjectId,
      facultyId,
      academicYearId,
      materialType,
      visibility,
      status,
      search,
      page = 1,
      limit = 50,
    } = req.query;

    const query = {};

    if (programId) query.programId = programId;
    if (branchId) query.branchId = branchId;
    if (semesterId) query.semesterId = semesterId;
    if (subjectId) query.subjectId = subjectId;
    if (facultyId) query.facultyId = facultyId;
    if (academicYearId) query.academicYearId = academicYearId;
    if (materialType) query.materialType = materialType;
    if (visibility) query.visibility = visibility;
    if (status) query.status = status;

    if (search && search.trim()) {
      const s = search.trim();
      query.$or = [
        { title: { $regex: s, $options: 'i' } },
        { materialId: { $regex: s, $options: 'i' } },
        { fileName: { $regex: s, $options: 'i' } },
      ];
    }

    const skip = (Math.max(1, Number(page)) - 1) * Number(limit);
    const total = await StudyMaterial.countDocuments(query);

    const materials = await StudyMaterial.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(Number(limit))
      .populate('subjectId', 'subjectCode subjectName credits type')
      .populate('facultyId', 'name facultyId email department branch')
      .populate('programId', 'name shortName code')
      .populate('branchId', 'name shortName code')
      .populate('semesterId', 'semesterNumber')
      .populate('academicYearId', 'name');

    return res.status(200).json({
      success: true,
      count: materials.length,
      total,
      page: Number(page),
      totalPages: Math.ceil(total / Number(limit)),
      materials,
    });
  } catch (err) {
    console.error('[getStudyMaterials error]:', err);
    return res.status(500).json({
      success: false,
      message: 'Internal server error while fetching study materials.',
    });
  }
}

/**
 * Retrieves study materials uploaded by the authenticated faculty.
 * GET /api/study-materials/my
 */
async function getFacultyMaterials(req, res) {
  try {
    const faculty = await Faculty.findOne({ userId: req.user.id });
    if (!faculty) {
      return res.status(404).json({
        success: false,
        message: 'Faculty profile not found.',
      });
    }

    const query = {
      facultyId: faculty._id,
      status: { $ne: 'INACTIVE' },
    };

    if (req.query.subjectId) query.subjectId = req.query.subjectId;
    if (req.query.materialType) query.materialType = req.query.materialType;
    if (req.query.visibility) query.visibility = req.query.visibility;

    const materials = await StudyMaterial.find(query)
      .sort({ createdAt: -1 })
      .populate('subjectId', 'subjectCode subjectName credits type')
      .populate('semesterId', 'semesterNumber')
      .populate('academicYearId', 'name');

    return res.status(200).json({
      success: true,
      count: materials.length,
      materials,
    });
  } catch (err) {
    console.error('[getFacultyMaterials error]:', err);
    return res.status(500).json({
      success: false,
      message: 'Internal server error while fetching faculty materials.',
    });
  }
}

/**
 * Retrieves single study material details.
 * GET /api/study-materials/:id
 */
async function getMaterialById(req, res) {
  try {
    const { id } = req.params;
    let material = null;

    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      material = await StudyMaterial.findById(id);
    } else {
      material = await StudyMaterial.findOne({ materialId: id });
    }

    if (!material) {
      return res.status(404).json({
        success: false,
        message: 'Study material not found.',
      });
    }

    const populated = await StudyMaterial.findById(material._id)
      .populate('subjectId', 'subjectCode subjectName credits type')
      .populate('facultyId', 'name facultyId email department branch')
      .populate('programId', 'name shortName code')
      .populate('branchId', 'name shortName code')
      .populate('semesterId', 'semesterNumber')
      .populate('academicYearId', 'name');

    return res.status(200).json({
      success: true,
      material: populated,
    });
  } catch (err) {
    console.error('[getMaterialById error]:', err);
    return res.status(500).json({
      success: false,
      message: 'Internal server error while fetching material.',
    });
  }
}

/**
 * Updates study material metadata (Owner or author faculty).
 * PUT /api/study-materials/:id
 */
async function updateStudyMaterial(req, res) {
  try {
    const { id } = req.params;
    const material = await StudyMaterial.findById(id);

    if (!material) {
      return res.status(404).json({
        success: false,
        message: 'Study material not found.',
      });
    }

    // Role check: Only Owner or the author faculty can edit
    if (req.user.role === 'TEACHER') {
      const faculty = await Faculty.findOne({ userId: req.user.id });
      if (!faculty || material.facultyId.toString() !== faculty._id.toString()) {
        return res.status(403).json({
          success: false,
          message: 'You can only edit study materials uploaded by yourself.',
        });
      }
    }

    const inputVal = validateStudyMaterialInput(req.body, true);
    if (!inputVal.isValid) {
      return res.status(400).json({
        success: false,
        message: inputVal.errors[0],
        errors: inputVal.errors,
      });
    }

    if (req.body.title !== undefined) material.title = req.body.title.trim();
    if (req.body.description !== undefined) material.description = req.body.description.trim();
    if (req.body.unitId !== undefined) material.unitId = String(req.body.unitId).trim();
    if (req.body.visibility !== undefined) material.visibility = req.body.visibility;
    if (req.body.status !== undefined) material.status = req.body.status;
    if (req.body.materialType !== undefined) material.materialType = req.body.materialType;
    if (req.body.fileUrl !== undefined) material.fileUrl = req.body.fileUrl;

    await material.save();

    const populated = await StudyMaterial.findById(material._id)
      .populate('subjectId', 'subjectCode subjectName credits type')
      .populate('facultyId', 'name facultyId email department branch');

    return res.status(200).json({
      success: true,
      message: `Study material "${material.title}" updated successfully.`,
      material: populated,
    });
  } catch (err) {
    console.error('[updateStudyMaterial error]:', err);
    return res.status(500).json({
      success: false,
      message: 'Internal server error while updating study material.',
    });
  }
}

/**
 * Toggles status or visibility.
 * PATCH /api/study-materials/:id/status
 */
async function updateMaterialStatus(req, res) {
  try {
    const { id } = req.params;
    const { status, visibility } = req.body;

    const material = await StudyMaterial.findById(id);
    if (!material) {
      return res.status(404).json({
        success: false,
        message: 'Study material not found.',
      });
    }

    // Role check
    if (req.user.role === 'TEACHER') {
      const faculty = await Faculty.findOne({ userId: req.user.id });
      if (!faculty || material.facultyId.toString() !== faculty._id.toString()) {
        return res.status(403).json({
          success: false,
          message: 'You can only change the status of your own study materials.',
        });
      }
    }

    if (status) {
      if (!['ACTIVE', 'INACTIVE'].includes(status)) {
        return res.status(400).json({
          success: false,
          message: 'Status must be ACTIVE or INACTIVE.',
        });
      }
      material.status = status;
    }

    if (visibility) {
      if (!['PUBLISHED', 'DRAFT', 'ARCHIVED'].includes(visibility)) {
        return res.status(400).json({
          success: false,
          message: 'Visibility must be PUBLISHED, DRAFT, or ARCHIVED.',
        });
      }
      material.visibility = visibility;
    }

    await material.save();

    return res.status(200).json({
      success: true,
      message: 'Material status/visibility updated successfully.',
      material,
    });
  } catch (err) {
    console.error('[updateMaterialStatus error]:', err);
    return res.status(500).json({
      success: false,
      message: 'Internal server error while updating material status.',
    });
  }
}

/**
 * Deactivates study material (Soft delete).
 * DELETE /api/study-materials/:id
 */
async function deleteStudyMaterial(req, res) {
  try {
    const { id } = req.params;
    const material = await StudyMaterial.findById(id);

    if (!material) {
      return res.status(404).json({
        success: false,
        message: 'Study material not found.',
      });
    }

    if (req.user.role === 'TEACHER') {
      const faculty = await Faculty.findOne({ userId: req.user.id });
      if (!faculty || material.facultyId.toString() !== faculty._id.toString()) {
        return res.status(403).json({
          success: false,
          message: 'You can only deactivate your own study materials.',
        });
      }
    }

    // Soft delete / deactivation
    material.status = 'INACTIVE';
    material.visibility = 'ARCHIVED';
    await material.save();

    return res.status(200).json({
      success: true,
      message: `Study material "${material.title}" has been deactivated.`,
      material,
    });
  } catch (err) {
    console.error('[deleteStudyMaterial error]:', err);
    return res.status(500).json({
      success: false,
      message: 'Internal server error while deactivating material.',
    });
  }
}

/**
 * Student endpoint: Retrieves only published materials relevant to current student academic structure.
 * GET /api/students/me/materials
 */
async function getStudentMaterials(req, res) {
  try {
    const student = await Student.findOne({ userId: req.user.id });
    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student profile not found.',
      });
    }

    // Build academic matching query: Student -> Program -> Branch -> Academic Year -> Semester
    const query = {
      status: 'ACTIVE',
      visibility: 'PUBLISHED', // Students ONLY see PUBLISHED materials
    };

    if (student.programId) query.programId = student.programId;
    if (student.branchId) query.branchId = student.branchId;
    if (student.currentSemesterId) query.semesterId = student.currentSemesterId;
    if (student.academicYearId) query.academicYearId = student.academicYearId;

    if (req.query.subjectId) {
      query.subjectId = req.query.subjectId;
    }
    if (req.query.materialType) {
      query.materialType = req.query.materialType;
    }

    const materials = await StudyMaterial.find(query)
      .sort({ createdAt: -1 })
      .populate('subjectId', 'subjectCode subjectName credits type')
      .populate('facultyId', 'name facultyId email department branch')
      .populate('semesterId', 'semesterNumber')
      .populate('academicYearId', 'name');

    return res.status(200).json({
      success: true,
      count: materials.length,
      materials,
      studentAcademic: {
        semesterNumber: student.currentSemester,
        branch: student.branch,
        academicYear: student.academicYear,
      },
    });
  } catch (err) {
    console.error('[getStudentMaterials error]:', err);
    return res.status(500).json({
      success: false,
      message: 'Internal server error while fetching student study materials.',
    });
  }
}

/**
 * Controlled download & view endpoint with strict role authorization.
 * GET /api/study-materials/:id/download
 */
async function downloadMaterial(req, res) {
  try {
    const { id } = req.params;
    let material = null;

    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      material = await StudyMaterial.findById(id);
    } else {
      material = await StudyMaterial.findOne({
        $or: [{ materialId: id }, { storageReference: id }],
      });
    }

    if (!material) {
      return res.status(404).json({
        success: false,
        message: 'Study material not found.',
      });
    }

    // Check authorization:
    // 1. Owner can access any material
    if (req.user.role === 'OWNER') {
      // Authorized
    } else if (req.user.role === 'TEACHER') {
      const faculty = await Faculty.findOne({ userId: req.user.id });
      if (!faculty) {
        return res.status(403).json({ success: false, message: 'Faculty profile not found.' });
      }

      // Allowed if faculty uploaded it or faculty teaches that subject
      const isUploader = material.facultyId.toString() === faculty._id.toString();
      let teachesSubject = false;
      if (!isUploader) {
        const assignment = await TeachingAssignment.findOne({
          facultyId: faculty._id,
          subjectId: material.subjectId,
          status: 'ACTIVE',
        });
        teachesSubject = !!assignment;
      }

      if (!isUploader && !teachesSubject) {
        return res.status(403).json({
          success: false,
          message: 'Access denied: You are not authorized to download materials for this subject.',
        });
      }
    } else if (req.user.role === 'STUDENT') {
      const student = await Student.findOne({ userId: req.user.id });
      if (!student) {
        return res.status(403).json({ success: false, message: 'Student profile not found.' });
      }

      // Student can ONLY access PUBLISHED materials
      if (material.visibility !== 'PUBLISHED' || material.status !== 'ACTIVE') {
        return res.status(403).json({
          success: false,
          message: 'Access denied: This study material is not published.',
        });
      }

      // Check academic alignment
      if (student.programId && material.programId.toString() !== student.programId.toString()) {
        return res.status(403).json({ success: false, message: 'Access denied: Material is for a different program.' });
      }
      if (student.branchId && material.branchId.toString() !== student.branchId.toString()) {
        return res.status(403).json({ success: false, message: 'Access denied: Material is for a different branch.' });
      }
      if (student.currentSemesterId && material.semesterId.toString() !== student.currentSemesterId.toString()) {
        return res.status(403).json({ success: false, message: 'Access denied: Material is for a different semester.' });
      }
    } else {
      return res.status(403).json({ success: false, message: 'Unauthorized role.' });
    }

    // If external link, redirect safely
    if (material.materialType === 'LINK' || (material.fileUrl && !material.storageReference)) {
      return res.redirect(material.fileUrl);
    }

    // 1. If stored in Firebase Storage or Firebase is configured, stream from Cloud Storage
    if (material.storageProvider === 'firebase' || isFirebaseConfigured()) {
      const bucket = getStorageBucket();
      if (bucket) {
        const cloudPath = material.storagePath || `study-materials/${material.storageReference}`;
        const file = bucket.file(cloudPath);
        const [exists] = await file.exists();
        if (exists) {
          res.setHeader('Content-Type', material.mimeType || 'application/octet-stream');
          res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(material.fileName)}"`);
          return file.createReadStream().pipe(res);
        }
      }
    }

    // 2. Serve stored local file safely
    const filePath = getStorageFilePath(material.storageReference);
    if (!filePath) {
      // If file not physically on disk (e.g. preview stub), stream safe text or send 404
      return res.status(404).json({
        success: false,
        message: 'Physical file not found in storage repository.',
      });
    }

    res.setHeader('Content-Type', material.mimeType || 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(material.fileName)}"`);
    return res.download(filePath, material.fileName);
  } catch (err) {
    console.error('[downloadMaterial error]:', err);
    return res.status(500).json({
      success: false,
      message: 'Internal server error while serving file download.',
    });
  }
}

module.exports = {
  createStudyMaterial,
  getStudyMaterials,
  getFacultyMaterials,
  getMaterialById,
  updateStudyMaterial,
  updateMaterialStatus,
  deleteStudyMaterial,
  getStudentMaterials,
  downloadMaterial,
};
