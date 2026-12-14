import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardCheck, ShieldAlert, RefreshCcw } from 'lucide-react';
import { Card, Chip, DemoNote } from '../components/UI.jsx';
import { useComplaints } from '../state/ComplaintStore.jsx';
const demoUnits=['IT Services','Maintenance Office','Transport Office','Academic Affairs','Student Services'];
const demoCategories=['Facilities','IT Support','Transport','Academic Affairs','Other'];
const statuses=['Submitted','Under Review','In Progress','Resolved'];
export default function ComplaintAgent(){
 const {cases,updateComplaint,categories:apiCategories,handlingUnits:apiUnits,isRemote}=useComplaints();
 const units=isRemote&&apiUnits.length?apiUnits.map(item=>item.name):demoUnits;
 const categories=isRemote&&apiCategories.length?apiCategories.map(item=>item.name):demoCategories;
 const [selectedId,setSelectedId]=useState('');
 const selected=useMemo(()=>cases.find(c=>c.id===selectedId)||cases[0], [cases,selectedId]);
 const [draft,setDraft]=useState({status:'',category:'',unit:'',note:''});
 const [saved,setSaved]=useState(false);
 const [error,setError]=useState('');
 useEffect(()=>{if(selected)setDraft({status:selected.status,category:categories.includes(selected.category)?selected.category:(categories[0]||''),unit:units.includes(selected.unit)?selected.unit:'',note:''});setSaved(false);setError('')},[selected?.id, selected?.status, selected?.category, selected?.unit, categories.join('|'), units.join('|')]);
 const change=(k,v)=>{setDraft(prev=>({...prev,[k]:v}));setSaved(false);setError('')};
 async function submit(e){e.preventDefault();if(!selected)return;try{await updateComplaint(selected.id,draft);setSaved(true)}catch(err){setError(err.message||'Could not save this update.')}}
 return <section className="view phase2-view">
   <div className="phase2-toolbar"><div className="phase2-toolbar-title"><strong>Complaint Agent — UI Demo</strong><span>Authorized staff workflow preview only</span></div><Chip>{cases.length} demo cases</Chip></div>
   <div className="phase2-warning"><ShieldAlert size={22}/> This is NOT a secure staff portal. There is no authentication, authorization, or real case assignment. Changes only affect local demo data.</div>
   <div className="phase2-columns">
     <Card title="Review Queue" className="phase2-card" action={<Chip>Mock cases</Chip>}>
       <div className="phase2-case-list" role="group" aria-label="Select a complaint">
         {cases.map(issue=><button key={issue.id} type="button" aria-pressed={selected?.id===issue.id} className={'phase2-agent-case'+(selected?.id===issue.id?' active':'')} data-status={issue.status} onClick={()=>setSelectedId(issue.id)}><span className="phase2-case-info"><strong>{issue.title}</strong><small>{issue.id} · {issue.location}</small><span className="phase2-status">{issue.status}</span></span></button>)}
       </div>
     </Card>
     <div className="phase2-side-stack">
       <Card title="Update Selected Case" className="phase2-card" action={<ClipboardCheck size={23} color="var(--accent)"/>}>
         {selected&&<form className="ui-form phase2-form" onSubmit={submit}>
           <p className="phase2-kicker">{selected.id}</p><h3 className="phase2-selected-title">{selected.title}</h3>
           <label>Status<select value={draft.status} onChange={e=>change('status',e.target.value)}>{statuses.map(s=><option key={s}>{s}</option>)}</select></label>
           <label>Reviewed category<select value={draft.category} onChange={e=>change('category',e.target.value)}>{categories.map(s=><option key={s}>{s}</option>)}</select></label>
           <label>Handling unit<select value={draft.unit} onChange={e=>change('unit',e.target.value)}><option value="">Choose handling unit</option>{units.map(s=><option key={s}>{s}</option>)}</select></label>
           <label>Staff update note (demo)<textarea maxLength={350} rows={3} value={draft.note} onChange={e=>change('note',e.target.value)} placeholder="Describe the action taken..."/></label>
           <div className="phase2-button-row"><button type="submit" className="primary-btn"><RefreshCcw size={19}/> Save Demo Update</button></div>
           {error&&<p className="phase2-error" role="alert">{error}</p>}{saved&&<p className="phase2-success" role="status">{isRemote?'Review saved to the development backend. Open tracking to see the history.':'Sample case updated locally. Open tracking to see the history.'}</p>}
           <Link to={'/complaints/'+encodeURIComponent(selected.id)} className="phase2-back">View public tracking</Link>
         </form>}
       </Card>
     </div>
   </div><DemoNote>Future backend must enforce role-based permissions, authenticated identities, audit logs, and approved routing rules.</DemoNote>
 </section>
}
