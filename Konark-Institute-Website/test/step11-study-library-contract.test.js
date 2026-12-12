const fs=require('fs');const path=require('path');const root=path.resolve(__dirname,'..');
const worker=fs.readFileSync(path.join(root,'src/step11.js'),'utf8');
for(const route of ['/api/study-materials/student/me','/api/study-materials/my','/api/study-materials','/download','/api/library/books','/api/library/transactions/issue','/api/library/transactions/me','/api/library/stats']) if(!worker.includes(route)) throw new Error(`Missing Step 11 route/contract: ${route}`);
for(const token of ['GOOGLE_DRIVE_CLIENT_ID','GOOGLE_DRIVE_CLIENT_SECRET','GOOGLE_DRIVE_REFRESH_TOKEN','GOOGLE_DRIVE_FOLDER_ID','d1_study_material','d1_library_book','d1_library_transaction','25*1024*1024','Access denied.']) if(!worker.includes(token)) throw new Error(`Missing Step 11 security/storage contract: ${token}`);
const index=fs.readFileSync(path.join(root,'src/index.js'),'utf8');if(!index.includes('import { handleStep11 } from "./step11.js";')||!index.includes('handleStep11({ request, env, path, url, corsHeaders, verifyAuthToken })'))throw new Error('Step 11 Worker handler is not wired.');
console.log('Step 11 study-material, private Drive, library circulation and Worker wiring contract checks pass.');
