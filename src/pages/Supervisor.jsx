import { Link } from 'react-router-dom';
import { ArrowUpRight, CalendarCheck2, MessageSquareText, UsersRound } from 'lucide-react';
import { Card, DemoNote } from '../components/UI.jsx';
import { useFYP } from '../state/FYPStore.jsx';
import FYPNav from '../components/FYPNav.jsx';

export default function Supervisor() {
  const { record, projects, selectProject, loading, error, isRemote } = useFYP();
  const pending = record.milestones.filter(item => item.status !== 'Completed').length;
  return <section className="view fyp-v3"><FYPNav />
    <div className="fyp-section-heading"><div><div className="fyp-eyebrow">FACULTY REVIEW {isRemote ? 'WORKSPACE' : 'DEMONSTRATION'}</div><h2>Supervisor workspace</h2><p>{isRemote ? 'Review assigned Computer Science project groups and record milestone evaluations.' : 'Review sample groups and explore the future feedback interface.'}</p></div><span className="fyp-header-status">{isRemote ? 'Assigned account' : 'Example faculty view'}</span></div>
    {loading && <p className="phase2-muted" role="status">Loading assigned groups…</p>}{error && <p className="phase2-error" role="alert">{error}</p>}
    <div className="fyp-metrics"><div><UsersRound size={21} /><strong>{isRemote ? projects.length : '03'}</strong><small>{isRemote ? 'Assigned CS Projects' : 'Example Groups'}</small></div><div><CalendarCheck2 size={21} /><strong>{pending}</strong><small>Open stages in selected group</small></div><div><MessageSquareText size={21} /><strong>{record.feedback.length}</strong><small>Review entries</small></div></div>
    <Card title="Academic review queue" className="fyp-panel"><div className="fyp-review-queue">
      {isRemote ? projects.map(project => <div className="fyp-queue-row" key={project.id}><span className="fyp-queue-number">{project.group_code}</span><div><strong>{project.title}</strong><small>Group {project.group_code} · {project.supervisor_name || 'Assigned supervisor'} · {project.proposal_decision.replaceAll('_', ' ')}</small></div><span className="fyp-status fyp-status-in-progress">Assigned</span><Link to="/supervisor/evaluation" onClick={() => selectProject(project.id)} className="fyp-text-link">Evaluate <ArrowUpRight size={16} /></Link></div>) : <>
        <div className="fyp-queue-row"><span className="fyp-queue-number">04</span><div><strong>{record.project.title}</strong><small>Group 04 · {record.supervisor} · System Design</small></div><span className="fyp-status fyp-status-in-progress">In review</span><Link to="/supervisor/evaluation" className="fyp-text-link">Evaluate <ArrowUpRight size={16} /></Link></div>
        <div className="fyp-queue-row"><span className="fyp-queue-number">09</span><div><strong>Accessible Campus Navigation</strong><small>Sample Group 09 · Prototype</small></div><span className="fyp-status fyp-status-upcoming">Upcoming</span></div>
        <div className="fyp-queue-row"><span className="fyp-queue-number">12</span><div><strong>Learning Resource Discovery</strong><small>Sample Group 12 · Proposal</small></div><span className="fyp-status fyp-status-completed">Reviewed</span></div>
      </>}
      {isRemote && !projects.length && !loading && <p className="fyp-muted">No projects are currently assigned to this supervisor account.</p>}
    </div></Card>
    <DemoNote>{isRemote ? 'The project list is scoped to the signed-in supervisor. Review changes require assignment to the project.' : 'Faculty access in this anonymous mode is not role-restricted; all displayed groups are synthetic.'}</DemoNote>
  </section>;
}
