// Framework-independent, frontend-only helpers. No API calls.
export function filterComplaints(cases, {status='All', category='All categories', query=''}={}) {
  const term=query.trim().toLowerCase();
  return cases.filter(issue => {
    const matchStatus = status==='All'||(status==='Open'?issue.status!=='Resolved':issue.status==='Resolved');
    const matchCategory = category==='All categories'||issue.category===category;
    const searchText = [issue.title,issue.id,issue.location,issue.unit].join(' ').toLowerCase();
    return matchStatus&&matchCategory&&searchText.includes(term);
  });
}
export function makeDemoComplaint(form,id,now=new Date()) {
  return {
    id,
    title: form.title.trim(),
    description: form.description.trim(),
    category: form.category,
    unit: 'Pending human review',
    status: 'Submitted',
    location: form.location.trim(),
    department: form.department,
    priority: form.priority,
    attachmentName: form.attachmentName||'',
    createdAt: now.toISOString(),
    history: [{label:'Submitted',detail:'Saved in the local demonstration only; awaiting staff review',at:now.toLocaleString()}],
  };
}
export function applyDemoUpdate(issue,changes,now=new Date()) {
  return {
    ...issue,
    status:changes.status,
    category:changes.category,
    unit:changes.unit,
    history:[...issue.history,{
      label:changes.status,
      detail:`${changes.note?changes.note.trim().slice(0,350):'Case update'} · ${changes.unit}`,
      at:now.toLocaleString(),
    }],
  };
}
