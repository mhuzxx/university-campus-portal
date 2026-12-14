import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../auth/AuthContext.jsx';
import { api } from '../api/client.js';
import { complaints as seedCases } from '../data/demo.js';
import { applyDemoUpdate, makeDemoComplaint } from './complaintUtils.js';

const ComplaintContext = createContext(null);
const LOCAL_KEY = 'university-complaint-demo-v1';
const STATUS_LABELS = { submitted: 'Submitted', under_review: 'Under Review', in_progress: 'In Progress', resolved: 'Resolved' };
const STATUS_VALUES = Object.fromEntries(Object.entries(STATUS_LABELS).map(([key, value]) => [value, key]));

function localInitial() {
  try {
    const saved = sessionStorage.getItem(LOCAL_KEY);
    if (saved) {
      const savedCases = JSON.parse(saved);
      if (Array.isArray(savedCases)) {
        const mergedSeeds = seedCases.map(item => {
          const prior = savedCases.find(savedCase => savedCase.id === item.id);
          const reviewEvent = { label: 'Staff review', detail: `${item.reviewer}: ${item.reviewNote}`, at: 'Sample review' };
          const history = prior?.history ? [...prior.history] : [];
          if (!history.some(event => event.label === reviewEvent.label)) history.push(reviewEvent);
          return prior ? { ...item, ...prior, description: item.description, reviewNote: item.reviewNote, reviewer: item.reviewer, history } : { ...item, history: [{ label: item.status, detail: 'Synthetic sample record.', at: 'Sample data' }, reviewEvent] };
        });
        return [...mergedSeeds, ...savedCases.filter(item => !seedCases.some(seed => seed.id === item.id))];
      }
    }
  } catch { /* Storage can be unavailable in private browser contexts. */ }
  return seedCases.map((item, index) => ({
    ...item,
    department: 'Computer Science', priority: 'Normal', attachmentName: '',
    createdAt: new Date(Date.now() - index * 86400000).toISOString(),
    history: [
      { label: item.status, detail: 'Synthetic sample record.', at: 'Sample data' },
      { label: 'Staff review', detail: `${item.reviewer}: ${item.reviewNote}`, at: 'Sample review' },
    ],
  }));
}

function mapRemote(issue) {
  return {
    apiId: issue.id, id: issue.reference, title: issue.title, description: issue.description,
    reporterName: issue.submitter_name || issue.owner?.name || 'Student account',
    reporterRollNumber: issue.submitter_roll_number || issue.owner?.roll_number || '',
    category: issue.category_name || issue.predicted_category_name || 'Pending review', categoryId: issue.category,
    predictedCategory: issue.predicted_category_name || '',
    unit: issue.handling_unit_name || 'Pending human review', unitId: issue.handling_unit,
    status: STATUS_LABELS[issue.status] || 'Submitted', location: issue.campus_location,
    department: issue.student_department,
    priority: ({low:'Low',medium:'Medium',high:'High'})[issue.priority] || 'Medium',
    modelScore: issue.prediction_score, modelVersion: issue.model_version,
    needsHumanReview: issue.needs_human_review, routingState: issue.routing_state,
    attachments: (issue.attachments || []).map(item => ({...item, downloadUrl: `/api/complaints/${issue.id}/attachments/${item.id}/download/`})),
    attachmentName: issue.attachments?.[0]?.original_name || '', createdAt: issue.created_at,
    history: (issue.audit_events || []).map(event => {
      const details = event.details || {};
      const labels = {submitted:'Submitted',classified:'AI classification',routed:'Department routing',overridden:'Human review/override',status_changed:'Status changed',notification:'Notification'};
      const message = event.event_type === 'classified'
        ? `Suggested ${details.predicted_category || 'no category'} / ${details.priority || 'no priority'}${details.model_version ? ` (${details.model_version})` : ' (no model installed)'}`
        : event.event_type === 'overridden'
          ? `${details.old_category_id ?? 'Unclassified'} → ${details.new_category_id}; ${details.old_priority || '—'} → ${details.new_priority}${details.reason ? `; ${details.reason}` : ''}`
          : event.event_type === 'status_changed' ? `${details.old_status} → ${details.new_status}${details.note ? `; ${details.note}` : ''}`
            : event.event_type === 'routed' ? `Assigned to handling unit ${details.handling_unit_id}`
              : event.event_type === 'notification' ? `${details.notification}: ${details.result}` : 'Complaint submitted.';
      return { label: labels[event.event_type] || event.event_type, detail: message, at: new Date(event.created_at).toLocaleString() };
    }),
  };
}

export function ComplaintProvider({ children }) {
  const { user, loading: authLoading } = useAuth();
  const [cases, setCases] = useState([]);
  const [categories, setCategories] = useState([]);
  const [handlingUnits, setHandlingUnits] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const isRemote = Boolean(user || authLoading);

  useEffect(() => {
    let active = true;
    if (authLoading) {
      setCases([]); setCategories([]); setHandlingUnits([]); setLoading(true);
      return () => { active = false; };
    }
    if (!user) {
      setCases(localInitial()); setCategories([]); setHandlingUnits([]); setError(''); setLoading(false);
      return () => { active = false; };
    }
    setCases([]); setCategories([]); setHandlingUnits([]);
    setLoading(true); setError('');
    Promise.all([api.get('/api/complaints/'), api.get('/api/categories/'), api.get('/api/handling-units/')])
      .then(([complaintData, categoryData, unitData]) => {
        if (!active) return;
        setCases((complaintData.results || complaintData).map(mapRemote));
        setCategories(categoryData.results || categoryData);
        setHandlingUnits(unitData.results || unitData);
      })
      .catch(err => { if (active) setError(err.message || 'Could not load university records.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [user, authLoading]);

  useEffect(() => {
    if (isRemote) return;
    try { sessionStorage.setItem(LOCAL_KEY, JSON.stringify(cases)); } catch { /* Local demo remains usable without storage. */ }
  }, [cases, isRemote]);

  const createComplaint = useCallback(async (form, attachment = null) => {
    if (!user) {
      const payload = {
        name: form.name.trim(), roll_number: form.roll_number.trim(),
        title: form.title.trim(), description: form.description.trim(), campus_location: form.location.trim(),
      };
      let created;
      if (attachment) {
        const body = new FormData();
        Object.entries(payload).forEach(([key, value]) => body.append(key, value));
        body.append('attachment', attachment);
        created = await api.upload('/api/public/complaints/', body);
      } else created = await api.post('/api/public/complaints/', payload);
      return { id: created.reference, accessCode: created.access_code, public: true };
    }
    if (user.role !== 'student') throw new Error('Only student accounts can submit complaints.');
    const payload = { title: form.title.trim(), description: form.description.trim(), campus_location: form.location.trim() };
    let created;
    if (attachment) {
      const body = new FormData();
      Object.entries(payload).forEach(([key, value]) => body.append(key, value));
      body.append('attachment', attachment);
      created = await api.upload('/api/complaints/', body);
    } else created = await api.post('/api/complaints/', payload);
    const mapped = mapRemote(created);
    setCases(current => [mapped, ...current]);
    return { id: mapped.id, public: false };
  }, [user, categories]);

  const updateComplaint = useCallback(async (id, changes) => {
    const current = cases.find(item => item.id === id);
    if (!current) return;
    if (!user) {
      setCases(items => items.map(item => item.id === id ? applyDemoUpdate(item, changes) : item));
      return;
    }
    if (!current.apiId) throw new Error('The case is not available from the connected backend.');
    const category = categories.find(item => item.name === changes.category);
    const unit = handlingUnits.find(item => item.name === changes.unit);
    if (!category || !unit) throw new Error('Choose a valid category and handling unit.');
    const updated = await api.patch(`/api/complaints/${current.apiId}/review/`, {
      category: category.id, handling_unit: unit.id,
      priority: changes.priority ? changes.priority.toLowerCase() : undefined,
      status: STATUS_VALUES[changes.status] || 'under_review', note: changes.note || '',
    });
    const mapped = mapRemote(updated);
    setCases(items => items.map(item => item.id === id ? mapped : item));
  }, [cases, user, categories, handlingUnits]);

  const deleteComplaint = useCallback(async id => {
    if (!user || !(user.is_superuser || user.role === 'university_admin' || user.role === 'service_agent')) {
      throw new Error('Only complaint staff can remove a complaint.');
    }
    const current = cases.find(item => item.id === id);
    if (!current?.apiId) throw new Error('This complaint is not available from the connected backend.');
    await api.delete(`/api/complaints/${current.apiId}/`);
    setCases(items => items.filter(item => item.id !== id));
  }, [cases, user]);

  const resetDemo = useCallback(() => { if (!isRemote) setCases(localInitial()); }, [isRemote]);
  const value = useMemo(() => ({ cases, categories, handlingUnits, loading, error, isRemote, createComplaint, updateComplaint, deleteComplaint, resetDemo }), [cases, categories, handlingUnits, loading, error, isRemote, createComplaint, updateComplaint, deleteComplaint, resetDemo]);
  return <ComplaintContext.Provider value={value}>{children}</ComplaintContext.Provider>;
}

export function useComplaints() {
  const value = useContext(ComplaintContext);
  if (!value) throw new Error('useComplaints must be used inside ComplaintProvider.');
  return value;
}
