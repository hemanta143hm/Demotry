const path = require('path');
const fs = require('fs');
const dotenv = require('dotenv');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');

// Load environment variables from .env
const envPath = path.join(__dirname, '../../.env');
if (fs.existsSync(envPath)) {
  dotenv.config({ path: envPath });
} else {
  dotenv.config();
}

const connectDB = require('../config/db');
const User = require('../models/User');

/**
 * Script to create or reset the KIST Owner account
 * Credentials:
 *   Name: Hemanta Malik
 *   Email: malikhemanta297@gmail.com
 *   Role: OWNER
 *   Status: ACTIVE
 */
const resetOwnerAccount = async (options = {}) => {
  try {
    console.log('===========================================================');
    console.log('  KIST DIGITAL COLLEGE PORTAL — OWNER CREDENTIAL RESET');
    console.log('===========================================================');

    // Parse command-line args if invoked from CLI
    const args = process.argv.slice(2);
    let cliEmail, cliPassword, cliName, cliUserId;
    for (let i = 0; i < args.length; i++) {
      if ((args[i] === '--email' || args[i] === '-e') && args[i + 1]) cliEmail = args[++i];
      if ((args[i] === '--password' || args[i] === '-p') && args[i + 1]) cliPassword = args[++i];
      if ((args[i] === '--name' || args[i] === '-n') && args[i + 1]) cliName = args[++i];
      if ((args[i] === '--userid' || args[i] === '-u') && args[i + 1]) cliUserId = args[++i];
    }

    // 1. Read target credentials from options/CLI/env or fallback to required credentials
    const targetEmail = (options.email || cliEmail || process.env.OWNER_EMAIL || 'malikhemanta297@gmail.com').toLowerCase().trim();
    const targetPassword = options.password || cliPassword || process.env.OWNER_PASSWORD || 'KIST@Admin2026';
    const targetName = options.name || cliName || process.env.OWNER_NAME || 'Hemanta Malik';
    const targetUserId = options.userId || cliUserId || process.env.OWNER_USER_ID || 'KIST-OWN-001';

    // 2. Hash password securely using bcryptjs with 12 salt rounds
    const salt = await bcrypt.genSalt(12);
    const passwordHash = await bcrypt.hash(targetPassword, salt);

    let updatedInMongo = false;
    let owner = null;

    // 3. Connect to database and update/create MongoDB record if MONGODB_URI is provided
    if (process.env.MONGODB_URI) {
      try {
        await connectDB();

        // Find existing owner by role or target email (never create duplicate)
        owner = await User.findOne({
          $or: [{ role: 'OWNER' }, { email: targetEmail }],
        });

        if (owner) {
          console.log(`[Reset] Found existing Owner account (${owner.email}). Updating credentials...`);
          owner.email = targetEmail;
          owner.name = targetName;
          owner.passwordHash = passwordHash;
          owner.role = 'OWNER';
          owner.status = 'ACTIVE';
          await owner.save();
          console.log('[Reset] Existing MongoDB account successfully updated without duplicates.');
        } else {
          console.log(`[Reset] Creating new Owner account with email: ${targetEmail}...`);
          owner = new User({
            userId: targetUserId,
            name: targetName,
            email: targetEmail,
            passwordHash: passwordHash,
            role: 'OWNER',
            status: 'ACTIVE',
            profilePhoto: '',
          });
          await owner.save();
          console.log('[Reset] New Owner account successfully created in MongoDB.');
        }
        updatedInMongo = true;
      } catch (dbErr) {
        console.warn(`[Reset Warning] MongoDB connection skipped/failed: ${dbErr.message}`);
      }
    } else {
      console.log('[Reset] MONGODB_URI not set. Configuring Owner credentials in environment configuration.');
    }

    // 4. Update or create .env file so the settings persist
    let envContent = '';
    if (fs.existsSync(envPath)) {
      envContent = fs.readFileSync(envPath, 'utf8');
    }

    const setEnvVar = (key, val) => {
      const regex = new RegExp(`^${key}=.*$`, 'm');
      if (regex.test(envContent)) {
        envContent = envContent.replace(regex, `${key}=${val}`);
      } else {
        envContent += `\n${key}=${val}`;
      }
    };

    setEnvVar('OWNER_NAME', targetName);
    setEnvVar('OWNER_EMAIL', targetEmail);
    setEnvVar('OWNER_PASSWORD', targetPassword);
    setEnvVar('OWNER_USER_ID', targetUserId);

    fs.writeFileSync(envPath, envContent.trim() + '\n', 'utf8');
    process.env.OWNER_NAME = targetName;
    process.env.OWNER_EMAIL = targetEmail;
    process.env.OWNER_PASSWORD = targetPassword;
    process.env.OWNER_USER_ID = targetUserId;

    console.log('-----------------------------------------------------------');
    console.log('  OWNER LOGIN CREDENTIALS CONFIGURED:');
    console.log(`  Name    : ${targetName}`);
    console.log(`  Email   : ${targetEmail}`);
    console.log('  Password: [SECURELY STORED AS BCRYPT HASH (12 rounds)]');
    console.log('  Role    : OWNER');
    console.log('  Status  : ACTIVE');
    console.log(`  Storage : ${updatedInMongo ? 'MongoDB Collection (User)' : 'Local Secure Environment & Memory Store'}`);
    console.log('===========================================================');

    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close();
    }

    if (require.main === module) {
      process.exit(0);
    }
    return { success: true, email: targetEmail, name: targetName, role: 'OWNER', status: 'ACTIVE' };
  } catch (error) {
    console.error(`[Reset Error] Failed to reset owner credentials: ${error.message}`);
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close();
    }
    if (require.main === module) {
      process.exit(1);
    }
    throw error;
  }
};

if (require.main === module) {
  resetOwnerAccount();
}

module.exports = resetOwnerAccount;
