const express = require('express');
const router = express.Router();

const authenticateToken = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/role');
const {
  createProgram,
  getPrograms,
  getProgramStats,
  getProgramById,
  updateProgram,
  updateProgramStatus,
} = require('../controllers/programController');

// All program endpoints require authentication
router.use(authenticateToken);

// Read endpoints
router.get('/stats', authorizeRoles('OWNER'), getProgramStats);
router.get('/', getPrograms);
router.get('/:id', getProgramById);

// Owner-only Management mutating endpoints
router.post('/', authorizeRoles('OWNER'), createProgram);
router.put('/:id', authorizeRoles('OWNER'), updateProgram);
router.patch('/:id/status', authorizeRoles('OWNER'), updateProgramStatus);

module.exports = router;
