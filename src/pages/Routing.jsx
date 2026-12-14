import { useMemo, useState } from 'react';
import { Card, Chip, DemoNote } from '../components/UI.jsx';
import { api } from '../api/client.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { useComplaints } from '../state/ComplaintStore.jsx';

const demoCategories = ['Facilities', 'IT Support', 'Academic Affairs', 'Transport', 'Other'];
const demoUnits = ['IT Support', 'Academic Affairs', 'Hostel Management', 'Transport', 'Facilities', 'General Triage'];
const demoSuggestion = issue => {
  const text = `${issue.title} ${issue.category} ${issue.description || ''}`.toLowerCase();
  if (/projector|computer|wifi|network|software|it support/.test(text)) return { category: 'IT Support', score: 0.93 };
  if (/bus|transport|shuttle/.test(text)) return { category: 'Transport', score: 0.67 };
  if (/academic|class|course/.test(text)) return { category: 'Academic Affairs', score: 0.58 };
  if (/library|washroom|clean|air|ac|facilit/.test(text)) return { category: 'Facilities', score: 0.62 };
  return { category: 'Other', score: 0.41 };
};

export default function Routing() {
  const { user } = useAuth();
  const { cases, updateComplaint, categories: apiCategories, handlingUnits: apiUnits, isRemote, loading, error } = useComplaints();
  const categories = isRemote && apiCategories.length ? apiCategories.map(item => item.name) : demoCategories;
  const units = isRemote && apiUnits.length ? apiUnits.map(item => item.name) : demoUnits;
  const canReview = Boolean(user?.is_superuser || ['service_agent', 'university_admin'].includes(user?.role));
  const [drafts, setDrafts] = useState({});
  const [saved, setSaved] = useState({});
  const [suggestions, setSuggestions] = useState({});
  const [suggestionErrors, setSuggestionErrors] = useState({});
  const [suggestionLoading, setSuggestionLoading] = useState({});
  const items = useMemo(() => cases.filter(issue => issue.status !== 'Resolved'), [cases]);

  function currentDraft(issue) {
    return drafts[issue.id] || {
      category: categories.includes(issue.category) ? issue.category : (categories[0] || 'Other'),
      unit: units.includes(issue.unit) ? issue.unit : '', priority: issue.priority || 'Low', note: '',
    };
  }
  function changeDraft(issue, key, value) {
    setDrafts(current => ({ ...current, [issue.id]: { ...currentDraft(issue), [key]: value } }));
    setSaved(current => ({ ...current, [issue.id]: false }));
  }
  async function requestSuggestion(issue) {
    setSuggestionLoading(current => ({ ...current, [issue.id]: true }));
    setSuggestionErrors(current => ({ ...current, [issue.id]: '' }));
    try {
      const result = await api.post('/api/triage/suggest/', { text: `${issue.title}\n${issue.description || ''}` });
      setSuggestions(current => ({ ...current, [issue.id]: { category: result.category_suggestion, priority: result.priority_suggestion, unit: result.suggested_unit, score: result.score, version: result.model_version, datasetKind: result.dataset_kind } }));
    } catch (err) { setSuggestionErrors(current => ({ ...current, [issue.id]: err.message || 'The experimental classifier is unavailable.' })); }
    finally { setSuggestionLoading(current => ({ ...current, [issue.id]: false })); }
  }
  async function saveReview(event, issue) {
    event.preventDefault();
    const draft = currentDraft(issue);
    const status = issue.status === 'Submitted' ? 'Under Review' : issue.status;
    try {
      await updateComplaint(issue.id, { category: draft.category, unit: draft.unit, priority: draft.priority, status, note: draft.note });
      setSaved(current => ({ ...current, [issue.id]: true }));
    } catch (err) { setSaved(current => ({ ...current, [issue.id]: err.message || 'Could not save this review.' })); }
  }

  if (isRemote && !canReview) return <section className="view wide-view routing-view"><Card title="Service staff access required"><p>Complaint routing is restricted to service agents assigned to the handling unit, university administrators, and their authorized supervisors.</p></Card></section>;

  return <section className="view wide-view routing-view">
    <div className="admin-heading"><div><p className="demo-label">SERVICE DESK / HUMAN REVIEW</p><h2>Complaint routing review</h2><p>{isRemote ? 'Verify AI suggestions, urgency and department mapping, then record your decision.' : 'Review sample cases and manually confirm an example route.'}</p></div><Chip>{isRemote ? 'Connected API' : 'Frontend demonstration'}</Chip></div>
    {loading && <p className="phase2-muted" role="status">Loading complaint queue…</p>}{error && <p className="phase2-error" role="alert">{error}</p>}
    <Card title="Human review queue" action={<Chip>{items.length} open {items.length === 1 ? 'case' : 'cases'}</Chip>}>
      {items.length === 0 ? <p className="empty-state">{isRemote ? 'No open complaints are available to review.' : 'No sample complaints are waiting for review.'}</p> : <div className="review-queue">
        {items.map(issue => {
          const suggestion = isRemote ? suggestions[issue.id] : demoSuggestion(issue);
          const draft = currentDraft(issue);
          return <article className="routing-review" key={issue.id}>
            <div className="routing-case-heading"><div><span className="routing-case-id">{issue.id} · {issue.location}</span><h3>{issue.title}</h3><p className="phase2-muted">Submitted by {issue.reporterName} {issue.reporterRollNumber&&`· Roll no. ${issue.reporterRollNumber}`}</p></div>{isRemote ? <button type="button" className="secondary-btn" disabled={suggestionLoading[issue.id]} onClick={() => requestSuggestion(issue)}>{suggestionLoading[issue.id] ? 'Checking…' : 'Request category suggestion'}</button> : <span className={`review-confidence ${suggestion.score < 0.7 ? 'low' : ''}`}>Synthetic example · {Math.round(suggestion.score * 100)}%</span>}</div>
            {suggestion && <p className="routing-suggestion">Model suggestion: <strong>{suggestion.category}</strong>{isRemote && <> · Priority: <strong>{suggestion.priority}</strong> · Suggested unit: <strong>{suggestion.unit || 'Not mapped'}</strong> <span className="review-confidence low">Raw model score · {Math.round(suggestion.score * 100)}%</span><span> · {suggestion.version}</span>{suggestion.datasetKind==='synthetic_demo'&&<span className="review-confidence low">Synthetic multilingual test data · confirm manually</span>}</>}</p>}
            {suggestionErrors[issue.id] && <p className="phase2-error" role="status">Suggestion unavailable: {suggestionErrors[issue.id]}</p>}
            <form className="routing-form" onSubmit={event => saveReview(event, issue)}>
              <label>Confirmed category<select value={draft.category} onChange={event => changeDraft(issue, 'category', event.target.value)}>{categories.map(category => <option key={category}>{category}</option>)}</select></label>
              <label>Confirmed priority<select value={draft.priority} onChange={event => changeDraft(issue, 'priority', event.target.value)}>{['High','Medium','Low'].map(priority => <option key={priority}>{priority}</option>)}</select></label>
              <label>Handling unit<select required value={draft.unit} onChange={event => changeDraft(issue, 'unit', event.target.value)}><option value="">Choose handling unit</option>{units.map(unit => <option key={unit}>{unit}</option>)}</select></label>
              <label className="routing-note">Review note / override reason * <input required value={draft.note} onChange={event => changeDraft(issue, 'note', event.target.value)} maxLength={1000} placeholder={isRemote ? 'Explain your decision or any override' : 'Add a review note'} /></label>
              <button type="submit" className="primary-btn">Save human review</button>
            </form>
            {saved[issue.id] && <p className={saved[issue.id] === true ? 'fyp-success' : 'phase2-error'} role="status">{saved[issue.id] === true ? (isRemote ? 'Human review saved to the development backend.' : 'Review saved in this browser demo. No real case was assigned.') : saved[issue.id]}</p>}
          </article>;
        })}
      </div>}
    </Card>
    <Card title="Routing reference" className="routing-rules"><p className="phase2-muted">The category names and handling-unit mappings are editable development baselines. Confirm them with university policy owners before enabling any automatic assignment.</p><DemoNote>{isRemote ? 'The endpoint uses an approved trained artifact when one is installed. Without it, cases stay in manual review. Scores must be evaluated on held-out approved data; staff confirm every category and unit.' : 'This browser preview uses example predictions only; live accounts use the authenticated API.'}</DemoNote></Card>
  </section>;
}
