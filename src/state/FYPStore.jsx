import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../api/client.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { DEFAULT_FYP } from './fypUtils.js';

const FYPContext = createContext(null);
const emptyRecord = {
  project: { title: 'No FYP project linked', domain: '', problem: '', objectives: '', stack: '', status: 'Not started', group: '—' },
  members: [], supervisor: 'Unassigned', proposalDecision: 'Draft', milestones: [], documents: [], feedback: [],
};
const titleCase = value => (value || '').toString().replaceAll('_', ' ').replace(/\b\w/g, letter => letter.toUpperCase());
const unwrap = value => value?.results || value || [];
const proposalLabel = value => ({ draft: 'Draft', under_review: 'Under Review', revision: 'Request Revision', approved: 'Approved' }[value] || titleCase(value));
const localInitial = () => structuredClone(DEFAULT_FYP);

function projectRecord(project, group, milestones, documents) {
  const technologyParts = (project?.technologies || '').split(' · ');
  const domain = technologyParts[0] || '';
  const stack = technologyParts.slice(1).join(' · ');
  const members = (group?.member_details || []).map(member => ({
    id: member.username, apiId: member.id, name: member.name || member.username,
    department: member.department, role: member.id === group?.lead ? 'Team Lead' : 'Member',
  }));
  const mappedMilestones = milestones.filter(item => !project || item.project === project.id).map(item => ({
    id: item.id, name: item.name, due: item.due_date || 'Not scheduled', status: titleCase(item.status),
    score: item.reviews?.find(review => review.score !== null && review.score !== undefined)?.score ?? null,
    detail: item.evaluation_note || item.submissions?.[0]?.submission_note || item.deliverable_hint || 'No review note recorded.',
    submissions: item.submissions || [],
  }));
  const feedback = milestones.filter(item => !project || item.project === project.id).flatMap(item => {
    if (item.reviews?.length) return item.reviews.map(review => ({
      id: `review-${review.id}`, milestone: item.name, decision: titleCase(review.new_status),
      comment: review.evaluation_note, by: review.reviewer?.first_name || review.reviewer?.username || 'Authorized reviewer',
      date: review.created_at ? new Date(review.created_at).toLocaleDateString() : 'Recorded',
    }));
    return item.evaluation_note ? [{
      id: `milestone-${item.id}`, milestone: item.name, decision: titleCase(item.status),
      comment: item.evaluation_note, by: item.reviewed_by?.first_name || item.reviewed_by?.username || 'Authorized reviewer',
      date: item.reviewed_at ? new Date(item.reviewed_at).toLocaleDateString() : 'Recorded',
    }] : [];
  }).reverse();
  const mappedDocuments = documents.filter(item => !project || item.project === project.id).map(item => ({
    id: `api-${item.id}`, apiId: item.id, name: item.original_name, kind: item.title, version: `v${item.version}.0`,
    status: titleCase(item.review_status), size: item.file_size ? `${Math.ceil(item.file_size / 1024)} KB` : 'Metadata only', source: 'Backend metadata',
  }));
  return {
    project: project ? {
      title: project.title, domain, problem: project.problem_statement || '',
      objectives: project.objectives || '', stack, status: proposalLabel(project.proposal_decision),
      group: group?.code || project.group_code || '—',
      isCompleted: Boolean(project.is_completed),
    } : { ...emptyRecord.project, group: group?.code || '—' },
    remoteProjectId: project?.id || null, remoteGroupId: group?.id || null,
    members, supervisor: project?.supervisor_name || 'Unassigned', proposalDecision: proposalLabel(project?.proposal_decision || 'draft'),
    milestones: mappedMilestones, documents: mappedDocuments, feedback,
  };
}

export function FYPProvider({ children }) {
  const { user, loading: authLoading } = useAuth();
  const [record, setRecord] = useState(() => authLoading ? structuredClone(emptyRecord) : localInitial());
  const [projects, setProjects] = useState([]);
  const [groups, setGroups] = useState([]);
  const [allMilestones, setAllMilestones] = useState([]);
  const [allDocuments, setAllDocuments] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState(null);
  const [students, setStudents] = useState([]);
  const [supervisors, setSupervisors] = useState([]);
  const [loading, setLoading] = useState(Boolean(authLoading));
  const [error, setError] = useState('');
  const isRemote = Boolean(user || authLoading);

  const refresh = useCallback(async (preferredProjectId = null) => {
    if (!user) return;
    setLoading(true); setError('');
    try {
      const [projectData, groupData, milestoneData, documentData] = await Promise.all([
        api.get('/api/fyp-projects/'), api.get('/api/fyp-groups/'), api.get('/api/milestones/'), api.get('/api/documents/'),
      ]);
      const nextProjects = unwrap(projectData);
      const nextGroups = unwrap(groupData);
      const nextMilestones = unwrap(milestoneData);
      const nextDocuments = unwrap(documentData);
      const selectedProject = nextProjects.find(item => item.id === (preferredProjectId || selectedProjectId)) || nextProjects[0] || null;
      const selectedGroup = nextGroups.find(group => group.id === selectedProject?.group) || nextGroups[0] || null;
      setProjects(nextProjects); setGroups(nextGroups); setAllMilestones(nextMilestones); setAllDocuments(nextDocuments); setSelectedProjectId(selectedProject?.id || null);
      setRecord(projectRecord(selectedProject, selectedGroup, nextMilestones, nextDocuments));
      if (user.is_superuser || user.role === 'fyp_coordinator' || user.role === 'university_admin') {
        const [studentData, supervisorData] = await Promise.all([
          api.get('/api/fyp-students/'), api.get('/api/fyp-supervisors/'),
        ]);
        setStudents(unwrap(studentData)); setSupervisors(unwrap(supervisorData));
      } else { setStudents([]); setSupervisors([]); }
    } catch (err) {
      setRecord(structuredClone(emptyRecord)); setError(err.message || 'Could not load FYP records.');
    } finally { setLoading(false); }
  }, [user, selectedProjectId]);

  useEffect(() => {
    if (authLoading) {
      setRecord(structuredClone(emptyRecord)); setProjects([]); setGroups([]); setAllMilestones([]); setAllDocuments([]); setSelectedProjectId(null); setLoading(true);
      return;
    }
    if (!user) {
      setRecord(localInitial()); setProjects([]); setGroups([]); setAllMilestones([]); setAllDocuments([]); setSelectedProjectId(null); setStudents([]); setSupervisors([]); setError(''); setLoading(false);
      return;
    }
    setRecord(structuredClone(emptyRecord)); setProjects([]); setGroups([]); setAllMilestones([]); setAllDocuments([]); setSelectedProjectId(null); setLoading(true);
    refresh();
  }, [user, authLoading]);

  const selectProject = useCallback(id => {
    const project = projects.find(item => item.id === id);
    if (!project) return;
    const group = groups.find(item => item.id === project.group) || null;
    setSelectedProjectId(id);
    setRecord(projectRecord(project, group, allMilestones, allDocuments));
  }, [projects, groups, allMilestones, allDocuments]);

  const searchStudents = useCallback(async query => {
    if (!user || !(user.is_superuser || user.role === 'fyp_coordinator' || user.role === 'university_admin')) return;
    try {
      const result = await api.get(`/api/fyp-students/?q=${encodeURIComponent(query.trim())}`);
      setStudents(unwrap(result));
    } catch (err) { setError(err.message || 'Could not search CS student accounts.'); }
  }, [user]);

  const updateProject = useCallback(async changes => {
    if (!user) { setRecord(current => ({ ...current, project: { ...current.project, ...changes } })); return; }
    const payload = {
      title: changes.title?.trim(), problem_statement: changes.problem?.trim(),
      objectives: changes.objectives?.trim(), technologies: [changes.domain, changes.stack].filter(Boolean).join(' · '),
    };
    let saved;
    if (record.remoteProjectId) saved = await api.patch(`/api/fyp-projects/${record.remoteProjectId}/`, payload);
    else if (record.remoteGroupId) saved = await api.post('/api/fyp-projects/', { ...payload, group: record.remoteGroupId });
    else throw new Error('Your account is not linked to a Computer Science FYP group. Ask the coordinator to create or assign a group first.');
    await refresh(saved?.id || record.remoteProjectId);
  }, [user, record, refresh]);

  const updateMembers = useCallback(async members => {
    if (!user) { setRecord(current => ({ ...current, members })); return; }
    if (!record.remoteGroupId) throw new Error('No Computer Science group is linked to this account.');
    const ids = members.map(member => member.apiId || students.find(item => item.username.toLowerCase() === member.id.toLowerCase())?.id);
    if (ids.some(id => !id)) throw new Error('Choose students from the coordinator lookup list.');
    await api.patch(`/api/fyp-groups/${record.remoteGroupId}/`, { members: ids });
    await refresh();
  }, [user, record, students, refresh]);

  const createGroup = useCallback(async (code, memberIds) => {
    if (!user) throw new Error('Creating a group requires a coordinator account.');
    const ids = memberIds.map(value => Number(value)).filter(Number.isInteger);
    const saved = await api.post('/api/fyp-groups/', { code: code.trim(), department: 'Computer Science', members: ids });
    await refresh();
    return saved;
  }, [user, refresh]);

  const assignSupervisor = useCallback(async name => {
    if (!user) { setRecord(current => ({ ...current, supervisor: name })); return; }
    if (!record.remoteProjectId) throw new Error('Create or select an FYP proposal before assigning a supervisor.');
    const supervisor = supervisors.find(item => item.name === name || item.username === name);
    if (!supervisor) throw new Error('Choose an active supervisor account returned by the university directory.');
    await api.patch(`/api/fyp-projects/${record.remoteProjectId}/assign-supervisor/`, { supervisor: supervisor.id });
    await refresh();
  }, [user, record, supervisors, refresh]);

  const decideProposal = useCallback(async decision => {
    if (!user) { setRecord(current => ({ ...current, proposalDecision: decision })); return; }
    if (!record.remoteProjectId) throw new Error('No proposal is available for review.');
    const value = { 'Under Review': 'under_review', 'Request Revision': 'revision', Approved: 'approved' }[decision] || decision;
    await api.patch(`/api/fyp-projects/${record.remoteProjectId}/proposal-review/`, { decision: value });
    await refresh();
  }, [user, record, refresh]);

  const closeProject = useCallback(async projectId => {
    if (!user || !(user.is_superuser || user.role === 'fyp_coordinator' || user.role === 'university_admin')) throw new Error('Only the FYP coordinator or university admin can close a project.');
    if (!projectId) throw new Error('Select an FYP project first.');
    const result = await api.post(`/api/fyp-projects/${projectId}/close/`, {});
    await refresh(projectId);
    return result.talent_profiles || [];
  }, [user, refresh]);

  const updateMilestone = useCallback(async (id, decision, note = 'Reviewed by authorized academic staff.', score = null) => {
    if (!user) { setRecord(current => ({ ...current, milestones: current.milestones.map(item => item.id === id ? { ...item, status: decision } : item) })); return; }
    const status = { Approved: 'completed', Completed: 'completed', 'Request Revision': 'revision', Revision: 'revision', 'Under Review': 'in_progress', 'In Progress': 'in_progress' }[decision] || decision;
    await api.patch(`/api/milestones/${id}/review/`, { status, evaluation_note: note.trim() || 'Reviewed by authorized academic staff.', score });
    await refresh();
  }, [user, refresh]);

  const submitMilestone = useCallback(async (id, submissionNote) => {
    if (!user) {
      setRecord(current => ({ ...current, milestones: current.milestones.map(item => item.id === id ? { ...item, status: 'Submitted', detail: submissionNote.trim() || 'Student submitted progress.' } : item) }));
      return;
    }
    await api.post(`/api/milestones/${id}/submit/`, { submission_note: submissionNote.trim() });
    await refresh();
  }, [user, refresh]);

  const addDocument = useCallback(async (doc, file) => {
    if (!user) { setRecord(current => ({ ...current, documents: [{ ...doc }, ...current.documents] })); return; }
    if (!record.remoteProjectId) throw new Error('Create an FYP proposal before adding document metadata.');
    if (!file) throw new Error('Select a file to record its metadata.');
    const form = new FormData();
    form.append('project', record.remoteProjectId);
    form.append('title', doc.kind);
    form.append('file', file);
    await api.upload('/api/documents/', form);
    await refresh();
  }, [user, record, refresh]);

  const addFeedback = useCallback(async feedback => {
    if (!user) {
      setRecord(current => ({ ...current, feedback: [{ ...feedback, id: `feedback-${current.feedback.length + 1}`, date: 'This session (demo)' }, ...current.feedback] }));
      return;
    }
    const item = record.milestones.find(milestone => milestone.name === feedback.milestone);
    if (!item) throw new Error('Choose a milestone from the current project.');
    await updateMilestone(item.id, feedback.decision, feedback.comment, feedback.score ?? null);
  }, [user, record, updateMilestone]);

  const resetDemo = useCallback(() => { if (!isRemote) setRecord(localInitial()); }, [isRemote]);
  const canManage = Boolean(user?.is_superuser || user?.role === 'fyp_coordinator' || user?.role === 'university_admin');
  const canReview = canManage || user?.role === 'supervisor';
  const canSubmit = !user || user.role === 'student';
  const value = useMemo(() => ({ record, projects, groups, students, supervisors, loading, error, isRemote, canManage, canReview, canSubmit, refresh, selectProject, searchStudents, createGroup, updateProject, updateMembers, assignSupervisor, decideProposal, closeProject, updateMilestone, submitMilestone, addDocument, addFeedback, resetDemo }), [record, projects, groups, students, supervisors, loading, error, isRemote, canManage, canReview, canSubmit, refresh, selectProject, searchStudents, createGroup, updateProject, updateMembers, assignSupervisor, decideProposal, closeProject, updateMilestone, submitMilestone, addDocument, addFeedback, resetDemo]);
  return <FYPContext.Provider value={value}>{children}</FYPContext.Provider>;
}

export function useFYP() {
  const value = useContext(FYPContext);
  if (!value) throw new Error('useFYP requires FYPProvider.');
  return value;
}
