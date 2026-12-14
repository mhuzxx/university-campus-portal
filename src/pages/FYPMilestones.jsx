import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Clock3, CalendarDays, ArrowUpRight, FileText, Send } from 'lucide-react';
import FYPNav from '../components/FYPNav.jsx';
import { Card, DemoNote } from '../components/UI.jsx';
import { useFYP } from '../state/FYPStore.jsx';
import { completionPercent } from '../state/fypUtils.js';

export default function FYPMilestones() {
  const { record, isRemote, canSubmit, submitMilestone, loading } = useFYP();
  const [selectedId, setSelectedId] = useState('');
  const [submissionNote, setSubmissionNote] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pct = completionPercent(record.milestones);
  const selected = record.milestones.find(item => String(item.id) === String(selectedId));
  const eligible = record.milestones.filter(item => ['Upcoming', 'In Progress', 'Revision'].includes(item.status));

  useEffect(() => {
    if (!eligible.some(item => String(item.id) === String(selectedId))) setSelectedId(eligible[0]?.id ?? '');
  }, [record.milestones, selectedId]);

  async function submit(event) {
    event.preventDefault();
    if (!selected) return;
    setBusy(true); setError(''); setMessage('');
    try {
      await submitMilestone(selected.id, submissionNote);
      setMessage(isRemote ? 'Milestone progress was submitted to the development backend for review.' : 'Sample milestone state updated locally.');
      setSubmissionNote('');
    } catch (err) { setError(err.message || 'Could not submit milestone progress.'); }
    finally { setBusy(false); }
  }

  return <section className="view fyp-v3"><FYPNav />
    <div className="fyp-section-heading"><div><div className="fyp-eyebrow">ACADEMIC ROADMAP · GROUP {record.project.group}</div><h2>Project milestones</h2><p>{isRemote ? 'View scheduled work, student submissions and authorized reviewer feedback.' : 'Review sample academic checkpoints and progress.'}</p></div><span className="fyp-header-status">{pct}% complete</span></div>
    {loading && <p className="phase2-muted" role="status">Loading milestones…</p>}
    <div className="fyp-two-cols"><Card title="Milestone timeline" className="fyp-panel">
      <div className="fyp-progress-row"><strong>{pct}%</strong><span>{record.milestones.filter(item => item.status === 'Completed').length} completed / {record.milestones.length} total</span></div>
      <div role="progressbar" aria-label="Project milestone completion" aria-valuemin="0" aria-valuemax="100" aria-valuenow={pct} className="fyp-progress-rail"><span style={{ width: `${pct}%` }} /></div>
      <ol className="fyp-timeline">{record.milestones.map((item, index) => <li key={item.id} className={`fyp-timeline-${item.status.toLowerCase().replace(/\s/g, '-')}`}>
        <span className="fyp-timeline-mark">{item.status === 'Completed' ? <CheckCircle2 size={21} /> : item.status === 'In Progress' ? <Clock3 size={21} /> : <CalendarDays size={21} />}</span>
        <div><div className="fyp-timeline-name"><strong>{String(index + 1).padStart(2, '0')} · {item.name}</strong><span className={`fyp-status fyp-status-${item.status.toLowerCase().replace(/\s/g, '-')}`}>{item.status}</span></div><p>{item.detail}</p><small>Target: {item.due}</small>{item.score!==null&&item.score!==undefined&&<small> · Supervisor score: {item.score}/100</small>}{item.submissions?.[0] && <small> · Latest student submission {new Date(item.submissions[0].created_at).toLocaleDateString()}</small>}</div>
      </li>)}</ol>
      {!record.milestones.length && !loading && <p className="fyp-muted">No milestone schedule is available for this project yet.</p>}
    </Card>
      <div className="fyp-side-stack"><Card title="Current deliverables" className="fyp-panel"><div className="fyp-inline-icon"><FileText size={23} /><div><strong>{selected?.name || 'No open milestone'}</strong><p>{selected?.detail || 'The project has no pending deliverables.'}</p></div></div><div className="fyp-detail-row"><span>Target date</span><strong>{selected?.due || '—'}</strong></div><div className="fyp-detail-row"><span>Supervisor</span><strong>{record.supervisor}</strong></div><Link className="fyp-text-link" to="/fyp/documents">Review documents <ArrowUpRight size={16} /></Link></Card>
      {canSubmit && eligible.length > 0 && <Card title="Submit milestone progress" className="fyp-panel"><form className="fyp-fields" onSubmit={submit}><label>Milestone<select value={selectedId} onChange={event => { setSelectedId(event.target.value); setMessage(''); setError(''); }}>{eligible.map(item => <option key={item.id} value={item.id}>{item.name} · {item.status}</option>)}</select></label><label>Progress note<textarea value={submissionNote} onChange={event => setSubmissionNote(event.target.value)} maxLength={3000} rows={4} placeholder="Summarize work completed for supervisor review." /></label><button type="submit" className="primary-btn" disabled={busy || !selected}><Send size={17} /> {busy ? 'Submitting…' : isRemote ? 'Submit for supervisor review' : 'Update demo milestone'}</button></form>{error && <p role="alert" className="fyp-alert">{error}</p>}{message && <p role="status" className="fyp-success">{message}</p>}</Card>}
      <Card title="Academic feedback" className="fyp-panel"><p className="fyp-muted">{record.feedback[0]?.comment || 'No feedback recorded.'}</p><div className="fyp-detail-row"><span>Latest decision</span><strong>{record.feedback[0]?.decision || '—'}</strong></div><Link className="fyp-text-link" to="/supervisor/evaluation">{isRemote ? 'Review history' : 'Faculty feedback demo'} <ArrowUpRight size={16} /></Link></Card></div>
    </div>
    <DemoNote>{isRemote ? 'Student submissions and staff evaluations are stored as separate audit records. File bytes remain outside this workflow.' : 'Dates and completion are synthetic; this demo state is local to the page session.'}</DemoNote>
  </section>;
}
