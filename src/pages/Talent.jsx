import { useCallback, useEffect, useState } from 'react';
import { BriefcaseBusiness, Check, ShieldCheck } from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { Card, DemoNote } from '../components/UI.jsx';
import { useFYP } from '../state/FYPStore.jsx';

const unwrap = data => data?.results || data || [];

export default function Talent() {
  const { user } = useAuth();
  const { record, projects, selectProject, closeProject, canManage } = useFYP();
  const [profiles, setProfiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const industry = user?.role === 'industry_user';
  const coordinator = user?.is_superuser || ['fyp_coordinator', 'university_admin'].includes(user?.role);
  const refresh = useCallback(async () => {
    setBusy(true); setError('');
    try { setProfiles(unwrap(await api.get('/api/talent-profiles/'))); }
    catch (err) { setError(err.message || 'Could not load talent profiles.'); }
    finally { setBusy(false); }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);
  async function action(profile, endpoint, body = {}) {
    setError('');
    try { await api.post(`/api/talent-profiles/${profile.id}/${endpoint}/`, body); await refresh(); }
    catch (err) { setError(err.message || 'Could not update the talent profile.'); }
  }
  async function closeSelectedProject() {
    setError(''); setNotice('');
    try { await closeProject(record.remoteProjectId); await refresh(); setNotice('FYP closed and talent scores calculated.'); }
    catch (err) { setError(err.message || 'Project cannot be closed yet.'); }
  }
  return <section className="view fyp-v3">
    <div className="fyp-section-heading"><div><div className="fyp-eyebrow">FYP OUTCOMES · CONSENT CONTROLLED</div><h2>{industry ? 'Industry talent directory' : coordinator ? 'Talent profile review' : 'My talent profile'}</h2><p>{industry ? 'Profiles shown here were shared by their owners and approved by an FYP coordinator.' : 'Final project scores are calculated from supervisor evaluation, technology complexity, and configured GPA weights.'}</p></div><span className="fyp-header-status">{profiles.length} profiles</span></div>
    {canManage && <Card title="Calculate final FYP talent scores" className="fyp-panel"><div className="fyp-fields"><label>Project<select value={record.remoteProjectId || ''} onChange={event=>selectProject(Number(event.target.value))}>{projects.map(project=><option key={project.id} value={project.id}>{project.title}</option>)}</select></label><p className="fyp-muted">Closing requires every milestone to be completed with a supervisor score and GPA for each member when GPA is required.</p><button className="primary-btn" type="button" disabled={!record.remoteProjectId || record.project.isCompleted} onClick={closeSelectedProject}>{record.project.isCompleted?'Project closed':'Close project and calculate scores'}</button></div></Card>}
    {busy && <p role="status" className="fyp-muted">Loading approved FYP results…</p>}{error && <p role="alert" className="fyp-alert">{error}</p>}{notice&&<p role="status" className="fyp-success">{notice}</p>}
    <div className="fyp-overview-grid">{profiles.map((profile, index) => <Card key={profile.id} title={`${index + 1}. ${profile.student_name || 'Your profile'}`} className="fyp-panel">
      <div className="fyp-detail-row"><span>Project</span><strong>{profile.project_title}</strong></div>
      <div className="fyp-detail-row"><span>Technologies</span><strong>{profile.project_technologies || 'Not provided'}</strong></div>
      {profile.session && <div className="fyp-detail-row"><span>Academic session</span><strong>{profile.session}</strong></div>}
      <div className="fyp-detail-row"><span>Final talent score</span><strong>{profile.total_score}/100</strong></div>
      {!industry && <><div className="fyp-detail-row"><span>Supervisor evaluation</span><strong>{profile.evaluation_score}/100</strong></div><div className="fyp-detail-row"><span>Technology score</span><strong>{profile.technology_score}/100</strong></div><div className="fyp-detail-row"><span>GPA component</span><strong>{profile.gpa_score}/100</strong></div></>}
      {!industry && !coordinator && <div className="fyp-action-grid"><button className="primary-btn" type="button" onClick={() => action(profile, 'consent', { granted: !profile.student_consent })}><ShieldCheck size={17}/>{profile.student_consent ? 'Withdraw industry consent' : 'Share with approved industry users'}</button><p className="fyp-muted">Sharing requires coordinator approval. Withdrawing consent removes this profile from industry results.</p></div>}
      {coordinator && <div className="fyp-action-grid"><p className="fyp-muted">Student consent: {profile.student_consent ? 'Granted' : 'Not granted'} · Approval: {profile.approved_at ? 'Active' : 'Pending'}</p>{profile.student_consent && !profile.approved_at && <button className="primary-btn" type="button" onClick={() => action(profile, 'approve')}><Check size={17}/>Approve industry visibility</button>}</div>}
      {industry && <p className="fyp-muted"><BriefcaseBusiness size={16}/> GPA and private evaluation components are not shared with industry accounts.</p>}
    </Card>)}</div>
    {!profiles.length && !busy && <Card title={industry ? 'No approved talent profiles yet' : 'No final score yet'}><p>{industry ? 'Students must complete their FYP, grant sharing consent, and receive coordinator approval before appearing here.' : coordinator ? 'Talent profiles are generated when a coordinator closes a fully evaluated project.' : 'Your coordinator will calculate this profile after all milestones have been completed and scored.'}</p></Card>}
    <DemoNote>Ranking uses configurable 50% supervisor scores, 30% technology complexity, and 20% GPA by default. Industry access shows only the approved final profile fields.</DemoNote>
  </section>;
}
