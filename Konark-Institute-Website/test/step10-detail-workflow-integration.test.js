const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const pages = [
  'student/project-details.html',
  'student/internship-details.html',
  'owner/internship-details.html'
];
for (const file of pages) {
  const html = fs.readFileSync(path.join(root, file), 'utf8');
  const adapter = html.indexOf('step9-cloudflare-compat.js');
  const inline = html.indexOf('<script>', adapter);
  if (adapter < 0 || inline < 0 || adapter > inline) throw new Error(`Cloudflare adapter must load before detail-page logic: ${file}`);
  if (!html.includes('/api/')) throw new Error(`Expected detail API call in ${file}`);
}
const adapter = fs.readFileSync(path.join(root, 'scripts/step9-cloudflare-compat.js'), 'utf8');
for (const field of ['semesterNumber', 'programName', 'branchName', 'academicYearName', 'mentorFeedback', 'reviewStatus', 'verificationStatus']) {
  if (!adapter.includes(field)) throw new Error(`Missing detail response normalization: ${field}`);
}
const worker = fs.readFileSync(path.join(root, 'src/step8.js'), 'utf8');
for (const route of ['/api/projects/', '/api/internships/']) if (!worker.includes(route)) throw new Error(`Missing Worker detail route ${route}`);
console.log('Step 10 detail page API adapter ordering and response normalization checks pass.');
