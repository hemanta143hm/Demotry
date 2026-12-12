const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const pages = ['student/projects.html','student/internships.html','student/add-project.html','student/add-internship.html','teacher/projects.html','teacher/internships.html','owner/projects.html','owner/internships.html'];
for (const file of pages) {
  const html = fs.readFileSync(path.join(root,file),'utf8');
  if (!html.includes('step9-cloudflare-compat.js')) throw new Error(`Step 9 adapter missing from ${file}`);
}
const adapter = fs.readFileSync(path.join(root,'scripts/step9-cloudflare-compat.js'),'utf8');
for (const marker of ['/api/projects/mentor/my','/api/internships/mentor/my','/api/projects/']) if (!adapter.includes(marker)) throw new Error(`Missing route bridge ${marker}`);
const worker = fs.readFileSync(path.join(root,'src/step8.js'),'utf8');
for (const marker of ["path==='/api/projects/mentor/my'", "path==='/api/internships/mentor/my'"]) if (!worker.includes(marker)) throw new Error(`Worker route missing ${marker}`);
console.log('Step 9 project/internship frontend adapter and faculty endpoints pass.');
