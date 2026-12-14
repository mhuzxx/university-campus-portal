import { Link } from 'react-router-dom';
import { ArrowRight, GraduationCap, UserRoundCheck } from 'lucide-react';
import { Card } from '../components/UI.jsx';

export default function FYPPortal() {
  return <section className="view fyp-v3">
    <div className="fyp-section-heading"><div><div className="fyp-eyebrow">FINAL-YEAR PROJECTS</div><h2>Choose your FYP access</h2><p>Student and supervisor accounts use separate sign-in paths.</p></div></div>
    <div className="fyp-overview-grid">
      <Card title="Student access" className="fyp-panel"><p>Create a student account using your name and roll number, or sign in to your existing FYP account.</p><div className="fyp-action-grid"><Link className="primary-btn" to="/fyp/student/register"><GraduationCap size={18}/>New student registration<ArrowRight size={17}/></Link><Link className="fyp-text-link" to="/fyp/student/sign-in">Student sign in<ArrowRight size={16}/></Link></div></Card>
      <Card title="Supervisor access" className="fyp-panel"><p>Supervisors sign in with an account provisioned by the university administrator.</p><Link className="primary-btn" to="/fyp/supervisor/sign-in"><UserRoundCheck size={18}/>Supervisor sign in<ArrowRight size={17}/></Link></Card>
    </div>
    <Link className="fyp-text-link" to="/">Back to portal home</Link>
  </section>;
}
