/**
 * Konark Institute of Science and Technology (KIST)
 * Student Self-Profile Validator - Phase 6
 * Enforces strict boundary between student-editable contact info and official academic data
 */

const ALLOWED_STUDENT_UPDATE_FIELDS = [
  'phone',
  'alternatePhone',
  'address',
  'city',
  'district',
  'state',
  'pincode',
  'guardianPhone',
  'guardianEmail',
  'guardianOccupation',
  'bloodGroup',
  'profilePhoto',
];

const FORBIDDEN_STUDENT_FIELDS = [
  'studentId',
  'userId',
  'admissionNumber',
  'rollNumber',
  'universityRegistrationNumber',
  'program',
  'programId',
  'department',
  'departmentId',
  'branch',
  'branchId',
  'academicYearId',
  'semesterId',
  'currentYear',
  'currentSemester',
  'batch',
  'admissionYear',
  'admissionDate',
  'section',
  'university',
  'status',
  'studentStatus',
  'role',
  'email',
];

/**
 * Validates and sanitizes payload for PUT /api/students/me
 */
const validateStudentProfileUpdate = (data) => {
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

  // 3. Guardian Phone
  if (data.guardianPhone !== undefined) {
    const phoneRegex = /^[0-9+\-\s]{10,15}$/;
    const cleanGuardPhone = data.guardianPhone.trim().replace(/\s+/g, '');
    if (cleanGuardPhone && !phoneRegex.test(cleanGuardPhone)) {
      errors.push('Guardian phone must be a valid 10-15 digit number.');
    } else {
      sanitized.guardianPhone = data.guardianPhone.trim();
    }
  }

  // 4. Guardian Email
  if (data.guardianEmail !== undefined) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const cleanGuardEmail = data.guardianEmail.trim();
    if (cleanGuardEmail && !emailRegex.test(cleanGuardEmail)) {
      errors.push('Please provide a valid guardian email address.');
    } else {
      sanitized.guardianEmail = cleanGuardEmail.toLowerCase();
    }
  }

  // 5. PIN Code
  if (data.pincode !== undefined) {
    const pinRegex = /^[0-9]{6}$/;
    const cleanPin = data.pincode.toString().trim();
    if (cleanPin && !pinRegex.test(cleanPin)) {
      errors.push('PIN code must be a 6-digit number.');
    } else {
      sanitized.pincode = cleanPin;
    }
  }

  // 6. Address, City, District, State
  if (data.address !== undefined) sanitized.address = String(data.address).trim();
  if (data.city !== undefined) sanitized.city = String(data.city).trim();
  if (data.district !== undefined) sanitized.district = String(data.district).trim();
  if (data.state !== undefined) sanitized.state = String(data.state).trim();
  if (data.guardianOccupation !== undefined) sanitized.guardianOccupation = String(data.guardianOccupation).trim();
  if (data.bloodGroup !== undefined) sanitized.bloodGroup = String(data.bloodGroup).trim();

  // 7. Profile Photo
  if (data.profilePhoto !== undefined) {
    const photo = String(data.profilePhoto).trim();
    // Validate length or format: safe image URL or data URL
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

/**
 * Computes profile completion score and identified missing profile fields
 */
const calculateProfileCompletion = (student) => {
  if (!student) return { percentage: 0, isComplete: false, missingFields: [] };

  const fieldWeights = [
    { field: 'name', label: 'Full Name' },
    { field: 'email', label: 'Email Address' },
    { field: 'phone', label: 'Contact Phone' },
    { field: 'alternatePhone', label: 'Alternate Phone' },
    { field: 'dateOfBirth', label: 'Date of Birth' },
    { field: 'gender', label: 'Gender' },
    { field: 'bloodGroup', label: 'Blood Group' },
    { field: 'address', label: 'Residential Address' },
    { field: 'city', label: 'City' },
    { field: 'district', label: 'District' },
    { field: 'state', label: 'State' },
    { field: 'pincode', label: 'PIN Code' },
    { field: 'fatherName', label: "Father's Name" },
    { field: 'motherName', label: "Mother's Name" },
    { field: 'guardianPhone', label: 'Guardian Phone' },
    { field: 'guardianEmail', label: 'Guardian Email' },
    { field: 'profilePhoto', label: 'Profile Photo' },
  ];

  const missingFields = [];
  let filledCount = 0;

  for (const item of fieldWeights) {
    const val = student[item.field];
    if (val && String(val).trim().length > 0) {
      filledCount++;
    } else {
      missingFields.push(item.label);
    }
  }

  const percentage = Math.round((filledCount / fieldWeights.length) * 100);

  return {
    percentage,
    isComplete: missingFields.length === 0,
    missingFields,
  };
};

module.exports = {
  ALLOWED_STUDENT_UPDATE_FIELDS,
  FORBIDDEN_STUDENT_FIELDS,
  validateStudentProfileUpdate,
  calculateProfileCompletion,
};
