import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, FileUp, Info } from 'lucide-react';
import { Card, Chip, DemoNote } from '../components/UI.jsx';
import { useComplaints } from '../state/ComplaintStore.jsx';
import { useAuth } from '../auth/AuthContext.jsx';

const steps = ['Complaint details','Campus location','Review draft'];
const empty = {name:'',roll_number:'',title:'',description:'',category:'',department:'',location:'',priority:'Medium',attachmentName:''};

export default function ComplaintForm(){
 const navigate=useNavigate();
 const {createComplaint,isRemote}=useComplaints();
 const {user}=useAuth();
 const publicIntake=!user;
 const [step,setStep]=useState(0);
 const [data,setData]=useState(empty);
 const [attachment,setAttachment]=useState(null);
 const [errors,setErrors]=useState({});
 const change=(name,value)=>{setData(current=>({...current,[name]:value}));setErrors(current=>({...current,[name]:undefined}));};
 function validate(){const e={};if(step===0){if(publicIntake&&data.name.trim().length<2)e.name='Enter your name.';if(publicIntake&&data.roll_number.trim().length<3)e.roll_number='Enter your university roll number.';if(data.title.trim().length<5)e.title='Enter a title of at least 5 characters.';if(data.description.trim().length<20)e.description='Describe the issue in at least 20 characters.'}if(step===1&&data.location.trim().length<3)e.location='Enter a campus location.';setErrors(e);return Object.keys(e).length===0;}
 function next(e){e.preventDefault();if(!validate())return;setStep(n=>Math.min(n+1,2));}
 async function submit(){setErrors({});try{const created=await createComplaint(data,attachment);if(created.public)navigate('/complaints/track',{state:{submission:{reference:created.id,access_code:created.accessCode}}});else navigate('/complaints/'+encodeURIComponent(created.id),{state:{justCreated:true}});}catch(error){setErrors({submit:error.message||'Could not submit this complaint.'});}}
 return <section className="view phase2-view">
  <div className="phase2-toolbar"><div className="phase2-toolbar-title"><strong>New Complaint</strong><span>{publicIntake?'No sign in required':'Signed-in student submission'}</span></div><Link className="phase2-back" to="/"><ArrowLeft size={19}/> Back to portal</Link></div>
  <div className="phase2-columns">
   <Card title={steps[step]} action={<Chip>Step {step+1} / 3</Chip>} className="phase2-card">
     <div className="phase2-stepper" aria-label="Submission steps">{steps.map((s,i)=><div key={s} className={'phase2-step '+(i===step?'current':i<step?'complete':'')}><span>{i<step?<Check size={18}/>:i+1}</span><small>{s}</small></div>)}</div>
     {step===0&&<form className="ui-form phase2-form" onSubmit={next} noValidate>
       {publicIntake&&<><label>Your name *<input value={data.name} maxLength={160} onChange={e=>change('name',e.target.value)} autoComplete="name" aria-invalid={!!errors.name}/>{errors.name&&<span className="phase2-error" role="alert">{errors.name}</span>}</label><label>University roll number *<input value={data.roll_number} maxLength={40} onChange={e=>change('roll_number',e.target.value)} placeholder="e.g. S23BDOCS1M01143" autoComplete="off" aria-invalid={!!errors.roll_number}/>{errors.roll_number&&<span className="phase2-error" role="alert">{errors.roll_number}</span>}</label></>}
       <label>Complaint title *<input value={data.title} maxLength={120} onChange={e=>change('title',e.target.value)} placeholder="e.g. Library air conditioning issue" aria-invalid={!!errors.title}/>{errors.title&&<span className="phase2-error" role="alert">{errors.title}</span>}</label>
       <label>Describe the issue *<textarea value={data.description} maxLength={1600} onChange={e=>change('description',e.target.value)} rows="5" placeholder="Write in English or Urdu — what happened, when, and how does it affect you?" aria-invalid={!!errors.description}/>{errors.description&&<span className="phase2-error" role="alert">{errors.description}</span>}</label>
       <div className="phase2-button-row"><Link className="secondary-btn" to="/complaints">Cancel</Link><button type="submit" className="primary-btn">Next <ArrowRight size={19}/></button></div>
     </form>}
     {step===1&&<form className="ui-form phase2-form" onSubmit={next} noValidate>
       <label>Campus location *<input value={data.location} maxLength={100} onChange={e=>change('location',e.target.value)} placeholder="Library, Building A, Classroom 12..." aria-invalid={!!errors.location}/>{errors.location&&<span className="phase2-error" role="alert">{errors.location}</span>}</label>
       <label className="phase2-upload"><FileUp size={22}/> Optional supporting file (max 10 MB)
         <input type="file" accept=".pdf,.docx,.doc,.png,.jpg,.jpeg" onChange={e=>{const chosen=e.target.files?.[0]||null;setAttachment(chosen);change('attachmentName',chosen?.name||'')}} />
         {data.attachmentName&&<small>Selected: {data.attachmentName}</small>}
       </label>
       <div className="phase2-note"><Info size={20}/><span>Complaint form public hai, lekin status dekhne ke liye submit ke baad milne wala private access code sambhal kar rakhein. Priority rules run; category model available na ho to complaint staff triage queue mein jaati hai.</span></div>
       <div className="phase2-button-row"><button className="secondary-btn" type="button" onClick={()=>setStep(0)}>Back</button><button type="submit" className="primary-btn">Review Draft <ArrowRight size={19}/></button></div>
     </form>}
     {step===2&&<div className="phase2-review">
       <dl><div><dt>Complaint title</dt><dd>{data.title}</dd></div><div><dt>Description</dt><dd className="break-text">{data.description}</dd></div><div><dt>Category</dt><dd>Assigned by the configured classifier or staff review</dd></div><div><dt>Location</dt><dd>{data.location}</dd></div><div><dt>Priority</dt><dd>Set from configured urgency rules</dd></div><div><dt>Handling unit</dt><dd>Assigned only when a trained model and approved route are enabled; otherwise manual queue</dd></div>{data.attachmentName&&<div><dt>Selected attachment</dt><dd>{data.attachmentName}</dd></div>}</dl>
       {errors.submit&&<p className="phase2-error" role="alert">{errors.submit}</p>}<div className="phase2-button-row"><button type="button" className="secondary-btn" onClick={()=>setStep(1)}>Edit</button><button type="button" className="primary-btn" onClick={submit}>{publicIntake?'Submit Complaint without sign in':'Submit Complaint'} <Check size={19}/></button></div>
     </div>}
   </Card>
   <div className="phase2-side-stack">
    <Card title="How It Works" className="phase2-card"><ol className="phase2-guide"><li><strong>Describe your issue</strong><small>Give a short title and clear description.</small></li><li><strong>Review details</strong><small>Add the campus location.</small></li><li><strong>Track your case</strong><small>Save the complaint reference and private access code.</small></li></ol></Card>
    <div className="phase2-note"><Info size={21}/><span>{publicIntake?'Your complaint, name and roll number are stored in this local development database. This is not a live university system. Save the private access code shown after submission.':isRemote?'Your signed-in complaint is stored by the development backend. This is not a live university service.':''}</span></div>
   </div>
  </div>
  <DemoNote>Complaint submission is stored in the local development backend. Staff sign in is required to review and route cases. No production university service is connected.</DemoNote>
 </section>;
}
