const express = require('express');
const router = express.Router();

const authenticateToken = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/role');
const {
  createDepartment,
  getDepartments,
  getDepartmentStats,
  getDepartmentById,
  updateDepartment,
  updateDepartmentStatus,
} = require('../controllers/departmentController');

// All department endpoints require authentication
router.use(authenticateToken);

// Read endpoints
router.get('/stats', authorizeRoles('OWNER'), getDepartmentStats);
router.get('/', getDepartments);
router.get('/:id', getDepartmentById);

// Owner-only Management mutating endpoints
router.post('/', authorizeRoles('OWNER'), createDepartment);
router.put('/:id', authorizeRoles('OWNER'), updateDepartment);
router.patch('/:id/status', authorizeRoles('OWNER'), updateDepartmentStatus);

module.exports = router;
