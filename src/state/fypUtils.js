/** Pure frontend-only FYP helpers. No APIs, accounts, or persistence. */
export const DEFAULT_FYP = Object.freeze({
  project: {title:'AI-Based Smart Complaint & FYP Management System',domain:'AI & Web Development',problem:'University complaints need clearer routing, and CS FYP groups need coordinated academic progress tracking.',objectives:'Improve complaint visibility; organize proposal review and project milestones; demonstrate responsible AI-assisted classification.',stack:'React · Django REST API · Flutter · Experimental Python NLP',status:'Approved',group:'04'},
  members:[
    {id:'CS-2023-041',name:'Ali Raza',department:'Computer Science',role:'Team Lead'},
    {id:'CS-2023-052',name:'Fatima Khan',department:'Computer Science',role:'Member'},
    {id:'CS-2023-066',name:'Hamza Shah',department:'Computer Science',role:'Member'},
    {id:'CS-2023-079',name:'Sara Malik',department:'Computer Science',role:'Member'}
  ],
  supervisor:'Dr. Ayesha Malik',
  proposalDecision:'Approved',
  milestones:[
    {id:'proposal',name:'Proposal Approval',due:'12 Oct 2026',status:'Completed',detail:'Proposal reviewed by CS coordinator'},
    {id:'literature',name:'Literature Review',due:'20 Oct 2026',status:'Completed',detail:'Literature review accepted'},
    {id:'design',name:'System Design',due:'30 Oct 2026',status:'In Progress',detail:'SRS, SDD, architecture and UML'},
    {id:'implementation',name:'Implementation',due:'20 Nov 2026',status:'Upcoming',detail:'Frontend, APIs and integration'},
    {id:'evaluation',name:'Final Evaluation',due:'10 Dec 2026',status:'Upcoming',detail:'Demonstration and academic assessment'}
  ],
  documents:[
    {id:'doc-1',name:'FYP Concept Proposal.pdf',kind:'Proposal',version:'v1.0',status:'Reviewed',size:'1.2 MB',source:'Sample record'},
    {id:'doc-2',name:'Software Requirements Specification.docx',kind:'SRS',version:'v1.2',status:'Draft',size:'820 KB',source:'Sample record'},
    {id:'doc-3',name:'Software Design Description.docx',kind:'SDD',version:'v1.1',status:'Under Review',size:'640 KB',source:'Sample record'}
  ],
  feedback:[
    {id:'fb-1',milestone:'Literature Review',decision:'Approved',comment:'The research scope is clear. Continue with the role-permission matrix.',by:'Dr. Ayesha Malik',date:'21 Oct 2026'},
    {id:'fb-2',milestone:'System Design',decision:'Under Review',comment:'Clarify category prediction versus handling-unit assignment and human review.',by:'Dr. Ayesha Malik',date:'29 Oct 2026'}
  ]
});
export const FACULTY = ['Dr. Ayesha Malik','Dr. Bilal Ahmed','Dr. Sana Qureshi','Prof. Usman Tariq'];
export const REQUIRED_CS = 'Computer Science';
export function isEligibleCSMember(member){return !!(member?.name?.trim()&&member?.id?.trim()&&member?.department===REQUIRED_CS)}
export function groupValidation(members){
 if(!Array.isArray(members)||members.length<2||members.length>4)return 'CS group must have 2–4 members.';
 if(members.some(m=>!isEligibleCSMember(m)))return 'Every member must have a name, student ID and Computer Science department.';
 const ids=members.map(m=>m.id.trim().toUpperCase());
 if(new Set(ids).size!==ids.length)return 'Student IDs must be unique.';
 return '';
}
export function completionPercent(milestones){return milestones.length?Math.round(100*milestones.filter(m=>m.status==='Completed').length/milestones.length):0}
export function stageIndex(milestones){return Math.max(0,milestones.findIndex(m=>m.status!=='Completed'))}
export function humanFileSize(bytes){if(!Number.isFinite(bytes)||bytes<0)return 'Unknown size';return bytes<1024?`${bytes} B`:bytes<1048576?`${(bytes/1024).toFixed(1)} KB`:`${(bytes/1048576).toFixed(1)} MB`}
export function documentRecord(file,kind,existing){
 if(!file||!file.name)throw new Error('Select a file first.');
 if(file.size>10*1024*1024)throw new Error('For this demo, files must be under 10 MB.');
 const allowed=/\.(pdf|docx|doc|png|jpg|jpeg)$/i;
 if(!allowed.test(file.name))throw new Error('Supported sample file types: PDF, DOCX, DOC, PNG, JPG.');
 const version='v'+(1+existing.filter(d=>d.kind===kind).length)+'.0';
 return {id:`local-${Date.now()}-${Math.random().toString(36).slice(2,8)}`,name:file.name,kind,version,status:'Draft',size:humanFileSize(file.size),source:'Local metadata only'};
}
