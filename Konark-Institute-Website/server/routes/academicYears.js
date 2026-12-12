const express = require('express');
const router = express.Router();

const authenticateToken = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/role');
const {
  createAcademicYear,
  getAcademicYears,
  getAcademicYearById,
  updateAcademicYear,
  updateAcademicYearStatus,
  setCurrentAcademicYear,
  getAcademicYearStats,
} = require('../controllers/academicYearController');

// All Academic Year endpoints require authentication
router.use(authenticateToken);

// Read endpoints
router.get('/stats', authorizeRoles('OWNER'), getAcademicYearStats);
router.get('/', getAcademicYears);
router.get('/:id', getAcademicYearById);

// Owner-only mutating endpoints
router.post('/', authorizeRoles('OWNER'), createAcademicYear);
router.put('/:id', authorizeRoles('OWNER'), updateAcademicYear);
router.patch('/:id/status', authorizeRoles('OWNER'), updateAcademicYearStatus);
router.patch('/:id/current', authorizeRoles('OWNER'), setCurrentAcademicYear);

module.exports = router;
