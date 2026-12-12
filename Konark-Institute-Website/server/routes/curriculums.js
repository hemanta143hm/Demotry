const express = require('express');
const router = express.Router();

const authenticateToken = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/role');
const {
  createCurriculum,
  duplicateCurriculum,
  getCurriculums,
  getCurriculumById,
  updateCurriculum,
  updateCurriculumStatus,
  getCurriculumStats,
} = require('../controllers/curriculumController');

// All Curriculum endpoints require authentication
router.use(authenticateToken);

// Read endpoints
router.get('/stats', authorizeRoles('OWNER'), getCurriculumStats);
router.get('/', getCurriculums);
router.get('/:id', getCurriculumById);

// Owner-only mutating endpoints
router.post('/', authorizeRoles('OWNER'), createCurriculum);
router.post('/:id/duplicate', authorizeRoles('OWNER'), duplicateCurriculum);
router.put('/:id', authorizeRoles('OWNER'), updateCurriculum);
router.patch('/:id/status', authorizeRoles('OWNER'), updateCurriculumStatus);

module.exports = router;
