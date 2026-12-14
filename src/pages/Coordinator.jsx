import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, UsersRound, BookOpenCheck, ArrowUpRight } from 'lucide-react';
import { Card, DemoNote } from '../components/UI.jsx';
import { useFYP } from '../state/FYPStore.jsx';
import { FACULTY, groupValidation } from '../state/fypUtils.js';
import FYPNav from '../components/FYPNav.jsx';

export default function Coordinator() {
  const { record, projects, groups, students, searchStudents, createGroup, supervisors, selectProject, assignSupervisor, decideProposal, isRemote, canManage, loading, error } = useFYP();
  const [choice, setChoice] = useState(record.supervisor);
  const [decision, setDecision] = useState(record.proposalDecision);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [groupCode, setGroupCode] = useState('');
  const [groupQuery, setGroupQuery] = useState('');
  const [groupMembers, setGroupMembers] = useState([]);
  const [groupMessage, setGroupMessage] = useState('');
  const groupError = groupValidation(record.members);
  useEffect(() => { setChoice(record.supervisor); setDecision(record.proposalDecision); }, [record.supervisor, record.proposalDecision]);
  useEffect(() => {
    if (!isRemote || !canManage) return undefined;
    const timer = setTimeout(() => searchStudents(groupQuery), 250);
    return () => clearTimeout(timer);
  }, [groupQuery, isRemote, canManage, searchStudents]);

  async function createGroupSubmit(event) {
    event.preventDefault(); setGroupMessage(''); setBusy(true);
    try {
      await createGroup(groupCode, groupMembers);
      setGroupCode(''); setGroupMembers([]); setGroupMessage('CS group created. Students can now prepare a proposal draft.');
    } catch (err) { setGroupMessage(err.message || 'Could not create the CS group.'); }
    finally { setBusy(false); }
  }

  async function save(event) {
    event.preventDefault(); setMessage('');
    if (groupError) { setMessage(groupError); return; }
    setBusy(true);
    try {
      if (choice && choice !== record.supervisor) await assignSupervisor(choice);
      if (decision !== record.proposalDecision) await decideProposal(decision);
      setMessage(isRemote ? 'Supervisor and proposal review changes saved to the development backend.' : 'Coordinator demo decisions updated locally. No official approval occurred.');
    } catch (err) { setMessage(err.message || 'Could not save coordinator changes.'); }
    finally { setBusy(false); }
  }

  const visibleProjects = projects.length ? projects : [];
  const facultyOptions = isRemote ? supervisors.map(item => item.name) : FACULTY;

  return <section className="view fyp-v3"><FYPNav />
    <div className="fyp-section-heading"><div><div className="fyp-eyebrow">CS DEPARTMENT / COORDINATOR {isRemote ? 'WORKSPACE' : 'DEMO'}</div><h2>Proposals & supervisor allocation</h2><p>Verify Computer Science group membership, review proposals and allocate authorized faculty. Each student belongs to one group and receives that group’s supervisor; supervisors can guide multiple groups.</p></div><span className="fyp-header-status">CS department only</span></div>
    {loading && <p className="phase2-muted" role="status">Loading coordinator queue…</p>}
    {error && <p className="phase2-error" role="alert">{error}</p>}
    {isRemote && canManage && <Card title="Create a Computer Science group" className="fyp-panel"><form className="fyp-fields" onSubmit={createGroupSubmit}><label>Group code<input required value={groupCode} onChange={event => setGroupCode(event.target.value)} maxLength={24} placeholder="CS-2027-01" /></label><label>Search active CS student accounts<input value={groupQuery} onChange={event => setGroupQuery(event.target.value)} maxLength={80} placeholder="Name or username" /></label><label>Choose 2–4 members<select multiple size={5} value={groupMembers} onChange={event => setGroupMembers(Array.from(event.target.selectedOptions, option => option.value))}>{students.map(student => <option key={student.id} value={String(student.id)}>{student.name} · {student.username}</option>)}</select></label><button className="primary-btn" type="submit" disabled={busy || groupMembers.length < 2 || groupMembers.length > 4}>{busy ? 'Creating…' : 'Create verified CS group'}</button></form>{groupMessage && <p role="status" className={groupMessage.startsWith('CS group') ? 'fyp-success' : 'fyp-alert'}>{groupMessage}</p>}{groups.length > 0 && <p className="fyp-muted">{groups.length} CS group{groups.length === 1 ? '' : 's'} are available to this coordinator account.</p>}</Card>}
    {isRemote && !canManage ? <Card title="Coordinator access required"><p>This workspace is restricted to FYP coordinators and university administrators.</p></Card> : <div className="fyp-two-cols">
      <Card title="Proposal queue" className="fyp-panel"><div className="fyp-review-queue">
        {isRemote ? visibleProjects.map(project => <button type="button" key={project.id} className={'fyp-queue-row coordinator-project-row' + (record.remoteProjectId === project.id ? ' active' : '')} onClick={() => selectProject(project.id)}>
          <span className="fyp-queue-number">{project.group_code || 'CS'}</span><span><strong>{project.title}</strong><small>Group {project.group_code} · {project.supervisor_name || 'No supervisor assigned'}</small></span><span className="fyp-status fyp-status-in-progress">{project.proposal_decision.replaceAll('_', ' ')}</span>
        </button>) : <>
          <div className="fyp-queue-row"><span className="fyp-queue-number">04</span><div><strong>{record.project.title}</strong><small>{record.members.length} CS students · {record.supervisor}</small></div><span className="fyp-status fyp-status-in-progress">{record.proposalDecision}</span></div>
          <div className="fyp-queue-row"><span className="fyp-queue-number">09</span><div><strong>Campus Navigation AI</strong><small>Group 09 · 3 CS students (sample)</small></div><span className="fyp-status fyp-status-upcoming">Needs Revision</span></div>
          <div className="fyp-queue-row"><span className="fyp-queue-number">12</span><div><strong>Learning Resource Finder</strong><small>Group 12 · 4 CS students (sample)</small></div><span className="fyp-status fyp-status-completed">Approved</span></div>
        </>}
        {isRemote && !visibleProjects.length && !loading && <p className="fyp-muted">No CS proposals are currently in the coordinator queue.</p>}
      </div>{!isRemote && <Link to="/fyp/group" className="fyp-text-link">Inspect group 04 <ArrowUpRight size={17} /></Link>}</Card>
      <div className="fyp-side-stack"><Card title={isRemote ? `Review ${record.project.group}` : 'Allocate / review group 04'} className="fyp-panel"><div className="fyp-inline-icon"><ShieldCheck size={22} /><div><strong>{groupError ? 'Group needs review' : isRemote ? 'Backend group membership' : 'CS eligibility fields complete'}</strong><p>{groupError || (isRemote ? `${record.members.length} verified CS accounts are linked to this group.` : 'Names, IDs and department values are locally valid; identities unverified.')}</p></div></div>
        <form onSubmit={save} className="fyp-fields"><label>Assigned supervisor<select value={choice} onChange={event => setChoice(event.target.value)}><option value="">Leave unassigned</option>{facultyOptions.map(item => <option key={item}>{item}</option>)}</select><small className="fyp-muted">Every student in this group shares this one supervisor. The same supervisor can be selected for other groups.</small></label><label>Proposal decision<select value={decision} onChange={event => setDecision(event.target.value)}>{record.proposalDecision === 'Draft' && <option>Draft</option>}<option>Under Review</option><option>Approved</option><option>Request Revision</option></select></label><button type="submit" className="primary-btn" disabled={busy || !!groupError || (!record.remoteProjectId && isRemote)}><BookOpenCheck size={18} /> {isRemote ? 'Save coordinator review' : 'Save local demo decision'}</button></form>
        {message && <p role="status" className={message.includes('saved') || message.includes('updated') ? 'fyp-success' : 'fyp-alert'}>{message}</p>}
      </Card><Card title="Coordinator workflow" className="fyp-panel"><div className="fyp-detail-row"><span><UsersRound size={17} /> Verify group</span><strong>CS eligibility</strong></div><div className="fyp-detail-row"><span>Review proposal</span><strong>Academic scope</strong></div><div className="fyp-detail-row"><span>Allocate faculty</span><strong>Supervisor selection</strong></div><div className="fyp-detail-row"><span>Monitor reviews</span><strong>Milestones</strong></div></Card></div></div>}
    <DemoNote>{isRemote ? 'Coordinator actions use role-checked development APIs. No email, student notification or institutional approval workflow is connected.' : 'This is coordinator UI only; no real role control, supervisor allocation or institutional approval.'}</DemoNote>
  </section>;
}
