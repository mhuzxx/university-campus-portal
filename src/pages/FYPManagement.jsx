import {Link} from 'react-router-dom';
import {ArrowUpRight, CalendarCheck2, FilePenLine, Files, UsersRound, MessageSquareText, CheckCircle2} from 'lucide-react';
import {Card,Chip,DemoNote} from '../components/UI.jsx';
import FYPNav from '../components/FYPNav.jsx';
import {useFYP} from '../state/FYPStore.jsx';
import {completionPercent} from '../state/fypUtils.js';
const links=[['/fyp/proposal','Proposal','Read or revise your idea',FilePenLine],['/fyp/group','Group & supervisor','CS members and faculty',UsersRound],['/fyp/milestones','Milestones','Schedule and completion',CalendarCheck2],['/fyp/documents','Documents','Versions and review',Files]];
export default function FYPManagement(){
 const {record,isRemote,loading,error}=useFYP();const pct=completionPercent(record.milestones);
 const current=record.milestones.find(x=>x.status==='In Progress')||record.milestones.find(x=>x.status==='Upcoming');
 return <section className="view fyp-v3"><FYPNav/>
  {loading&&<p className="phase2-muted" role="status">Loading FYP records…</p>}{error&&<p className="phase2-error" role="alert">{error}</p>}
  <div className="fyp-lead"><div><div className="fyp-eyebrow">CS DEPARTMENT <span className="fyp-separator">/</span> GROUP {record.project.group} <span className="fyp-separator">/</span> {isRemote?'DEVELOPMENT RECORD':'DEMONSTRATION'}</div><h2>{record.project.title}</h2><p>{record.project.stack}</p></div><span className="fyp-header-status">{record.proposalDecision}</span></div>
  <div className="fyp-overview-grid"><Card title="Project progress" action={<Chip>{pct}% complete</Chip>} className="fyp-panel"><div className="fyp-progress-row"><strong>{pct}%</strong><span>{record.milestones.filter(m=>m.status==='Completed').length} of {record.milestones.length} academic stages completed</span></div><div className="fyp-progress-rail" role="progressbar" aria-label="FYP milestone completion" aria-valuemin="0" aria-valuemax="100" aria-valuenow={pct}><span style={{width:pct+'%'}}/></div><ol className="fyp-stage-track">{record.milestones.map(m=><li key={m.id} className={'fyp-stage-'+m.status.replace(/\s/g,'-').toLowerCase()}><span>{m.name}</span></li>)}</ol></Card>
  <Card title="Academic supervision" className="fyp-panel"><div className="fyp-detail-row"><span>Supervisor</span><strong>{record.supervisor}</strong></div><div className="fyp-detail-row"><span>Group members</span><strong>{record.members.length} CS students</strong></div><div className="fyp-detail-row"><span>Current checkpoint</span><strong>{current?.name||'All completed'}</strong></div><div className="fyp-detail-row"><span>Due date</span><strong>{current?.due||'—'}</strong></div><Link className="fyp-text-link" to="/fyp/group">View group & allocation <ArrowUpRight size={17}/></Link></Card></div>
  <div className="fyp-section-heading"><h3>Manage your FYP</h3><p>Proposal, group, timeline, and academic documents</p></div>
  <div className="fyp-action-grid">{links.map(([url,title,sub,Icon])=><Link key={url} to={url} className="fyp-action-link"><span className="fyp-action-icon"><Icon size={24}/></span><span><strong>{title}</strong><small>{sub}</small></span><ArrowUpRight size={18}/></Link>)}</div>
  <div className="fyp-recent"><MessageSquareText size={20}/><div><strong>Latest supervisor feedback</strong><p>{record.feedback[0]?.comment||'No feedback recorded in this demo.'}</p></div><Link to="/supervisor/evaluation">Review <ArrowUpRight size={16}/></Link></div>
  <DemoNote>{isRemote?'FYP project data is loaded from the role-scoped development API. Proposal, group, milestone and private file workflows persist locally; no production notification service is configured.':'Illustrative FYP project and student records. All edits stay in this browser session.'}</DemoNote>
 </section>
}
