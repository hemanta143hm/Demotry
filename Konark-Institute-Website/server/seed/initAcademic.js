const Program = require('../models/Program');
const Department = require('../models/Department');
const Branch = require('../models/Branch');
const AcademicYear = require('../models/AcademicYear');
const Semester = require('../models/Semester');
const Subject = require('../models/Subject');
const Curriculum = require('../models/Curriculum');
const Faculty = require('../models/Faculty');
const TeachingAssignment = require('../models/TeachingAssignment');
const { calculateYearFromSemester } = require('../utils/academicYearCalc');

/**
 * Konark Institute of Science and Technology (KIST)
 * Idempotent Academic Configuration Seed - Phase 4 & Phase 5
 * Safely initializes B.Tech Program, Departments, Branches, Academic Year,
 * Semesters 1-8, Core Subjects, and Baseline Curriculum without duplicating existing data.
 */
async function initAcademicStructure() {
  try {
    // 1. Initialize B.Tech Program
    let btech = await Program.findOne({
      $or: [{ programId: 'PROG-BTECH' }, { shortName: 'B.Tech' }, { name: 'Bachelor of Technology' }],
    });

    if (!btech) {
      btech = await Program.create({
        programId: 'PROG-BTECH',
        name: 'Bachelor of Technology',
        shortName: 'B.Tech',
        level: 'UNDERGRADUATE',
        durationYears: 4,
        totalSemesters: 8,
        university: 'Biju Patnaik University of Technology (BPUT)',
        description: 'Four-year undergraduate engineering degree affiliated with BPUT Odisha.',
        status: 'ACTIVE',
        createdBy: 'SYSTEM',
        updatedBy: 'SYSTEM',
      });
      console.log('[Academic Seed] Created Program: Bachelor of Technology (B.Tech)');
    }

    // 2. Initialize Departments
    const departmentsConfig = [
      {
        departmentId: 'DEPT-CSE',
        name: 'Department of Computer Science & Engineering',
        shortName: 'CSE',
        description: 'Department responsible for computing, software engineering, and AI/ML programs.',
      },
      {
        departmentId: 'DEPT-ETC',
        name: 'Department of Electronics & Telecommunication',
        shortName: 'ETC',
        description: 'Department of electronics, communication systems, and signal processing.',
      },
      {
        departmentId: 'DEPT-EE',
        name: 'Department of Electrical Engineering',
        shortName: 'EE',
        description: 'Department covering electrical circuits, power systems, and machines.',
      },
      {
        departmentId: 'DEPT-ME',
        name: 'Department of Mechanical Engineering',
        shortName: 'ME',
        description: 'Department of thermodynamics, mechanics, robotics, and manufacturing.',
      },
      {
        departmentId: 'DEPT-CE',
        name: 'Department of Civil Engineering',
        shortName: 'CE',
        description: 'Department of structural engineering, infrastructure, and surveying.',
      },
      {
        departmentId: 'DEPT-BSH',
        name: 'Department of Basic Science and Humanities',
        shortName: 'BSH',
        description: 'Department of foundational mathematics, physics, chemistry, and humanities.',
      },
    ];

    const departmentMap = {};

    for (const d of departmentsConfig) {
      let dept = await Department.findOne({
        $or: [{ departmentId: d.departmentId }, { shortName: d.shortName }, { name: d.name }],
      });

      if (!dept) {
        dept = await Department.create({
          departmentId: d.departmentId,
          name: d.name,
          shortName: d.shortName,
          description: d.description,
          programIds: [btech._id],
          status: 'ACTIVE',
          createdBy: 'SYSTEM',
          updatedBy: 'SYSTEM',
        });
        console.log(`[Academic Seed] Created Department: ${d.name} (${d.shortName})`);
      } else {
        if (!dept.programIds.some((pId) => pId.toString() === btech._id.toString())) {
          dept.programIds.push(btech._id);
          await dept.save();
        }
      }

      departmentMap[d.departmentId] = dept;
    }

    // 3. Initialize Branches under B.Tech
    const branchesConfig = [
      {
        branchId: 'BR-CSE',
        name: 'Computer Science and Engineering',
        shortName: 'CSE',
        code: 'CSE',
        deptId: 'DEPT-CSE',
        description: 'Core B.Tech in Computer Science and Engineering.',
      },
      {
        branchId: 'BR-ETC',
        name: 'Electronics & Telecommunication Engineering',
        shortName: 'ETC',
        code: 'ETC',
        deptId: 'DEPT-ETC',
        description: 'B.Tech in Electronics and Telecommunication Engineering.',
      },
      {
        branchId: 'BR-EE',
        name: 'Electrical Engineering',
        shortName: 'EE',
        code: 'EE',
        deptId: 'DEPT-EE',
        description: 'B.Tech in Electrical Engineering.',
      },
      {
        branchId: 'BR-ME',
        name: 'Mechanical Engineering',
        shortName: 'ME',
        code: 'ME',
        deptId: 'DEPT-ME',
        description: 'B.Tech in Mechanical Engineering.',
      },
      {
        branchId: 'BR-CE',
        name: 'Civil Engineering',
        shortName: 'CE',
        code: 'CE',
        deptId: 'DEPT-CE',
        description: 'B.Tech in Civil Engineering.',
      },
      {
        branchId: 'BR-AIML',
        name: 'Artificial Intelligence & Machine Learning',
        shortName: 'AI & ML',
        code: 'AIML',
        deptId: 'DEPT-CSE',
        description: 'Specialized B.Tech in Artificial Intelligence and Machine Learning.',
      },
    ];

    const branchMap = {};

    for (const b of branchesConfig) {
      const targetDept = departmentMap[b.deptId];
      if (!targetDept) continue;

      let branch = await Branch.findOne({
        $or: [
          { branchId: b.branchId },
          { programId: btech._id, code: b.code },
          { programId: btech._id, name: b.name },
        ],
      });

      if (!branch) {
        branch = await Branch.create({
          branchId: b.branchId,
          name: b.name,
          shortName: b.shortName,
          code: b.code,
          programId: btech._id,
          departmentId: targetDept._id,
          description: b.description,
          status: 'ACTIVE',
          createdBy: 'SYSTEM',
          updatedBy: 'SYSTEM',
        });
        console.log(`[Academic Seed] Created Branch: ${b.name} (${b.code})`);
      }
      branchMap[b.code] = branch;
    }

    // 4. Initialize Phase 5: Academic Year (2026-27)
    let currentAY = await AcademicYear.findOne({
      $or: [{ name: '2026-27' }, { academicYearId: 'AY-2026-27' }],
    });

    if (!currentAY) {
      currentAY = await AcademicYear.create({
        academicYearId: 'AY-2026-27',
        name: '2026-27',
        startDate: new Date('2026-07-01'),
        endDate: new Date('2027-06-30'),
        status: 'ACTIVE',
        isCurrent: true,
        createdBy: 'SYSTEM',
        updatedBy: 'SYSTEM',
      });
      console.log('[Academic Seed] Created Academic Year: 2026-27 (Current)');
    }

    // 5. Initialize B.Tech Semesters 1 to 8 (Mapping: Sem 1,2->Yr 1; 3,4->Yr 2; 5,6->Yr 3; 7,8->Yr 4)
    const cseBranch = branchMap['CSE'];
    const semesterMap = {};

    if (btech && cseBranch && currentAY) {
      for (let s = 1; s <= 8; s++) {
        const yearNumber = calculateYearFromSemester(s, btech);
        const semId = `SEM-BTECH-CSE-S${s}-2026-27`;

        let semDoc = await Semester.findOne({
          $or: [
            { semesterId: semId },
            {
              programId: btech._id,
              branchId: cseBranch._id,
              academicYearId: currentAY._id,
              semesterNumber: s,
            },
          ],
        });

        if (!semDoc) {
          semDoc = await Semester.create({
            semesterId: semId,
            programId: btech._id,
            branchId: cseBranch._id,
            academicYearId: currentAY._id,
            semesterNumber: s,
            semesterName: `Semester ${s}`,
            yearNumber,
            status: 'ACTIVE',
            createdBy: 'SYSTEM',
            updatedBy: 'SYSTEM',
          });
          console.log(`[Academic Seed] Created B.Tech CSE Semester ${s} (Year ${yearNumber})`);
        }
        semesterMap[s] = semDoc;
      }
    }

    // 6. Initialize Core Centralized Subjects (for B.Tech CSE Semester 5)
    const sem5Doc = semesterMap[5];
    const cseDept = departmentMap['DEPT-CSE'];
    const seededSubjectDocs = [];

    if (btech && cseBranch && currentAY && sem5Doc) {
      const coreSubjects = [
        {
          code: 'CS501',
          name: 'Operating Systems',
          type: 'THEORY',
          credits: 4,
          l: 3, t: 1, p: 0,
          desc: 'Process management, concurrency, memory management, and file systems.',
        },
        {
          code: 'CS502',
          name: 'Database Management Systems',
          type: 'THEORY',
          credits: 4,
          l: 3, t: 1, p: 0,
          desc: 'Relational model, SQL, normalization, transaction management, indexing.',
        },
        {
          code: 'CS503',
          name: 'Computer Networks',
          type: 'THEORY',
          credits: 3,
          l: 3, t: 0, p: 0,
          desc: 'OSI layers, TCP/IP, routing protocols, flow control, and network security.',
        },
        {
          code: 'CS504',
          name: 'Design & Analysis of Algorithms',
          type: 'THEORY',
          credits: 4,
          l: 3, t: 1, p: 0,
          desc: 'Divide and conquer, dynamic programming, greedy algorithms, and graph theory.',
        },
        {
          code: 'CS505',
          name: 'Operating Systems Lab',
          type: 'LAB',
          credits: 2,
          l: 0, t: 0, p: 3,
          desc: 'Practical Linux system calls, process creation, threads, IPC, and scheduling algorithms.',
        },
        {
          code: 'CS506',
          name: 'Database Systems Lab',
          type: 'LAB',
          credits: 2,
          l: 0, t: 0, p: 3,
          desc: 'Hands-on relational database design, SQL querying, triggers, and transactions.',
        },
      ];

      for (let i = 0; i < coreSubjects.length; i++) {
        const subDef = coreSubjects[i];
        const subId = `KIST-SUB-0000${i + 1}`;

        let subDoc = await Subject.findOne({
          $or: [
            { subjectId: subId },
            { branchId: cseBranch._id, subjectCode: subDef.code },
          ],
        });

        if (!subDoc) {
          subDoc = await Subject.create({
            subjectId: subId,
            subjectCode: subDef.code,
            subjectName: subDef.name,
            shortName: subDef.name.split(' ').map((w) => w[0]).join(''),
            programId: btech._id,
            departmentId: cseDept?._id,
            branchId: cseBranch._id,
            semesterId: sem5Doc._id,
            academicYearId: currentAY._id,
            subjectType: subDef.type,
            credits: subDef.credits,
            lectureHours: subDef.l,
            tutorialHours: subDef.t,
            practicalHours: subDef.p,
            totalHours: subDef.l + subDef.t + subDef.p,
            description: subDef.desc,
            status: 'ACTIVE',
            createdBy: 'SYSTEM',
            updatedBy: 'SYSTEM',
          });
          console.log(`[Academic Seed] Created Subject: ${subDef.name} (${subDef.code})`);
        }
        seededSubjectDocs.push(subDoc);
      }

      // 7. Initialize Curriculum for B.Tech CSE 2026-27 Semester 5 (Version 1)
      const currId = 'KIST-CURR-00001';
      let currDoc = await Curriculum.findOne({
        $or: [
          { curriculumId: currId },
          {
            programId: btech._id,
            branchId: cseBranch._id,
            academicYearId: currentAY._id,
            semesterId: sem5Doc._id,
            version: 1,
          },
        ],
      });

      if (!currDoc) {
        currDoc = await Curriculum.create({
          curriculumId: currId,
          programId: btech._id,
          branchId: cseBranch._id,
          academicYearId: currentAY._id,
          semesterId: sem5Doc._id,
          subjects: seededSubjectDocs.map((s) => s._id),
          version: 1,
          status: 'ACTIVE',
          createdBy: 'SYSTEM',
          updatedBy: 'SYSTEM',
        });
        console.log(`[Academic Seed] Created Curriculum: ${currId} (B.Tech CSE Sem 5, v1)`);
      }
    }

    // 8. Phase 7: Teaching Assignment Seeding for sample Faculty
    const sampleFaculty = await Faculty.findOne({
      $or: [{ email: 'teacher@kist.ac.in' }, { status: 'ACTIVE' }],
    });

    if (sampleFaculty && seededSubjectDocs.length > 0 && cseBranch && currentAY && sem5Doc) {
      const existingAssignment = await TeachingAssignment.findOne({ facultyId: sampleFaculty._id });
      if (!existingAssignment) {
        const primarySub = seededSubjectDocs[0];
        const secondarySub = seededSubjectDocs.length > 1 ? seededSubjectDocs[1] : seededSubjectDocs[0];

        await TeachingAssignment.create({
          assignmentId: 'KIST-TA-00001',
          facultyId: sampleFaculty._id,
          programId: btech._id,
          branchId: cseBranch._id,
          academicYearId: currentAY._id,
          semesterId: sem5Doc._id,
          subjectId: primarySub._id,
          section: 'A',
          component: primarySub.subjectType || 'THEORY',
          academicYear: currentAY.name || '2026-2027',
          status: 'ACTIVE',
          createdBy: 'SYSTEM',
          updatedBy: 'SYSTEM',
        });

        if (secondarySub._id.toString() !== primarySub._id.toString()) {
          await TeachingAssignment.create({
            assignmentId: 'KIST-TA-00002',
            facultyId: sampleFaculty._id,
            programId: btech._id,
            branchId: cseBranch._id,
            academicYearId: currentAY._id,
            semesterId: sem5Doc._id,
            subjectId: secondarySub._id,
            section: 'B',
            component: secondarySub.subjectType || 'THEORY',
            academicYear: currentAY.name || '2026-2027',
            status: 'ACTIVE',
            createdBy: 'SYSTEM',
            updatedBy: 'SYSTEM',
          });
        }
        console.log(`[Academic Seed] Seeded initial Phase 7 Teaching Assignments for Faculty ${sampleFaculty.name}`);
      }
    }

    console.log('[Academic Seed] Phase 4, 5 & 7 academic configuration verified successfully.');
    return { success: true };

  } catch (err) {
    console.error('[Academic Seed Error]', err.message);
    return { success: false, error: err.message };
  }
}

const DEFAULT_DEPARTMENTS = [
  { departmentId: 'DEPT-CSE', name: 'Department of Computer Science & Engineering', shortName: 'CSE' },
  { departmentId: 'DEPT-ETC', name: 'Department of Electronics & Telecommunication', shortName: 'ETC' },
  { departmentId: 'DEPT-EE', name: 'Department of Electrical Engineering', shortName: 'EE' },
  { departmentId: 'DEPT-ME', name: 'Department of Mechanical Engineering', shortName: 'ME' },
  { departmentId: 'DEPT-CE', name: 'Department of Civil Engineering', shortName: 'CE' },
  { departmentId: 'DEPT-BSH', name: 'Department of Basic Science and Humanities', shortName: 'BSH' },
];

const DEFAULT_BRANCHES = [
  { branchId: 'BR-CSE', name: 'Computer Science and Engineering', code: 'CSE' },
  { branchId: 'BR-ETC', name: 'Electronics & Telecommunication Engineering', code: 'ETC' },
  { branchId: 'BR-EE', name: 'Electrical Engineering', code: 'EE' },
  { branchId: 'BR-ME', name: 'Mechanical Engineering', code: 'ME' },
  { branchId: 'BR-CE', name: 'Civil Engineering', code: 'CE' },
  { branchId: 'BR-AIML', name: 'Artificial Intelligence & Machine Learning', code: 'AIML' },
];

initAcademicStructure.DEFAULT_DEPARTMENTS = DEFAULT_DEPARTMENTS;
initAcademicStructure.DEFAULT_BRANCHES = DEFAULT_BRANCHES;

module.exports = initAcademicStructure;
