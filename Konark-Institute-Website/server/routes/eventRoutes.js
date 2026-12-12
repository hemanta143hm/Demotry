const express = require('express');
const router = express.Router();

const authenticateToken = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/role');
const eventController = require('../controllers/eventController');

/**
 * Konark Institute of Science and Technology (KIST)
 * Event Routes — Phase 15 Campus Life & Events
 */

// Events Catalog & Details
router.get('/', authenticateToken, eventController.getEvents);
router.get('/:id', authenticateToken, eventController.getEventById);
router.post('/', authenticateToken, authorizeRoles('OWNER'), eventController.createEvent);
router.put('/:id', authenticateToken, authorizeRoles('OWNER'), eventController.updateEvent);
router.patch('/:id/status', authenticateToken, authorizeRoles('OWNER'), eventController.updateEventStatus);

// Registrations
router.post('/register', authenticateToken, eventController.registerForEvent);
router.post('/:id/register', authenticateToken, eventController.registerForEvent);
router.get('/registrations/me', authenticateToken, eventController.getMyRegistrations);
router.get('/:id/registrations', authenticateToken, authorizeRoles('OWNER'), eventController.getEventRegistrations);
router.patch('/registrations/:id/cancel', authenticateToken, eventController.cancelRegistration);

// Statistics
router.get('/stats', authenticateToken, eventController.getStats);

module.exports = router;
