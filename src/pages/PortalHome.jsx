import { Link } from 'react-router-dom';
import { ArrowRight, ClipboardList, GraduationCap, ShieldCheck } from 'lucide-react';
import { Card } from '../components/UI.jsx';

export default function PortalHome() {
  return <section className="view fyp-v3">
    <div className="fyp-section-heading"><div><div className="fyp-eyebrow">UNIVERSITY CAMPUS PORTAL</div><h2>What would you like to do?</h2><p>Complaint services and final-year project management have separate entry points.</p></div></div>
    <div className="fyp-overview-grid">
      <Card title="Student complaints" className="fyp-panel"><p>Submit and track a campus complaint. You can start without creating an account.</p><div className="fyp-action-grid"><Link className="primary-btn" to="/complaints/new"><ClipboardList size={18}/>Submit a complaint<ArrowRight size={17}/></Link><Link className="fyp-text-link" to="/complaints/track">Track an existing complaint<ArrowRight size={16}/></Link></div></Card>
      <Card title="Final-year project portal" className="fyp-panel"><p>Students manage their FYP with a student account. Supervisors use their assigned faculty account.</p><Link className="primary-btn" to="/fyp"><GraduationCap size={18}/>Open FYP portal<ArrowRight size={17}/></Link></Card>
    </div>
    <p className="fyp-muted"><ShieldCheck size={16}/> <Link className="fyp-text-link" to="/staff/sign-in">University staff sign in</Link> · Service agents open the complaint queue; FYP staff go to their assigned workspace.</p>
  </section>;
}
