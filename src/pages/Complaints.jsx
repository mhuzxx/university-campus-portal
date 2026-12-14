import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardList, CheckCircle2, ChevronRight, Plus, Search, SlidersHorizontal, RefreshCw, ListChecks, Clock3, ClipboardCheck, Trash2 } from 'lucide-react';
import { useComplaints } from '../state/ComplaintStore.jsx';
import { useAuth } from '../auth/AuthContext.jsx';
import { filterComplaints } from '../state/complaintUtils.js';
import { Card, Chip, DemoNote } from '../components/UI.jsx';

const categories = ['All categories', 'Facilities', 'IT Support', 'Transport', 'Academic Affairs', 'Other / Manual Review'];

export default function Complaints() {
  const { cases, resetDemo, deleteComplaint, isRemote, loading, error } = useComplaints();
  const { user } = useAuth();
  const canDelete = Boolean(user && (user.is_superuser || user.role === 'university_admin' || user.role === 'service_agent'));
  const [filter, setFilter] = useState('All');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All categories');
  const [deletingId, setDeletingId] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const filtered = useMemo(() => filterComplaints(cases,{status:filter,category,query}), [cases, filter, category, query]);
  const active = cases.filter(c => c.status !== 'Resolved').length;
  const inReview = cases.filter(c => c.status === 'Under Review').length;
  const resolved = cases.filter(c => c.status === 'Resolved').length;
  const selected = filtered[0];
  async function removeComplaint(complaint) {
    if (!window.confirm(`Remove ${complaint.id} from active complaint lists? Its audit history will be retained.`)) return;
    setDeletingId(complaint.id);
    setDeleteError('');
    try { await deleteComplaint(complaint.id); }
    catch (err) { setDeleteError(err.message || 'Could not remove this complaint.'); }
    finally { setDeletingId(''); }
  }
  return <section className="view phase2-view">
    <div className="phase2-toolbar">
      <div className="phase2-toolbar-title"><strong>Complaint Center</strong><span>{cases.length} {isRemote ? 'university records' : 'example requests'} · {active} active</span></div>
      <Link className="primary-btn" to="/complaints/new"><Plus size={20}/> New Complaint</Link>
    </div>
    <div className="uni-insights" aria-label="Complaint overview demo statistics">
      <div className="uni-insight uni-insight-blue"><span className="uni-insight-symbol" aria-hidden="true"><ListChecks size={24}/></span><div><small>Total Requests</small><strong>{cases.length}</strong><span>{isRemote ? 'Visible to your account' : 'All sample cases'}</span></div></div>
      <div className="uni-insight uni-insight-amber"><span className="uni-insight-symbol" aria-hidden="true"><Clock3 size={24}/></span><div><small>Active Cases</small><strong>{active}</strong><span>Currently open</span></div></div>
      <div className="uni-insight uni-insight-violet"><span className="uni-insight-symbol" aria-hidden="true"><ClipboardCheck size={24}/></span><div><small>Under Review</small><strong>{inReview}</strong><span>In review queue</span></div></div>
      <div className="uni-insight uni-insight-teal"><span className="uni-insight-symbol" aria-hidden="true"><CheckCircle2 size={24}/></span><div><small>Resolved</small><strong>{resolved}</strong><span>Completed cases</span></div></div>
    </div>
    <div className="phase2-filters" aria-label="Filter complaints">
      <div className="filters" role="group" aria-label="Complaint status">
        {['All','Open','Resolved'].map(x=><button key={x} type="button" aria-pressed={filter === x} className={'filter-btn'+(filter===x?' selected':'')} onClick={()=>setFilter(x)}>{x}</button>)}
      </div>
      <label className="phase2-search"><Search size={19} aria-hidden="true"/><span className="sr-only">Search complaint</span><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search by issue or ID..."/></label>
      <label className="phase2-select-label"><SlidersHorizontal size={19} aria-hidden="true"/><span className="sr-only">Filter by category</span><select value={category} onChange={e=>setCategory(e.target.value)}>{categories.map(x=><option key={x}>{x}</option>)}</select></label>
    </div>
    <div className="phase2-columns">
      <Card title="My Complaints" action={<Chip>{filtered.length} shown</Chip>} className="phase2-card">
        {filtered.length ? <ul className="phase2-case-list">{filtered.map(c=><li key={c.id}>
          <div className="phase2-case-row">
          <Link className="phase2-case" data-status={c.status} to={'/complaints/'+encodeURIComponent(c.id)}>
            <span className="phase2-case-icon">{c.status==='Resolved'?<CheckCircle2 size={25}/>:<ClipboardList size={25}/>}</span>
            <span className="phase2-case-info"><strong>{c.title}</strong><small>{c.id} · {c.location}</small><span className={'phase2-status '+(c.status==='Resolved'?'is-resolved':c.status==='In Progress'?'is-progress':c.status==='Under Review'?'is-review':'')}>{c.status}</span></span>
            <ChevronRight size={20} className="phase2-chevron"/>
          </Link>
          {canDelete&&<button type="button" className="phase2-delete-button" onClick={()=>removeComplaint(c)} disabled={deletingId===c.id} aria-label={`Delete complaint ${c.id}`} title="Remove complaint">
            <Trash2 size={18} aria-hidden="true"/><span>{deletingId===c.id?'Removing…':'Delete'}</span>
          </button>}
          </div>
        </li>)}</ul> : <div className="phase2-empty">No complaints match your filters. Try a different category or search.</div>}
        {deleteError&&<p className="phase2-error" role="alert">{deleteError}</p>}
      </Card>
      <div className="phase2-side-stack">
        <Card title="Selected Request" className="phase2-card">
          {selected ? <>
            <span className="phase2-kicker">{selected.id}</span>
            <h3 className="phase2-selected-title">{selected.title}</h3>
            <p className="phase2-muted">Category: {selected.category}</p>
            <p className="phase2-muted">Handling unit: {selected.unit}</p>
            <span className={'phase2-status '+(selected.status==='Resolved'?'is-resolved':selected.status==='In Progress'?'is-progress':selected.status==='Under Review'?'is-review':'')}>{selected.status}</span>
            <div className="phase2-review-note"><strong>Review · {selected.reviewer}</strong><p>{selected.reviewNote}</p></div>
            <Link to={'/complaints/'+encodeURIComponent(selected.id)} className="secondary-btn">View Tracking <ChevronRight size={19}/></Link>
          </> : <p className="phase2-muted">Select a complaint to view details.</p>}
        </Card>
      {!isRemote&&<Card title="Demo Workspace" className="phase2-card">
          <p className="phase2-muted">Submission and status updates stay inside this browser tab. They are not university records.</p>
          <div className="phase2-inline-actions"><Link to="/agent/complaints" className="secondary-btn">Staff UI Demo</Link><button type="button" onClick={()=>{if(window.confirm('Reset only the sample complaints in this browser tab?'))resetDemo()}} className="phase2-text-button"><RefreshCw size={17}/> Reset demo</button></div>
        </Card>}
      </div>
    </div>
    {loading&&<p className="phase2-muted" role="status">Loading complaints…</p>}{error&&<p className="phase2-error" role="alert">{error}</p>}
    <DemoNote>{isRemote?'Complaint data is retrieved from the development backend and scoped by your signed-in role.':'Frontend-only: search and filters work locally. Staff tools are an unrestricted UI demonstration, not real authorization.'}</DemoNote>
  </section>;
}
