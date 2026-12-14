import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Eye, RotateCcw, UsersRound } from 'lucide-react';
import { Card, Chip, DemoNote } from '../components/UI.jsx';
import { api } from '../api/client.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { useFYP } from '../state/FYPStore.jsx';

const seedProjects = [
  { id: 'project-1', title: 'Smart University Platform', stack: 'NLP · Web · Mobile', consent: false, approved: false, interests: 0 },
  { id: 'project-2', title: 'Accessible Campus Navigation', stack: 'Accessibility · Mapping', consent: false, approved: false, interests: 0 },
];
const unwrap = value => value?.results || value || [];

export default function Showcase() {
  const { user, loading: authLoading } = useAuth();
  const { projects: fypProjects } = useFYP();
  const [projects, setProjects] = useState(seedProjects);
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);
  const [draftId, setDraftId] = useState('');
  const [summary, setSummary] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [interests, setInterests] = useState({});
  const isRemote = Boolean(user || authLoading);
  const canManage = Boolean(user?.is_superuser || user?.role === 'fyp_coordinator' || user?.role === 'university_admin');
  const canCreate = Boolean(user?.role === 'student' || canManage);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true); setNotice('');
    try { const result = await api.get('/api/showcase/'); setProjects(unwrap(result)); }
    catch (error) { setNotice(error.message || 'Could not load showcase records.'); setProjects([]); }
    finally { setLoading(false); }
  }, [user]);

  useEffect(() => {
    if (authLoading) { setProjects([]); setLoading(true); return; }
    if (!user) { setProjects(seedProjects); setNotice(''); setLoading(false); return; }
    setProjects([]); load();
  }, [user, authLoading, load]);

  const canPreview = project => isRemote ? project.is_public : project.consent && project.approved;
  const runAction = async (project, action, body = {}) => {
    setBusyId(project.id); setNotice('');
    try { await api.post(`/api/showcase/${project.id}/${action}/`, body); await load(); }
    catch (error) { setNotice(error.message || 'Could not update showcase consent or approval.'); }
    finally { setBusyId(null); }
  };

  function update(id, changes) {
    setProjects(current => current.map(project => project.id === id ? { ...project, ...changes } : project));
    setNotice('Updated only in this browser session. No project was published or shared.');
  }
  function reset() { setProjects(seedProjects); setNotice('Showcase examples reset for this browser session.'); }

  async function createDraft(event) {
    event.preventDefault();
    const project = fypProjects.find(item => String(item.id) === String(draftId));
    if (!project || summary.trim().length < 20) { setNotice('Choose a project and enter an anonymized summary of at least 20 characters.'); return; }
    setBusyId('create'); setNotice('');
    try {
      await api.post('/api/showcase/', { project: project.id, public_summary: summary.trim(), technologies: project.technologies || '' });
      setDraftId(''); setSummary(''); await load(); setNotice('Private showcase draft created. It remains hidden until every member consents and a coordinator approves it.');
    } catch (error) { setNotice(error.message || 'Could not create a showcase draft.'); }
    finally { setBusyId(null); }
  }

  const projectOptions = useMemo(() => fypProjects.map(project => ({ ...project, label: `${project.group_code || 'CS group'} · ${project.title}` })), [fypProjects]);

  return <section className="view wide-view showcase-view">
    <div className="admin-heading"><div><p className="demo-label">STUDENT TALENT / CONSENT WORKFLOW</p><h2>Industry project showcase</h2><p>{isRemote ? 'Showcase entries stay private until every group member consents and a coordinator approves them.' : 'Sample projects remain private until student consent and coordinator approval are both recorded.'}</p></div><div className="showcase-header-actions">{isRemote && <Link className="secondary-btn" to="/public/showcase">Open public showcase</Link>}{!isRemote && <button className="secondary-btn reset-demo" type="button" onClick={reset}><RotateCcw size={16} aria-hidden="true" /> Reset demo</button>}</div></div>
    {isRemote && canCreate && projectOptions.length > 0 && <Card title="Create a private showcase draft"><form className="fyp-fields" onSubmit={createDraft}><label>CS project<select required value={draftId} onChange={event => setDraftId(event.target.value)}><option value="">Choose your project</option>{projectOptions.map(project => <option key={project.id} value={project.id}>{project.label}</option>)}</select></label><label>Anonymized public summary<textarea required minLength={20} maxLength={1200} rows={4} value={summary} onChange={event => setSummary(event.target.value)} placeholder="Describe the project without names, IDs, contact details, grades or private university information." /></label><button type="submit" className="primary-btn" disabled={busyId === 'create'}>{busyId === 'create' ? 'Saving draft…' : 'Create private draft'}</button></form></Card>}
    {isRemote && loading && <p className="phase2-muted" role="status">Loading role-scoped showcase entries…</p>}
    <div className="showcase-projects">
      {projects.map(project => {
        const preview = canPreview(project);
        const consent = isRemote ? project.my_consent : project.consent;
        const approved = isRemote ? project.approved_at != null : project.approved;
        const title = isRemote ? project.project_title : project.title;
        const stack = isRemote ? project.technologies : project.stack;
        const allConsented = isRemote && project.member_count > 0 && project.consent_count === project.member_count;
        return <Card key={project.id} title={title} action={<Chip>{preview ? 'Eligible for preview' : 'Private'}</Chip>}>
          <p className="showcase-stack">{stack} <span>· {isRemote ? `Group ${project.group_code}` : 'Sample project'}</span></p>
          <div className="consent-status"><span><CheckCircle2 size={17} aria-hidden="true" /> Your student consent</span><strong>{consent ? (isRemote ? 'Granted' : 'Granted in demo') : 'Not granted'}</strong></div>
          <div className="consent-status"><span><CheckCircle2 size={17} aria-hidden="true" /> Coordinator approval</span><strong>{approved ? (isRemote ? 'Approved' : 'Approved in demo') : 'Not approved'}</strong></div>
          {isRemote ? <div className="showcase-actions">
            {user?.role === 'student' && <button type="button" className={consent ? 'secondary-btn' : 'primary-btn'} disabled={busyId === project.id} onClick={() => runAction(project, 'consent', { granted: !consent })}>{consent ? 'Withdraw my consent' : 'Grant my consent'}</button>}
            {canManage && <button type="button" className={approved ? 'secondary-btn' : 'primary-btn'} disabled={busyId === project.id || (!approved && !allConsented)} onClick={() => runAction(project, approved ? 'revoke-approval' : 'approve')}>{approved ? 'Revoke coordinator approval' : allConsented ? 'Approve private entry' : `${project.consent_count}/${project.member_count} consents`}</button>}
          </div> : <div className="showcase-actions"><button type="button" className={project.consent ? 'secondary-btn' : 'primary-btn'} onClick={() => update(project.id, { consent: !project.consent, approved: project.consent ? false : project.approved })}>{project.consent ? 'Revoke sample consent' : 'Grant sample consent'}</button><button type="button" className={project.approved ? 'secondary-btn' : 'primary-btn'} disabled={!project.consent} onClick={() => update(project.id, { approved: !project.approved })}>{project.approved ? 'Remove coordinator approval' : 'Record coordinator approval'}</button></div>}
          {preview ? <div className="public-preview" aria-live="polite"><h3><Eye size={17} aria-hidden="true" /> Eligible public preview</h3><p>{isRemote ? project.public_summary : project.title}</p><small>No student identity or private academic information is shown.</small>{!isRemote && <><button type="button" className="secondary-btn" onClick={() => { update(project.id, { interests: project.interests + 1 }); setInterests(current => ({ ...current, [project.id]: (current[project.id] || 0) + 1 })); }}>Record sample recruiter interest <UsersRound size={16} aria-hidden="true" /></button><small>{project.interests + (interests[project.id] || 0)} sample interest {(project.interests + (interests[project.id] || 0)) === 1 ? 'entry' : 'entries'} · local only</small></>}</div> : <p className="private-note">{isRemote ? `Private until every group member consents (${project.consent_count}/${project.member_count}) and the coordinator approves.` : 'This sample stays hidden until both consent and approval are present.'}</p>}
        </Card>;
      })}
      {isRemote && !loading && projects.length === 0 && <Card title="No showcase entries"><p className="phase2-muted">No entries are available to your role yet. CS group members or a coordinator can create a private draft from an authorized project.</p></Card>}
    </div>
    {notice && <p role="status" className="supporting-note showcase-notice">{notice}</p>}
    <DemoNote>{isRemote ? 'Consent is recorded for the signed-in CS group member. Withdrawal immediately removes coordinator approval. The backend only marks an entry public after unanimous consent and approval; no recruiter-interest service is connected.' : 'Consent and approval states are simulated and do not publish data. Never use real student work or identity here without consent and authorized approval.'}</DemoNote>
  </section>;
}
