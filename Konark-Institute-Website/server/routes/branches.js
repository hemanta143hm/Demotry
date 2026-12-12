const express = require('express');
const router = express.Router();

const authenticateToken = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/role');
const {
  createBranch,
  getBranches,
  getBranchStats,
  getBranchById,
  updateBranch,
  updateBranchStatus,
} = require('../controllers/branchController');

// All branch endpoints require authentication
router.use(authenticateToken);

// Read endpoints
router.get('/stats', authorizeRoles('OWNER'), getBranchStats);
router.get('/', getBranches);
router.get('/:id', getBranchById);

// Owner-only Management mutating endpoints
router.post('/', authorizeRoles('OWNER'), createBranch);
router.put('/:id', authorizeRoles('OWNER'), updateBranch);
router.patch('/:id/status', authorizeRoles('OWNER'), updateBranchStatus);

module.exports = router;
