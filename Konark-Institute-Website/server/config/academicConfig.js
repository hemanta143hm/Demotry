/**
 * Konark Institute of Science and Technology (KIST)
 * Academic Configuration for Programs, Branches, and Semesters
 * BPUT Affiliated Engineering College
 */

const ACADEMIC_CONFIG = {
  PROGRAM: 'B.Tech',
  TOTAL_SEMESTERS: 8,
  BRANCHES: [
    'Computer Science and Engineering',
    'Electronics & Telecommunication Engineering',
    'Electrical Engineering',
    'Mechanical Engineering',
    'Civil Engineering',
    'Artificial Intelligence & Machine Learning',
  ],

  institution: {
    name: 'Konark Institute of Science and Technology',
    code: 'KIST',
    location: 'Jatni, Bhubaneswar, Odisha',
    affiliatingUniversity: 'Biju Patnaik University of Technology (BPUT)',
  },

  programs: [
    {
      code: 'BTECH',
      name: 'Bachelor of Technology (B.Tech)',
      shortName: 'B.Tech',
      durationYears: 4,
      totalSemesters: 8,
      branches: [
        {
          code: 'CSE',
          name: 'Computer Science and Engineering',
          shortName: 'CSE',
          department: 'Department of Computer Science & Engineering',
        },
        {
          code: 'ETC',
          name: 'Electronics & Telecommunication Engineering',
          shortName: 'ETC',
          department: 'Department of Electronics & Telecommunication',
        },
        {
          code: 'EE',
          name: 'Electrical Engineering',
          shortName: 'EE',
          department: 'Department of Electrical Engineering',
        },
        {
          code: 'ME',
          name: 'Mechanical Engineering',
          shortName: 'ME',
          department: 'Department of Mechanical Engineering',
        },
        {
          code: 'CE',
          name: 'Civil Engineering',
          shortName: 'CE',
          department: 'Department of Civil Engineering',
        },
        {
          code: 'AIML',
          name: 'Artificial Intelligence & Machine Learning',
          shortName: 'AI & ML',
          department: 'Department of Computer Science & Engineering',
        },
      ],
    },
  ],

  sections: ['A', 'B', 'C', 'D'],

  studentStatuses: [
    'ACTIVE',
    'INACTIVE',
    'SUSPENDED',
    'GRADUATED',
    'TRANSFERRED',
  ],

  /**
   * Helper to calculate academic year from semester for B.Tech
   * Semester 1, 2 -> Year 1
   * Semester 3, 4 -> Year 2
   * Semester 5, 6 -> Year 3
   * Semester 7, 8 -> Year 4
   */
  getYearFromSemester(semester) {
    const sem = parseInt(semester, 10);
    if (isNaN(sem) || sem < 1 || sem > 8) {
      return 1;
    }
    return Math.ceil(sem / 2);
  },

  /**
   * Helper to validate branch
   */
  isValidBranch(branchCodeOrName) {
    const target = (branchCodeOrName || '').toLowerCase().trim();
    return this.programs[0].branches.some(
      (b) =>
        b.code.toLowerCase() === target ||
        b.name.toLowerCase() === target ||
        b.shortName.toLowerCase() === target
    );
  },
};

module.exports = ACADEMIC_CONFIG;
