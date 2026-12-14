import { useEffect, useState } from 'react';
import { BriefcaseBusiness, ExternalLink } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import { Card, Chip, DemoNote } from '../components/UI.jsx';

export default function PublicShowcase() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    api.get('/api/public/showcase/')
      .then(result => { if (active) setProjects(result.results || result); })
      .catch(err => { if (active) setError(err.message || 'Could not load the public showcase.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  return <section className="view wide-view showcase-view public-showcase-view">
    <div className="admin-heading"><div><p className="demo-label">UNIVERSITY / COMPUTER SCIENCE</p><h2>Project showcase</h2><p>Only projects with unanimous group consent and coordinator approval appear here.</p></div><Chip><BriefcaseBusiness size={15} /> Public view</Chip></div>
    {loading && <p className="phase2-muted" role="status">Loading approved projects…</p>}
    {error && <Card title="Showcase unavailable"><p role="alert">{error}</p></Card>}
    {!loading && !error && projects.length === 0 && <Card title="No public projects yet"><p>Approved projects will appear after every group member grants consent and the coordinator approves the entry.</p></Card>}
    <div className="showcase-projects">{projects.map(project => <Card key={`${project.group_code}-${project.project_title}`} title={project.project_title} action={<Chip>Approved showcase</Chip>}>
      <p className="showcase-stack">{project.technologies || 'Technologies not listed'} <span>· Computer Science Group {project.group_code}</span></p>
      <p className="break-text">{project.public_summary}</p>
      <small>Approved {new Date(project.approved_at).toLocaleDateString()}</small>
    </Card>)}</div>
    <p className="supporting-note"><ExternalLink size={15} /> This public view contains only the approved summary; student identities and academic comments are excluded.</p>
    <DemoNote>Publishing requires consent from every current group member. A consent withdrawal removes the entry from this public list and clears coordinator approval.</DemoNote>
    <Link className="secondary-btn" to="/">Return to University portal</Link>
  </section>;
}
