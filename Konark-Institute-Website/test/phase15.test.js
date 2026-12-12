/**
 * Konark Institute of Science and Technology (KIST)
 * Phase 15 Comprehensive Test Suite
 * Student Services & Campus Life
 * - Part A: Library Management System
 * - Part B: Training & Placement Cell
 * - Part C: Scholarships & Financial Aid
 * - Part D: Campus Life & Events
 */

const assert = require('assert');
const path = require('path');
const fs = require('fs');

function pass(msg) {
  console.log(`  ✓ [PASS] ${msg}`);
}

async function runTests() {
  console.log('===========================================================');
  console.log('  KIST DIGITAL COLLEGE PORTAL — PHASE 15 TEST SUITE');
  console.log('  Student Services & Campus Life (Complete System)');
  console.log('===========================================================');

  let passedCount = 0;

  try {
    // 1. Verify Library Models
    const LibraryBook = require('../server/models/LibraryBook');
    const LibraryTransaction = require('../server/models/LibraryTransaction');
    assert(LibraryBook, 'LibraryBook model must load');
    assert(LibraryTransaction, 'LibraryTransaction model must load');
    assert(typeof LibraryBook.generateBookId === 'function', 'generateBookId must be defined');
    assert(typeof LibraryTransaction.generateTransactionId === 'function', 'generateTransactionId must be defined');
    pass('1. LibraryBook and LibraryTransaction Mongoose models verified');
    passedCount++;

    // 2. Verify Placement Models
    const PlacementDrive = require('../server/models/PlacementDrive');
    const PlacementApplication = require('../server/models/PlacementApplication');
    assert(PlacementDrive, 'PlacementDrive model must load');
    assert(PlacementApplication, 'PlacementApplication model must load');
    assert(typeof PlacementDrive.generateDriveId === 'function', 'generateDriveId must be defined');
    assert(typeof PlacementApplication.generateApplicationId === 'function', 'generateApplicationId must be defined');
    pass('2. PlacementDrive and PlacementApplication Mongoose models verified');
    passedCount++;

    // 3. Verify Scholarship Models
    const Scholarship = require('../server/models/Scholarship');
    const ScholarshipApplication = require('../server/models/ScholarshipApplication');
    assert(Scholarship, 'Scholarship model must load');
    assert(ScholarshipApplication, 'ScholarshipApplication model must load');
    assert(typeof Scholarship.generateScholarshipId === 'function', 'generateScholarshipId must be defined');
    assert(typeof ScholarshipApplication.generateApplicationId === 'function', 'generateApplicationId must be defined');
    pass('3. Scholarship and ScholarshipApplication Mongoose models verified');
    passedCount++;

    // 4. Verify Campus Event Models
    const CampusEvent = require('../server/models/CampusEvent');
    const EventRegistration = require('../server/models/EventRegistration');
    assert(CampusEvent, 'CampusEvent model must load');
    assert(EventRegistration, 'EventRegistration model must load');
    assert(typeof CampusEvent.generateEventId === 'function', 'generateEventId must be defined');
    assert(typeof EventRegistration.generateRegistrationId === 'function', 'generateRegistrationId must be defined');
    pass('4. CampusEvent and EventRegistration Mongoose models verified');
    passedCount++;

    // 5. Verify Library Configuration & Loan Rules
    const libraryConfig = require('../server/config/libraryConfig');
    assert(libraryConfig.LOAN_RULES, 'LOAN_RULES must be defined');
    assert(libraryConfig.LOAN_RULES.STUDENT.maxBooks === 3, 'Student loan rule must allow 3 books');
    assert(libraryConfig.LOAN_RULES.FACULTY.maxBooks === 5, 'Faculty loan rule must allow 5 books');
    assert(typeof libraryConfig.calculateFine === 'function', 'calculateFine function must exist');
    pass('5. Library configuration and loan rules verified');
    passedCount++;

    // 6. Verify Controllers
    const libraryController = require('../server/controllers/libraryController');
    const placementController = require('../server/controllers/placementController');
    const scholarshipController = require('../server/controllers/scholarshipController');
    const eventController = require('../server/controllers/eventController');
    assert(typeof libraryController.issueBook === 'function', 'libraryController.issueBook must exist');
    assert(typeof libraryController.returnBook === 'function', 'libraryController.returnBook must exist');
    assert(typeof placementController.applyForDrive === 'function', 'placementController.applyForDrive must exist');
    assert(typeof scholarshipController.applyForScholarship === 'function', 'scholarshipController.applyForScholarship must exist');
    assert(typeof eventController.registerForEvent === 'function', 'eventController.registerForEvent must exist');
    pass('6. All Phase 15 Controllers verified');
    passedCount++;

    // 7. Verify Notification System Integration
    const Notification = require('../server/models/Notification');
    const notifTypes = Notification.schema.path('notificationType').enumValues;
    assert(notifTypes.includes('LIBRARY'), 'Notification types must include LIBRARY');
    assert(notifTypes.includes('PLACEMENT'), 'Notification types must include PLACEMENT');
    assert(notifTypes.includes('SCHOLARSHIP'), 'Notification types must include SCHOLARSHIP');
    assert(notifTypes.includes('EVENT'), 'Notification types must include EVENT');
    pass('7. Phase 15 Notification types (LIBRARY, PLACEMENT, SCHOLARSHIP, EVENT) verified');
    passedCount++;

    // 8. Verify Route Mounting in server/app.js
    const appSource = fs.readFileSync(path.join(__dirname, '../server/app.js'), 'utf-8');
    assert(appSource.includes("app.use('/api/library', libraryRoutes)"), 'server/app.js must mount /api/library');
    assert(appSource.includes("app.use('/api/placements', placementRoutes)"), 'server/app.js must mount /api/placements');
    assert(appSource.includes("app.use('/api/scholarships', scholarshipRoutes)"), 'server/app.js must mount /api/scholarships');
    assert(appSource.includes("app.use('/api/events', eventRoutes)"), 'server/app.js must mount /api/events');
    pass('8. Route mounting in server/app.js verified');
    passedCount++;

    // 9. Verify Owner UI Pages
    const ownerPages = [
      'owner/library.html',
      'owner/add-book.html',
      'owner/placement.html',
      'owner/scholarship.html',
      'owner/events.html',
    ];
    for (const page of ownerPages) {
      const fullPath = path.join(__dirname, '..', page);
      assert(fs.existsSync(fullPath), `${page} must exist`);
      const content = fs.readFileSync(fullPath, 'utf-8');
      assert(content.includes('api.js'), `${page} must include api.js`);
      assert(content.includes('auth.js'), `${page} must include auth.js`);
    }
    pass('9. All Owner UI pages verified');
    passedCount++;

    // 10. Verify Student UI Pages
    const studentPages = [
      'student/library.html',
      'student/placement.html',
      'student/scholarship.html',
      'student/events.html',
    ];
    for (const page of studentPages) {
      const fullPath = path.join(__dirname, '..', page);
      assert(fs.existsSync(fullPath), `${page} must exist`);
      const content = fs.readFileSync(fullPath, 'utf-8');
      assert(content.includes('api.js'), `${page} must include api.js`);
      assert(content.includes('auth.js'), `${page} must include auth.js`);
    }
    pass('10. All Student UI pages verified');
    passedCount++;

    // 11. Verify Faculty UI Pages
    const facultyPages = [
      'teacher/library.html',
      'teacher/events.html',
    ];
    for (const page of facultyPages) {
      const fullPath = path.join(__dirname, '..', page);
      assert(fs.existsSync(fullPath), `${page} must exist`);
      const content = fs.readFileSync(fullPath, 'utf-8');
      assert(content.includes('api.js'), `${page} must include api.js`);
      assert(content.includes('auth.js'), `${page} must include auth.js`);
    }
    pass('11. All Faculty UI pages verified');
    passedCount++;

    // 12. Verify Dashboard Integration
    const ownerDash = fs.readFileSync(path.join(__dirname, '../owner/dashboard.html'), 'utf-8');
    const studentDash = fs.readFileSync(path.join(__dirname, '../student/dashboard.html'), 'utf-8');
    const teacherDash = fs.readFileSync(path.join(__dirname, '../teacher/dashboard.html'), 'utf-8');
    assert(ownerDash.includes('library.html') && ownerDash.includes('placement.html'), 'Owner dashboard must link to Phase 15');
    assert(studentDash.includes('library.html') && studentDash.includes('placement.html'), 'Student dashboard must link to Phase 15');
    assert(teacherDash.includes('library.html') && teacherDash.includes('events.html'), 'Faculty dashboard must link to Phase 15');
    pass('12. Dashboard navigation links in Owner, Student, and Faculty portals verified');
    passedCount++;

    console.log('\n-----------------------------------------------------------');
    console.log(`  PHASE 15 TEST RESULT: ALL ${passedCount} CHECKS PASSED`);
    console.log('-----------------------------------------------------------');
    process.exit(0);
  } catch (err) {
    console.error('\n❌ [FAIL] Phase 15 Test Failed:', err.message);
    console.error(err.stack);
    process.exit(1);
  }
}

runTests();
