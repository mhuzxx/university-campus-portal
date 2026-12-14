import { useEffect, useState } from 'react';
import { CheckCircle2, MessageSquareText } from 'lucide-react';
import { Card, DemoNote } from '../components/UI.jsx';
import { useFYP } from '../state/FYPStore.jsx';
import FYPNav from '../components/FYPNav.jsx';

const decisions = ['Under Review', 'Request Revision', 'Approved'];

export default function SupervisorEvaluation() {
  const { record, addFeedback, updateMilestone, isRemote, canReview, loading, error } = useFYP();
  const [milestone, setMilestone] = useState('design');
  const [decision, setDecision] = useState('Under Review');
  const [comment, setComment] = useState('');
  const [score, setScore] = useState('');
  const [preview, setPreview] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [busy, setBusy] = useState(false);
  const selected = record.milestones.find(item => String(item.id) === String(milestone));

  useEffect(() => {
    if (!record.milestones.some(item => String(item.id) === String(milestone)) && record.milestones.length) setMilestone(record.milestones[0].id);
  }, [record.milestones, milestone]);

  const submit = event => { event.preventDefault(); setPreview(true); setSaved(false); setSaveError(''); };
  async function confirm() {
    if (!selected) return;
    setBusy(true); setSaveError('');
    try {
      const feedback = { milestone: selected.name, decision, comment: comment.trim(), score: score === '' ? null : Number(score), by: record.supervisor };
      if (isRemote) await addFeedback(feedback);
      else {
        addFeedback(feedback);
        if (decision === 'Approved') updateMilestone(selected.id, 'Completed');
        if (decision === 'Request Revision') updateMilestone(selected.id, 'In Progress');
      }
      setSaved(true); setPreview(false); setComment(''); setScore('');
    } catch (err) { setSaveError(err.message || 'Could not save the evaluation.'); }
    finally { setBusy(false); }
  }

  return <section className="view fyp-v3"><FYPNav />
    <div className="fyp-section-heading"><div><div className="fyp-eyebrow">SUPERVISOR / ACADEMIC REVIEW</div><h2>Milestone evaluation</h2><p>{isRemote ? 'Review a milestone assigned to your account and record an evaluation.' : 'Preview a decision before recording it to the local demo state.'}</p></div><span className="fyp-header-status">Group {record.project.group}</span></div>
    {loading && <p className="phase2-muted" role="status">Loading assigned milestones…</p>}{error && <p className="phase2-error" role="alert">{error}</p>}
    {isRemote && !canReview ? <Card title="Academic reviewer access required"><p>This workspace is restricted to the assigned supervisor, FYP coordinator or university administrator.</p></Card> : <div className="fyp-two-cols"><Card title="Record academic feedback" className="fyp-panel">
      {record.milestones.length ? <form className="fyp-fields" onSubmit={submit}><label>Milestone<select value={milestone} onChange={event => { setMilestone(event.target.value); setPreview(false); setSaved(false); }}>{record.milestones.map(item => <option key={item.id} value={item.id}>{item.name} · {item.status}</option>)}</select></label><label>Evaluation decision<select value={decision} onChange={event => { setDecision(event.target.value); setPreview(false); }}>{decisions.map(item => <option key={item}>{item}</option>)}</select></label>{decision==='Approved'&&<label>Milestone score (0–100)<input type="number" min="0" max="100" step="1" required value={score} onChange={event=>{setScore(event.target.value);setPreview(false)}} /></label>}<label>Supervisor feedback<textarea required minLength={10} maxLength={1500} rows={5} value={comment} onChange={event => { setComment(event.target.value); setPreview(false); setSaved(false); }} placeholder="Describe strengths and changes required…" /></label><button type="submit" className="primary-btn"><MessageSquareText size={18} /> Preview decision</button></form> : <p className="fyp-muted">No milestones are available for review.</p>}
      {preview && <div className="fyp-draft-preview" role="status"><h4>Unsubmitted evaluation preview</h4><div className="fyp-detail-row"><span>Milestone</span><strong>{selected?.name}</strong></div><div className="fyp-detail-row"><span>Decision</span><strong>{decision}</strong></div>{score!==''&&<div className="fyp-detail-row"><span>Score</span><strong>{score}/100</strong></div>}<p>{comment}</p><button type="button" className="primary-btn" disabled={busy} onClick={confirm}><CheckCircle2 size={18} /> {isRemote ? 'Confirm and save review' : 'Confirm local demo update'}</button></div>}
      {saveError && <p className="fyp-alert" role="alert">{saveError}</p>}{saved && <p className="fyp-success" role="status"><CheckCircle2 size={18} /> {isRemote ? 'Evaluation saved to the development API.' : 'Demo feedback recorded in this tab. No student was notified.'}</p>}
    </Card><Card title="Previous reviews" className="fyp-panel"><div className="fyp-feedback-list">{record.feedback.map(item => <article key={item.id} className="fyp-feedback-row"><div className="fyp-feedback-top"><MessageSquareText size={18} /><strong>{item.milestone}</strong><span>{item.decision}</span></div><p>{item.comment}</p><small>{item.by} · {item.date}</small></article>)}</div></Card></div>}
    <DemoNote>{isRemote ? 'Review actions are protected by supervisor assignment and coordinator/admin permissions. This is a local development API; no student notification is sent.' : 'This route is an open UI demonstration with sample feedback and no real grading authority.'}</DemoNote>
  </section>;
}
