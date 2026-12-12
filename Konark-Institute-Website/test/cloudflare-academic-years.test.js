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
for (const column of ['academic_year_id','name','start_date','end_date','status','is_current','created_by','updated_by']) {
  if (!migration.includes(`ADD COLUMN ${column}`)) throw new Error(`Migration missing ${column}`);
}
for (const endpoint of ["router.get('/stats'", "router.get('/:id'", "router.post('/'", "router.put('/:id'", "router.patch('/:id/status'", "router.patch('/:id/current'"]) {
  if (!route.includes(endpoint)) throw new Error(`Original Express route contract changed: ${endpoint}`);
}
console.log('Cloudflare Academic Year route contract checks passed.');
