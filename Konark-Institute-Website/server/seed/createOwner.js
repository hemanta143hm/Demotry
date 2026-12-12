const path = require('path');
const dotenv = require('dotenv');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');

// Load environment variables from .env
dotenv.config({ path: path.join(__dirname, '../../.env') });

const connectDB = require('../config/db');
const User = require('../models/User');

/**
 * Seed script to safely create the initial Owner account
 */
const createInitialOwner = async () => {
  try {
    console.log('[Seed] Initializing KIST Portal Owner seed...');

    // 1. Connect to database
    await connectDB();

    // 2. Check if an Owner already exists
    const isResetRequested = process.argv.includes('--reset') || process.env.RESET_OWNER === 'true';
    const existingOwner = await User.findOne({ role: 'OWNER' });
    
    // 3. Obtain credentials from environment variables (safe defaults)
    const ownerName = process.env.OWNER_NAME || 'Hemanta Malik';
    const ownerEmail = (process.env.OWNER_EMAIL || 'malikhemanta297@gmail.com').toLowerCase().trim();
    const ownerPassword = process.env.OWNER_PASSWORD || 'KIST@Admin2026';
    const ownerUserId = process.env.OWNER_USER_ID || 'KIST-OWN-001';

    // 4. Hash password with bcryptjs (12 salt rounds for strong security)
    const salt = await bcrypt.genSalt(12);
    const passwordHash = await bcrypt.hash(ownerPassword, salt);

    if (existingOwner && !isResetRequested) {
      console.log(`[Seed] An Owner account already exists (${existingOwner.email}). Use --reset or npm run reset:owner to update credentials.`);
      await mongoose.connection.close();
      process.exit(0);
    }

    if (existingOwner && isResetRequested) {
      console.log(`[Seed] Resetting existing Owner account (${existingOwner.email}) with new credentials...`);
      existingOwner.email = ownerEmail;
      existingOwner.name = ownerName;
      existingOwner.passwordHash = passwordHash;
      existingOwner.status = 'ACTIVE';
      await existingOwner.save();

      console.log('[Seed] Successfully updated & reset Owner account:');
      console.log(`  - User ID : ${existingOwner.userId}`);
      console.log(`  - Name    : ${existingOwner.name}`);
      console.log(`  - Email   : ${existingOwner.email}`);
      console.log(`  - Role    : ${existingOwner.role}`);
      console.log(`  - Status  : ${existingOwner.status}`);
      console.log('[Seed] Password hash securely updated in database.');
      await mongoose.connection.close();
      process.exit(0);
    }

    // 5. Create Owner user document
    const owner = new User({
      userId: ownerUserId,
      name: ownerName,
      email: ownerEmail,
      passwordHash: passwordHash,
      role: 'OWNER',
      status: 'ACTIVE',
      profilePhoto: '',
    });

    await owner.save();

    console.log('[Seed] Successfully created initial KIST Owner account:');
    console.log(`  - User ID : ${owner.userId}`);
    console.log(`  - Name    : ${owner.name}`);
    console.log(`  - Email   : ${owner.email}`);
    console.log(`  - Role    : ${owner.role}`);
    console.log(`  - Status  : ${owner.status}`);
    console.log('[Seed] Password has been securely hashed and stored.');

    // Optional: Also check for seed teacher and student for testing Phase 1
    const seedDevUsers = process.env.SEED_DEV_USERS === 'true';
    if (seedDevUsers) {
      const teacherHash = await bcrypt.hash('Teacher@123', salt);
      const studentHash = await bcrypt.hash('Student@123', salt);

      const existingTeacher = await User.findOne({ role: 'TEACHER' });
      if (!existingTeacher) {
        await User.create({
          userId: 'KIST-TCH-001',
          name: 'Prof. Ramesh Mohanty',
          email: 'teacher@kist.ac.in',
          passwordHash: teacherHash,
          role: 'TEACHER',
          status: 'ACTIVE',
        });
        console.log('[Seed] Created dev teacher: teacher@kist.ac.in');
      }

      const existingStudent = await User.findOne({ role: 'STUDENT' });
      if (!existingStudent) {
        await User.create({
          userId: 'KIST-STU-001',
          name: 'Aakash Panda',
          email: 'student@kist.ac.in',
          passwordHash: studentHash,
          role: 'STUDENT',
          status: 'ACTIVE',
        });
        console.log('[Seed] Created dev student: student@kist.ac.in');
      }
    }

    await mongoose.connection.close();
    console.log('[Seed] Completed successfully. Database connection closed.');
    process.exit(0);
  } catch (error) {
    console.error(`[Seed Error] Failed to create initial owner: ${error.message}`);
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close();
    }
    process.exit(1);
  }
};

// Execute if run directly
if (require.main === module) {
  createInitialOwner();
}

module.exports = createInitialOwner;
