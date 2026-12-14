import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const all=[];
function scan(dirpath){for(const item of fs.readdirSync(dirpath,{withFileTypes:true})){const location=path.join(dirpath,item.name);if(item.isDirectory())scan(location);else if(/\.(jsx|js)$/.test(item.name))all.push(location)}}
scan(path.join(dir,'src'));
let checks=0;
function assert(cond,message){checks++;if(!cond)throw Error(message)}
const pkg=JSON.parse(fs.readFileSync(path.join(dir,'package.json'),'utf8'));
assert(pkg.dependencies.react && pkg.dependencies['react-dom'], 'React dependency missing');
assert(pkg.devDependencies['@vitejs/plugin-react'], 'React Vite plugin missing');
assert(fs.readFileSync(path.join(dir,'vite.config.js'),'utf8').includes('plugins: [react()]'), 'Official React plugin not configured');
assert(fs.readFileSync(path.join(dir,'index.html'),'utf8').includes('id="root"'), 'Missing React root');
assert(fs.existsSync(path.join(dir,'public','preview.html')), 'Offline preview missing');
const svg=fs.readFileSync(path.join(dir,'src','assets','university-logo.svg'),'utf8');
assert(svg.includes('University') && svg.includes('viewBox'), 'University crest missing');
assert(!/<image\b/i.test(svg) && !/\.png|\.jpg|base64/i.test(svg), 'SVG contains screenshot image');
const dash=fs.readFileSync(path.join(dir,'src','pages','Dashboard.jsx'),'utf8');
assert(dash.includes('My Complaints') && dash.includes('My FYP'), 'Original dashboard cards missing');
assert((dash.match(/<FeatureCard /g)||[]).length===2,'Dashboard has extra cards beyond approved design');
for(const f of all){const text=fs.readFileSync(f,'utf8');const imports=[...text.matchAll(/\b(?:from|import)\s+['"](\.[^'"]+)['"]/g)];for(const match of imports){let loc=path.resolve(path.dirname(f),match[1]);if(!path.extname(loc))loc+='.js';assert(fs.existsSync(loc),`Broken import in ${path.relative(dir,f)}: ${match[1]}`)}}
const app=fs.readFileSync(path.join(dir,'src','App.jsx'),'utf8');
assert(app.includes('<Route path="/assistant"'),'AI Assistant route missing');
assert(app.includes('<Route path="/admin"'),'Admin route missing');
assert(app.includes('ComplaintProvider'), 'Phase 2 demo store provider missing');
assert(app.includes('<Route path="/agent/complaints"'), 'Agent route missing');
assert(fs.existsSync(path.join(dir,'src','state','complaintUtils.js')), 'Local complaint demo helpers missing');
assert(fs.existsSync(path.join(dir,'PHASE2_OFFLINE_PREVIEW.html')), 'Offline Phase 2 preview missing');
assert(fs.existsSync(path.join(dir,'backend','manage.py')), 'Django backend entry point missing');
assert(fs.existsSync(path.join(dir,'mobile','pubspec.yaml')), 'Flutter mobile source missing');
assert(fs.existsSync(path.join(dir,'backend','university_backend','api','nlp.py')), 'Experimental NLP baseline missing');
console.log(`PASS: ${checks} source checks, ${all.length} JS/JSX files, all imports resolved.`);
console.log('NOTE: This is static source validation, NOT a Vite production build test.');
