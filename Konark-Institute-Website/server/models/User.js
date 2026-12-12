const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    userId: {
      type: String,
      required: [true, 'User ID is required'],
      unique: true,
      trim: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
        'Please provide a valid email address',
      ],
      index: true,
    },
    passwordHash: {
      type: String,
      required: [true, 'Password hash is required'],
      select: false, // Hidden by default from queries
    },
    role: {
      type: String,
      enum: {
        values: ['STUDENT', 'TEACHER', 'OWNER'],
        message: '{VALUE} is not a valid portal role',
      },
      required: [true, 'Role is required'],
      index: true,
    },
    status: {
      type: String,
      enum: {
        values: ['ACTIVE', 'INACTIVE', 'SUSPENDED', 'GRADUATED', 'TRANSFERRED', 'RETIRED', 'RESIGNED'],
        message: '{VALUE} is not a valid user status',
      },
      default: 'ACTIVE',
      index: true,
    },
    profilePhoto: {
      type: String,
      default: '',
    },
    lastLogin: {
      type: Date,
      default: null,
    },
    passwordChangedAt: {
      type: Date,
      default: null,
    },
    mustChangePassword: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true, // Automatically manages createdAt and updatedAt
  }
);

/**
 * Compare candidate password with the stored password hash
 */
userSchema.methods.comparePassword = async function (candidatePassword) {
  if (!this.passwordHash) {
    throw new Error('Password hash not loaded');
  }
  return bcrypt.compare(candidatePassword, this.passwordHash);
};

/**
 * Transform schema to safe object without sensitive data
 */
userSchema.methods.toSafeObject = function () {
  return {
    id: this._id,
    userId: this.userId,
    name: this.name,
    email: this.email,
    role: this.role,
    status: this.status,
    profilePhoto: this.profilePhoto,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
    lastLogin: this.lastLogin,
    passwordChangedAt: this.passwordChangedAt,
    mustChangePassword: !!this.mustChangePassword,
  };
};

module.exports = mongoose.model('User', userSchema);
