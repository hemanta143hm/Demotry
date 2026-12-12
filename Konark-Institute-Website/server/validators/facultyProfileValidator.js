/**
 * Konark Institute of Science and Technology (KIST)
 * Faculty Self-Profile Validator - Phase 7
 * Strictly restricts faculty self-updates to personal contact details.
 * Prevents faculty from altering academic assignments, designations, or credentials.
 */

const ALLOWED_FACULTY_UPDATE_FIELDS = [
  'phone',
  'alternatePhone',
  'address',
  'city',
  'district',
  'state',
  'pincode',
  'bloodGroup',
  'profilePhoto',
  'nationality',
];

const FORBIDDEN_FACULTY_FIELDS = [
  'facultyId',
  'employeeId',
  'email',
  'name',
  'designation',
  'department',
  'departmentId',
  'branch',
  'branchId',
  'programId',
  'semesterId',
  'qualification',
  'specialization',
  'experience',
  'previousInstitution',
  'joiningDate',
  'employmentType',
  'facultyType',
  'teachingPrograms',
  'teachingBranches',
  'academicYear',
  'assignedSubjects',
  'assignedClasses',
  'status',
  'role',
  'userId',
  'createdBy',
  'updatedBy',
  'passwordHash',
];

/**
 * Validates and sanitizes payload for PUT /api/faculty/me
 */
const validateFacultyProfileUpdate = (data) => {
  const errors = [];
  const sanitized = {};

  if (!data || typeof data !== 'object') {
    return {
      isValid: false,
      errors: ['Invalid update payload provided.'],
      sanitized: {},
    };
  }

  // 1. Mobile Phone (optional in update, but if provided must be valid 10-15 digits)
  if (data.phone !== undefined) {
    const phoneRegex = /^[0-9+\-\s]{10,15}$/;
    if (!data.phone || !phoneRegex.test(data.phone.trim().replace(/\s+/g, ''))) {
      errors.push('Mobile number must be a valid 10-15 digit number.');
    } else {
      sanitized.phone = data.phone.trim();
    }
  }

  // 2. Alternate Phone
  if (data.alternatePhone !== undefined) {
    const phoneRegex = /^[0-9+\-\s]{10,15}$/;
    const cleanAlt = data.alternatePhone.trim().replace(/\s+/g, '');
    if (cleanAlt && !phoneRegex.test(cleanAlt)) {
      errors.push('Alternate phone must be a valid 10-15 digit number.');
    } else {
      sanitized.alternatePhone = data.alternatePhone.trim();
    }
  }

  // 3. PIN Code
  if (data.pincode !== undefined) {
    const pinRegex = /^[0-9]{6}$/;
    const cleanPin = data.pincode.toString().trim();
    if (cleanPin && !pinRegex.test(cleanPin)) {
      errors.push('PIN code must be a 6-digit number.');
    } else {
      sanitized.pincode = cleanPin;
    }
  }

  // 4. Address, City, District, State
  if (data.address !== undefined) sanitized.address = String(data.address).trim();
  if (data.city !== undefined) sanitized.city = String(data.city).trim();
  if (data.district !== undefined) sanitized.district = String(data.district).trim();
  if (data.state !== undefined) sanitized.state = String(data.state).trim();
  if (data.bloodGroup !== undefined) sanitized.bloodGroup = String(data.bloodGroup).trim();
  if (data.nationality !== undefined) sanitized.nationality = String(data.nationality).trim();

  // 5. Profile Photo
  if (data.profilePhoto !== undefined) {
    const photo = String(data.profilePhoto).trim();
    if (photo && !photo.startsWith('http://') && !photo.startsWith('https://') && !photo.startsWith('data:image/')) {
      errors.push('Profile photo must be a valid URL or image data.');
    } else {
      sanitized.profilePhoto = photo;
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
    sanitized,
  };
};

module.exports = {
  ALLOWED_FACULTY_UPDATE_FIELDS,
  FORBIDDEN_FACULTY_FIELDS,
  validateFacultyProfileUpdate,
};
