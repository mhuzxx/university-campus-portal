import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { fileURLToPath } from 'node:url';
import { DEFAULT_FYP, FACULTY, REQUIRED_CS, isEligibleCSMember, groupValidation, completionPercent, stageIndex, humanFileSize, documentRecord } from '../src/state/fypUtils.js';
const dir=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
let checks=0;
function ok(v,msg){checks++;assert.ok(v,msg)}
test('FYP local data validation, calculation and file metadata',()=>{
 const data=structuredClone(DEFAULT_FYP);
 ok(data.members.every(isEligibleCSMember),'Every seed student must be CS');
 ok(REQUIRED_CS==='Computer Science','CS restriction explicit');
 ok(!groupValidation(data.members),'Seed group valid');
 ok(!!groupValidation(data.members.slice(0,1)),'Require 2 members');
 ok(!!groupValidation([...data.members,{...data.members[0]}]),'Cap at 4');
 ok(!!groupValidation([data.members[0],{...data.members[0],name:'Test Duplicate'}]),'Reject duplicate IDs');
 ok(!!groupValidation([{...data.members[0],department:'Engineering'},data.members[1]]),'Reject other departments');
 ok(completionPercent(data.milestones)===40,'Two of five milestones');
 ok(stageIndex(data.milestones)===2,'Current design stage');
 data.milestones[2].status='Completed';
 ok(completionPercent(data.milestones)===60,'Update changes progress');
 ok(FACULTY.includes(data.supervisor),'Existing faculty selectable');
 ok(humanFileSize(0)==='0 B','Zero-size metadata');
 ok(humanFileSize(1048576)==='1.0 MB','File size formatting');
 const doc=documentRecord({name:'test.pdf',size:2000},'SRS',data.documents);
 ok(doc.name==='test.pdf'&&doc.source==='Local metadata only','Only metadata is stored');
 assert.throws(()=>documentRecord({name:'script.exe',size:200},'Other',[]),/Supported/);checks++;
 assert.throws(()=>documentRecord({name:'huge.pdf',size:11*1048576},'Other',[]),/10 MB/);checks++;
});
test('React source JSX parses and route boundaries preserve approved screens',()=>{
 const folders=['pages','components','state'];
 const files=folders.flatMap(d=>fs.readdirSync(path.join(dir,'src',d)).filter(f=>/\.jsx$/.test(f)).map(f=>path.join(dir,'src',d,f)));
 files.push(path.join(dir,'src/App.jsx'),path.join(dir,'src/main.jsx'));
 for(const file of files){
  const source=fs.readFileSync(file,'utf8');
  const sf=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true,ts.ScriptKind.JSX);
  const errors=sf.parseDiagnostics.filter(d=>d.category===ts.DiagnosticCategory.Error);
  ok(!errors.length,`${path.basename(file)} JSX syntax errors: ${errors.map(d=>ts.flattenDiagnosticMessageText(d.messageText,' ')).join('; ')}`);
 }
 const app=fs.readFileSync(path.join(dir,'src/App.jsx'),'utf8');
 ok(app.includes('FYPProvider')&&app.includes('path="/fyp/group"'),'FYP shared store + route mounted');
 const baseDashboard=fs.readFileSync(path.join(dir,'src/pages/Dashboard.jsx'),'utf8');
 ok((baseDashboard.match(/<FeatureCard /g)||[]).length===2,'Dashboard remains exactly two cards');
 const fyp=fs.readFileSync(path.join(dir,'src/pages/FYPProposal.jsx'),'utf8');
 ok(fyp.includes('STEPS')&&fyp.includes('groupValidation'),'Proposal wizard + group eligibility');
 const docs=fs.readFileSync(path.join(dir,'src/pages/FYPDocuments.jsx'),'utf8');
 ok(docs.includes('documentRecord')&&docs.includes('metadata'),'File metadata only');
});
process.on('exit',()=>{console.log(`Phase 3: ${checks} assertions evaluated (JSX syntax via local TypeScript parser; NOT production build).`)});
