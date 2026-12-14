import { useLocation } from 'react-router-dom';
import { LogOut, Moon, Sun } from 'lucide-react';
import { useAuth } from '../auth/AuthContext.jsx';
const titles={
  '/':'',
  '/complaints':'My Complaints','/complaints/new':'Submit Complaint','/agent/complaints':'Complaint Agent','/fyp':'FYP Management',
  '/fyp/proposal':'FYP Proposal','/fyp/group':'CS Group & Supervisor','/fyp/milestones':'Project Milestones','/fyp/documents':'Documents & Feedback',
  '/calendar':'My Calendar','/profile':'My Profile','/assistant':'Campus Help',
  '/supervisor':'Supervisor Workspace','/supervisor/evaluation':'Milestone Evaluation',
  '/coordinator':'FYP Coordinator','/admin':'University Administration','/admin/routing':'AI Routing & Review',
  '/showcase':'Industry Showcase','/public/showcase':'Public Project Showcase','/login':'Sign in',
  '/complaints/track':'Track Complaint','/staff/sign-in':'Staff Sign in','/fyp/student/register':'Student Registration',
  '/fyp/student/sign-in':'Student FYP Sign in','/fyp/supervisor/sign-in':'Supervisor Sign in'
};
function sectionFor(path){
  if(path.startsWith('/admin'))return 'ADMIN WORKSPACE';
  if(path.startsWith('/agent'))return 'SERVICE DESK';
  if(path.startsWith('/supervisor')||path.startsWith('/coordinator'))return 'ACADEMIC REVIEW';
  return 'STUDENT PORTAL';
}
export default function Header({theme,onToggleTheme,onNotice}){
  const {pathname}=useLocation();
  const {user,logout}=useAuth();
  const name=user?(pathname.startsWith('/complaints/') && pathname!=='/complaints/new'?'Complaint Tracking':titles[pathname]||'University'):(titles[pathname]||'University Campus Portal');
  const initials=user?.name.split(/\s+/).slice(0,2).map(part=>part[0]).join('').toUpperCase();
  async function signOut(){try{await logout();onNotice('You have signed out.')}catch{onNotice('The server could not confirm sign-out. Your local account was cleared.')}}
  return <>
    <header className="workspace-header">
      <div className="header-copy">
        <div className="header-kicker"><span className="header-kicker-dot"/> UNIVERSITY <span className="header-kicker-separator">/</span> {user?sectionFor(pathname):'PUBLIC CAMPUS SERVICES'}</div>
          <h1>{pathname==='/'&&user?`Welcome, ${user.name}!`:name}</h1>
        <div className="header-meta"><span className="status-active"><span className="status-dot"/> {user?'Signed in':'Public access'}</span><span className="header-meta-separator"/><span className="header-session">{user?`${user.role.replaceAll('_',' ')} · ${user.department||'University'}`:'Complaints are available without an account'}</span></div>
      </div>
      <div className="header-actions">
        {user&&<><span className="profile-avatar" aria-label={`Signed in as ${user.name}`}>{initials}</span><button className="header-auth-button" type="button" onClick={signOut} aria-label="Sign out" title="Sign out"><LogOut size={17} aria-hidden="true"/></button></>}
        <button className="theme-toggle" type="button" title="Toggle appearance" aria-label={`Switch to ${theme==='light'?'dark':'light'} theme`} aria-pressed={theme==='dark'} onClick={onToggleTheme}>{theme==='light'?<Moon/>:<Sun/>}</button>
      </div>
    </header>
    <p className="page-subtitle">{user?(pathname==='/'?'Your campus at a glance':pathname.startsWith('/fyp')?'Computer Science FYP workspace':pathname.startsWith('/complaints')?'Campus service requests':'University services'):pathname.startsWith('/fyp')?'Student and supervisor access':pathname.startsWith('/complaints')?'Submit or securely track a campus complaint':'Choose a university service'}</p>
  </>;
}
