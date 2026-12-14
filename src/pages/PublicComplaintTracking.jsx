import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { SearchCheck, ShieldCheck } from 'lucide-react';
import { Card } from '../components/UI.jsx';
import { api, ApiError } from '../api/client.js';

export default function PublicComplaintTracking() {
  const location = useLocation();
  const [reference, setReference] = useState(location.state?.submission?.reference || '');
  const [accessCode, setAccessCode] = useState(location.state?.submission?.access_code || '');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function track(event) {
    event?.preventDefault(); setBusy(true); setError('');
    try { setResult(await api.post('/api/public/complaints/track/', { reference: reference.trim(), access_code: accessCode.trim() })); }
    catch (err) { setResult(null); setError(err instanceof ApiError ? err.message : 'Tracking service is unavailable.'); }
    finally { setBusy(false); }
  }
  useEffect(() => { if (location.state?.submission?.access_code) track(); }, []);
  return <section className="view fyp-v3">
    <div className="fyp-section-heading"><div><div className="fyp-eyebrow">COMPLAINT STATUS</div><h2>Track your complaint</h2><p>Use the complaint reference and private access code shown after submission.</p></div></div>
    {location.state?.submission?.access_code&&<Card title="Save these tracking details" className="fyp-panel"><p>Your complaint was submitted. Keep this access code private; it is needed to view its status.</p><div className="fyp-detail-row"><span>Reference</span><strong>{location.state.submission.reference}</strong></div><div className="fyp-detail-row"><span>Access code</span><strong className="break-text">{location.state.submission.access_code}</strong></div></Card>}
    <Card title="Find a complaint" className="fyp-panel"><form className="login-form" onSubmit={track}><label htmlFor="track-reference">Complaint reference<input id="track-reference" required value={reference} onChange={event=>setReference(event.target.value)} /></label><label htmlFor="track-code">Private access code<input id="track-code" required value={accessCode} onChange={event=>setAccessCode(event.target.value)} /></label>{error&&<p role="alert" className="login-error">{error}</p>}<button type="submit" className="primary-btn" disabled={busy}>{busy?'Checking…':'Check status'} <SearchCheck size={18}/></button></form></Card>
    {result&&<Card title={`Complaint ${result.reference}`} className="fyp-panel"><div className="fyp-detail-row"><span>Status</span><strong>{result.status.replaceAll('_',' ')}</strong></div><div className="fyp-detail-row"><span>Priority</span><strong>{result.priority}</strong></div><div className="fyp-detail-row"><span>Category</span><strong>{result.category_name||'Awaiting staff review'}</strong></div><div className="fyp-detail-row"><span>Handling team</span><strong>{result.handling_unit_name||'Awaiting triage'}</strong></div><p className="fyp-muted"><ShieldCheck size={16}/> Status information is shown only when both the reference and access code match.</p>{result.updates?.map(update=><p key={update.id}>{update.new_status.replaceAll('_',' ')} · {update.note||'Status updated by staff'}</p>)}</Card>}
    <Link className="fyp-text-link" to="/">Back to portal home</Link>
  </section>;
}
