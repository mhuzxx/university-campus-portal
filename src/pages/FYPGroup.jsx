import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, UserPlus, Trash2, GraduationCap } from 'lucide-react';
import { useFYP } from '../state/FYPStore.jsx';
import { groupValidation, REQUIRED_CS } from '../state/fypUtils.js';
import { Card, DemoNote } from '../components/UI.jsx';
import FYPNav from '../components/FYPNav.jsx';

export default function FYPGroup() {
  const { record, updateMembers, searchStudents, isRemote, canManage, students, loading, error } = useFYP();
  const [name, setName] = useState('');
  const [id, setId] = useState('');
  const [department, setDepartment] = useState(REQUIRED_CS);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [studentSearch, setStudentSearch] = useState('');
  const validation = groupValidation(record.members);

  useEffect(() => {
    if (!isRemote || !canManage) return undefined;
    const timer = setTimeout(() => searchStudents(studentSearch), 250);
    return () => clearTimeout(timer);
  }, [studentSearch, isRemote, canManage, searchStudents]);

  async function add(event) {
    event.preventDefault();
    const candidate = isRemote ? students.find(item => item.username === id) : null;
    const member = isRemote
      ? { name: candidate?.name || '', id: candidate?.username || '', apiId: candidate?.id, department: candidate?.department, role: 'Member' }
      : { name: name.trim(), id: id.trim().toUpperCase(), department, role: 'Member' };
    const next = [...record.members, member];
    const issue = groupValidation(next);
    if (issue) { setMessage(issue); return; }
    setBusy(true); setMessage('');
    try {
      await updateMembers(next); setName(''); setId('');
      setMessage(isRemote ? 'CS group roster updated in the development backend.' : 'CS member added to local demo roster.');
    } catch (err) { setMessage(err.message || 'Could not update the group roster.'); }
    finally { setBusy(false); }
  }

  async function remove(member) {
    const next = record.members.filter(item => item.id !== member.id);
    const issue = groupValidation(next);
    if (issue) { setMessage(issue); return; }
    setBusy(true); setMessage('');
    try { await updateMembers(next); setMessage(isRemote ? 'Student removed from the development group.' : 'Member removed from local demo roster.'); }
    catch (err) { setMessage(err.message || 'Could not update the group roster.'); }
    finally { setBusy(false); }
  }

  return <section className="view fyp-v3"><FYPNav />
    <div className="fyp-section-heading"><div><div className="fyp-eyebrow">GROUP {record.project.group} / CS ONLY</div><h2>Group & supervisor</h2><p>Review the Computer Science project team and faculty allocation.</p></div><span className="fyp-header-status">{record.members.length} students</span></div>
    {loading && <p className="phase2-muted" role="status">Loading FYP group records…</p>}
    {error && <p className="phase2-error" role="alert">{error}</p>}
    <div className="fyp-two-cols"><Card title="CS project group" className="fyp-panel">
      {record.members.length ? <div className="fyp-member-roster">{record.members.map(member => <div className="fyp-member-row" key={member.id}>
        <span className="fyp-initials">{member.name.split(' ').map(part => part[0]).join('').slice(0, 2)}</span><div><strong>{member.name}</strong><small>{member.id} · {member.department}</small></div>
        {member.role === 'Team Lead' ? <span className="fyp-member-role">Lead</span> : canManage || !isRemote ? <button type="button" className="fyp-icon-action" aria-label={`Remove ${member.name} from group`} disabled={busy} onClick={() => remove(member)}><Trash2 size={18} /></button> : <span className="fyp-member-role">Member</span>}
      </div>)}</div> : <p className="fyp-muted">No verified CS students are assigned to this group yet.</p>}
      <p className="fyp-inline-note"><ShieldCheck size={17} /> {isRemote ? 'Roster and CS department come from authenticated backend records.' : 'CS eligibility is validated against synthetic fields in this demo.'}</p>
    </Card>
      <div className="fyp-side-stack"><Card title="Assigned supervisor" className="fyp-panel"><div className="fyp-supervisor-avatar"><GraduationCap size={29} /></div><h3 className="fyp-person-name">{record.supervisor}</h3><p className="fyp-muted">{isRemote ? 'Authorized supervisor account' : 'Computer Science Faculty · Example allocation'}</p><div className="fyp-detail-row"><span>Proposal</span><strong>{record.proposalDecision}</strong></div><div className="fyp-detail-row"><span>Assignment</span><strong>Coordinator-controlled</strong></div>{!isRemote && <Link to="/coordinator" className="fyp-text-link">Open coordinator demo →</Link>}</Card>
      {(!isRemote || canManage) && <Card title="Add a CS group member" className="fyp-panel"><form onSubmit={add} className="fyp-fields">
        {isRemote ? <><label>Search active CS student<input value={studentSearch} onChange={event => setStudentSearch(event.target.value)} placeholder="Name or username" maxLength={80} /></label><label>Student account<select required value={id} onChange={event => { setId(event.target.value); setMessage(''); }}><option value="">Choose a verified account</option>{students.map(student => <option key={student.id} value={student.username}>{student.name} · {student.username}</option>)}</select></label></> : <><label>Full name<input required value={name} onChange={event => setName(event.target.value)} placeholder="Student name" maxLength={80} /></label><label>University student ID<input required value={id} onChange={event => setId(event.target.value)} placeholder="CS-2023-081" maxLength={30} /></label><label>Department<select value={department} onChange={event => setDepartment(event.target.value)}><option>Computer Science</option><option>Business Administration</option><option>Engineering</option></select></label></>}
        <button className="primary-btn" type="submit" disabled={busy || record.members.length >= 4 || (isRemote && !canManage)}><UserPlus size={18} /> {isRemote ? 'Add verified student' : 'Add sample member'}</button>
      </form><p className="fyp-muted">Maximum four students in a CS group.{isRemote ? ' Student accounts are selected from the coordinator-only directory.' : ''}</p>{message && <p className={message.includes('added') || message.includes('updated') || message.includes('removed') ? 'fyp-success' : 'fyp-alert'} role="status">{message}</p>}</Card>}
      </div>
    </div>
    <DemoNote>{isRemote ? 'Group membership changes are restricted by the backend to FYP coordinators and university administrators.' : 'This is an editable local demo; the names and student IDs are synthetic.'}</DemoNote>
  </section>;
}
