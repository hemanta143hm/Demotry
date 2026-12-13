import fs from 'node:fs';
import assert from 'node:assert/strict';

const worker = fs.readFileSync('src/index.js', 'utf8');
const schema = fs.readFileSync('migrations/0007_normalized_model_schema.sql', 'utf8');
const routeStart = worker.indexOf("if (path === '/api/students/me/subjects')");
const routeEnd = worker.indexOf("if(path==='/api/students/me/backlogs'", routeStart);
assert(routeStart >= 0, 'Student curriculum subjects route is missing');
assert(routeEnd > routeStart, 'Student curriculum route block is not closed before backlog routes');
const route = worker.slice(routeStart, routeEnd);

for (const fragment of [
  "verifyAuthToken(request.headers.get('Authorization'), env)",
  "u.role !== 'STUDENT'",
  'd1_student st',
  'd1_program p',
  'd1_branch br',
  'd1_academic_year ay',
  'd1_semester sem',
  'd1_subject',
  'd1_curriculum',
  'academicContext:',
  'subjectCode',
  'subjectName',
  'lectureHours',
  'tutorialHours',
  'practicalHours',
  'curriculumVersion'
]) assert(route.includes(fragment), `Missing student curriculum route contract: ${fragment}`);

for (const column of [
  'program_id', 'branch_id', 'semester_id', 'subject_code',
  'subject_name', 'lecture_hours', 'tutorial_hours', 'practical_hours'
]) assert(schema.includes(column), `Missing D1 schema column ${column}`);

console.log('Student curriculum subjects route contract checks passed.');
