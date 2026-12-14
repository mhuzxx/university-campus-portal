import { Link, useLocation, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Clock3, Circle, ClipboardCheck, ShieldCheck } from 'lucide-react';
import { Card, Chip, InfoLine, DemoNote } from '../components/UI.jsx';
import { useComplaints } from '../state/ComplaintStore.jsx';

const stages=['Submitted','Under Review','In Progress','Resolved'];
function normalizeStep(step){if(step==='Assigned to Unit')return 2;return stages.indexOf(step)}
export default function ComplaintTracking(){
 const {id}=useParams();
 const {cases,isRemote,loading}=useComplaints();
 const {state}=useLocation();
 const issue=cases.find(c=>c.id===id);
 if(!issue)return <section className="view"><Card title={loading?'Loading complaint':'Complaint not found'}><p>{loading?'Loading records from the backend…':isRemote?'This reference is not available to your account.':'There is no demo complaint with this reference.'}</p><Link to="/complaints" className="secondary-btn">Back to complaints</Link></Card></section>;
 const current=stages.indexOf(issue.status);
 const stepIndex=current>=0?current:1;
 return <section className="view phase2-view">
   <div className="phase2-toolbar"><div className="phase2-toolbar-title"><strong>Complaint Tracking</strong><span>{issue.id} · {isRemote?'development record':'demo case'}</span></div><Link className="phase2-back" to="/complaints"><ArrowLeft size={18}/> All Complaints</Link></div>
   {state?.justCreated&&<div className="phase2-success" role="status"><CheckCircle2 size={22}/> {isRemote?'Complaint submitted to the development backend. No university production system or notification is connected.':'Demo complaint created. Your case is saved only in this browser tab and has NOT been sent to the university.'}</div>}
   <div className="phase2-columns">
     <Card title="Case Information" className="phase2-card" action={<Chip>{issue.id}</Chip>}>
       <h3 className="phase2-selected-title">{issue.title}</h3>
       <p className="phase2-description break-text">{issue.description}</p>
       {issue.reviewNote&&<div className="phase2-review-note"><strong>Review · {issue.reviewer||'Campus team'}</strong><p>{issue.reviewNote}</p></div>}
       <div className="phase2-info"><InfoLine label="Status" value={issue.status}/><InfoLine label="Category" value={issue.category}/><InfoLine label="Originating department" value={issue.department}/><InfoLine label="Handling unit" value={issue.unit}/><InfoLine label="Campus location" value={issue.location}/><InfoLine label="Priority" value={issue.priority}/></div>
       {issue.attachments?.length>0&&<div className="phase2-info"><strong>Supporting files</strong>{issue.attachments.map(file=><a key={file.id} href={file.downloadUrl}>{file.original_name}</a>)}</div>}
       <div className="phase2-note"><ShieldCheck size={21}/><span>{isRemote?'The backend checks this record and each attachment against your account role. Use synthetic data in this local development service.':'Role-based permissions are not active in this demo. Do not use real student or complaint information.'}</span></div>
     </Card>
     <div className="phase2-side-stack">
       <Card title="Status Timeline" className="phase2-card">
         <div className="uni-tracking-meter" aria-label={`Case is at step ${stepIndex + 1} of 4`}>
           <div className="uni-tracking-meter-head"><strong>Complaint progress</strong><span>{Math.round((stepIndex + 1) * 100 / 4)}%</span></div>
           <div className="uni-tracking-track"><span style={{width:`${(stepIndex + 1) * 25}%`}}/></div>
         </div>
         <div className="phase2-timeline">{stages.map((stage,i)=><div key={stage} className={'phase2-timeline-item '+(i<stepIndex?'is-done':i===stepIndex?'is-current':'is-future')}>
           <span className="phase2-timeline-icon">{i<stepIndex||issue.status==='Resolved'?<CheckCircle2 size={23}/>:i===stepIndex?<Clock3 size={23}/>:<Circle size={23}/>}</span><div><strong>{stage}</strong><small>{i<stepIndex?'Completed in demo':i===stepIndex?'Current status':'Pending'}</small></div>
         </div>)}</div>
       </Card>
       <Card title="Activity History" className="phase2-card">
         <ul className="phase2-history">{[...issue.history].reverse().map((h,i)=><li key={i}><ClipboardCheck size={19}/><div><strong>{h.label}</strong><p className="break-text">{h.detail}</p><small>{h.at}</small></div></li>)}</ul>
       </Card>
     </div>
   </div>
   <DemoNote>{isRemote?'Statuses and activity history are supplied by the development backend.':'All statuses and event timestamps are illustrative. Real-time complaint updates require an authenticated backend.'}</DemoNote>
 </section>;
}
