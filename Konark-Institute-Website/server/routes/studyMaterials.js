const express = require('express');
const router = express.Router();

const authenticateToken = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/role');
const {
  createStudyMaterial,
  getStudyMaterials,
  getFacultyMaterials,
  getMaterialById,
  updateStudyMaterial,
  updateMaterialStatus,
  deleteStudyMaterial,
  getStudentMaterials,
  downloadMaterial,
} = require('../controllers/studyMaterialController');

// All study material routes require authentication
router.use(authenticateToken);

// Role-specific retrieval
router.get('/my', authorizeRoles('TEACHER'), getFacultyMaterials);
router.get('/student/me', authorizeRoles('STUDENT'), getStudentMaterials);

// Controlled download & view endpoint
router.get('/download/:id', downloadMaterial);
router.get('/:id/download', downloadMaterial);

// Owner list all materials
router.get('/', authorizeRoles('OWNER'), getStudyMaterials);

// Upload study material (Faculty or Owner)
router.post('/', authorizeRoles('OWNER', 'TEACHER'), createStudyMaterial);

// Single material details
router.get('/:id', getMaterialById);

// Update material metadata or status
router.put('/:id', authorizeRoles('OWNER', 'TEACHER'), updateStudyMaterial);
router.patch('/:id/status', authorizeRoles('OWNER', 'TEACHER'), updateMaterialStatus);
router.delete('/:id', authorizeRoles('OWNER', 'TEACHER'), deleteStudyMaterial);

module.exports = router;
