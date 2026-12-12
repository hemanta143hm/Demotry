const express = require('express');
const router = express.Router();

const authenticateToken = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/role');
const libraryController = require('../controllers/libraryController');

/**
 * Konark Institute of Science and Technology (KIST)
 * Library Routes — Phase 15 Library Management
 */

// Book Catalog
router.get('/books', authenticateToken, libraryController.getBooks);
router.get('/books/:id', authenticateToken, libraryController.getBookById);
router.post('/books', authenticateToken, authorizeRoles('OWNER'), libraryController.createBook);
router.put('/books/:id', authenticateToken, authorizeRoles('OWNER'), libraryController.updateBook);
router.patch('/books/:id/status', authenticateToken, authorizeRoles('OWNER'), libraryController.updateBookStatus);

// Transactions
router.post('/transactions/issue', authenticateToken, authorizeRoles('OWNER'), libraryController.issueBook);
router.get('/transactions', authenticateToken, authorizeRoles('OWNER'), libraryController.getAllTransactions);
router.get('/transactions/me', authenticateToken, libraryController.getMyTransactions);
router.patch('/transactions/:id/return', authenticateToken, authorizeRoles('OWNER'), libraryController.returnBook);
router.post('/transactions/:id/renew', authenticateToken, libraryController.renewBook);

// Statistics
router.get('/stats', authenticateToken, libraryController.getStats);

module.exports = router;
