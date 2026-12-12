const mongoose = require('mongoose');

/**
 * Connect to MongoDB database (supports MongoDB Atlas and local instance)
 * Handles connection, error events, autoIndex, and safe logging without credential exposure
 */
const connectDB = async () => {
  const mongoUri = process.env.MONGODB_URI;

  if (!mongoUri) {
    const err = new Error('MONGODB_URI environment variable is not defined');
    console.error('[Database Configuration Error]', err.message);
    throw err;
  }

  // Ensure connection listeners are attached once
  if (mongoose.connection.listenerCount('error') === 0) {
    mongoose.connection.on('error', (err) => {
      const safeMsg = (err.message || '').replace(/\/\/[^@]+@/, '//***:***@');
      console.error('[Database Error] Runtime connection error:', safeMsg);
    });

    mongoose.connection.on('disconnected', () => {
      console.warn('[Database Warning] MongoDB connection disconnected.');
    });

    mongoose.connection.on('reconnected', () => {
      console.log('[Database] MongoDB reconnected successfully.');
    });
  }

  try {
    const conn = await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 5000,
      autoIndex: process.env.NODE_ENV !== 'production',
    });

    console.log(`[Database] MongoDB Connected successfully: ${conn.connection.host}/${conn.connection.name}`);
    return conn;
  } catch (error) {
    const safeMsg = (error.message || '').replace(/\/\/[^@]+@/, '//***:***@');
    console.error(`[Database] MongoDB Connection Error: ${safeMsg}`);
    // Do not pretend DB is working; let caller handle failure or exit in standalone
    throw error;
  }
};

module.exports = connectDB;
