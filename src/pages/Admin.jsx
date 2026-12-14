import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { Card, Chip, DemoNote } from '../components/UI.jsx';
import { useComplaints } from '../state/ComplaintStore.jsx';

const roleRows = [
  ['Student', 'Own complaints · CS FYP workspace'],
  ['Service staff', 'Assigned complaint queue · status updates'],
  ['Supervisor', 'Assigned FYP reviews · feedback'],
  ['FYP coordinator', 'CS proposal review · group allocation'],
  ['University admin', 'University-wide overview · routing review']
];

export default function Admin() {
  const { cases, loading, error, handlingUnits: apiUnits } = useComplaints();
  const resolved = cases.filter(item => item.status === 'Resolved').length;
  const review = cases.filter(item => ['Submitted', 'Under Review'].includes(item.status)).length;
  const active = cases.length - resolved;
  const activeUnits = apiUnits.map(item => item.name);
  const byUnit = activeUnits.map(unit => ({ unit, count: cases.filter(item => item.unit === unit).length }));

  return <section className="view wide-view admin-view">
    <div className="admin-heading"><div><p className="demo-label">UNIVERSITY ADMINISTRATION / OPERATIONS</p><h2>Service overview</h2><p>Counts use complaint records visible to your signed-in account.</p></div></div>
    {loading&&<p role="status">Loading complaint metrics…</p>}{error&&<p className="phase2-error" role="alert">{error}</p>}
    <div className="stat-grid four" aria-label="Complaint summary">
      <div><b>{cases.length}</b><small>Visible complaints</small></div>
      <div><b>{active}</b><small>Open cases</small></div>
      <div><b>{resolved}</b><small>Resolved cases</small></div>
      <div><b>{review}</b><small>Awaiting staff review</small></div>
    </div>
    <div className="page-columns admin-columns">
      <Card title="Handling units" action={<Chip>Configured in database</Chip>}>
        <div>{byUnit.map(({ unit, count }) => <div key={unit} className="info-line"><span>{unit}</span><strong>{count} {count === 1 ? 'case' : 'cases'}</strong></div>)}</div>
        <Link className="secondary-btn" to="/admin/routing">Open routing review</Link>
      </Card>
      <Card title="Role workspace overview" action={<ShieldCheck size={18} aria-hidden="true" />}>
        <div className="role-overview">{roleRows.map(([role, access]) => <div className="role-row" key={role}><strong>{role}</strong><span>{access}</span></div>)}</div>
        <DemoNote>This view is available to authorized university administrators. Backend permissions also apply to API records.</DemoNote>
      </Card>
    </div>
    <DemoNote>Use the approved university database and configured mail service before operational deployment. Do not treat local development records as official university data.</DemoNote>
  </section>;
}
