const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const worker = fs.readFileSync(path.join(root, 'src/index.js'), 'utf8');
const migration = fs.readFileSync(path.join(root, 'migrations/0006_academic_year_normalized.sql'), 'utf8');
const route = fs.readFileSync(path.join(root, 'server/routes/academicYears.js'), 'utf8');
const expected = [
  "path === '/api/academic-years'",
  "`${base}/stats`",
  "action === 'status'",
  "action === 'current'",
  'Academic Year not found.',
  'Owner authorization required.'
];
for (const token of expected) {
  if (!worker.includes(token)) throw new Error(`Worker route missing expected behavior marker: ${token}`);
}
if (!worker.includes('const syncAcademicYearToD1 = async (row, clearCurrent = false) =>')) {
  throw new Error('D1 academic year sync helper is missing.');
}
for (const token of [
  'INSERT INTO d1_academic_year',
  'ON CONFLICT(id) DO UPDATE SET',
  'UPDATE d1_academic_year SET is_current = 0'
]) {
  if (!worker.includes(token)) throw new Error('D1 sync logic missing: ' + token);
}
const syncCalls = worker.match(/await syncAcademicYearToD1\(/g) || [];
if (syncCalls.length !== 4) {
  throw new Error('Expected 4 academic year D1 sync calls, found ' + syncCalls.length);
}
if (!worker.includes('await syncAcademicYearToD1(created);')) {
  throw new Error('Create action D1 sync call is missing.');
}

for (const column of ['academic_year_id','name','start_date','end_date','status','is_current','created_by','updated_by']) {
  if (!migration.includes(`ADD COLUMN ${column}`)) throw new Error(`Migration missing ${column}`);
}
for (const endpoint of ["router.get('/stats'", "router.get('/:id'", "router.post('/'", "router.put('/:id'", "router.patch('/:id/status'", "router.patch('/:id/current'"]) {
  if (!route.includes(endpoint)) throw new Error(`Original Express route contract changed: ${endpoint}`);
}
console.log('Cloudflare Academic Year route contract checks passed.');
