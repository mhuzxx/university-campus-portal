import { NavLink } from 'react-router-dom';
import { LayoutDashboard, ClipboardList, FolderOpen, CalendarDays, UserRound, Bot, GraduationCap, ShieldCheck, ClipboardCheck, GitBranch, UsersRound, FileText, Briefcase } from 'lucide-react';
import logo from '../assets/university-logo.svg';
import { useAuth } from '../auth/AuthContext.jsx';

const workspaces = {
  student: [
    { to: '/', title: 'Overview', Icon: LayoutDashboard, end: true },
    { to: '/complaints', title: 'My Complaints', Icon: ClipboardList },
    { to: '/fyp', title: 'FYP Management', Icon: FolderOpen },
    { to: '/calendar', title: 'Calendar', Icon: CalendarDays },
    { to: '/profile', title: 'Profile', Icon: UserRound },
    { to: '/assistant', title: 'Campus Help', Icon: Bot },
    { to: '/showcase', title: 'Project Showcase', Icon: Briefcase },
    { to: '/talent', title: 'My Talent Profile', Icon: GraduationCap }
  ],
  agent: [
    { to: '/admin/routing', title: 'Assigned Queue', Icon: ClipboardCheck },
    { to: '/complaints', title: 'Complaint List', Icon: ClipboardList }
  ],
  supervisor: [
    { to: '/supervisor', title: 'Review Workspace', Icon: GraduationCap, end: true },
    { to: '/supervisor/evaluation', title: 'Milestone Evaluation', Icon: ClipboardCheck },
    { to: '/fyp/milestones', title: 'Project Milestones', Icon: CalendarDays },
    { to: '/fyp/documents', title: 'Documents & Feedback', Icon: FileText }
  ],
  coordinator: [
    { to: '/coordinator', title: 'Proposal Queue', Icon: ClipboardCheck, end: true },
    { to: '/fyp/group', title: 'CS Group Review', Icon: UsersRound },
    { to: '/fyp/proposal', title: 'Proposal Preview', Icon: FileText },
    { to: '/fyp/milestones', title: 'Milestone Monitor', Icon: CalendarDays }
  ],
  admin: [
    { to: '/admin', title: 'Service Overview', Icon: ShieldCheck, end: true },
    { to: '/admin/routing', title: 'Routing Review', Icon: GitBranch },
    { to: '/complaints', title: 'Complaint List', Icon: ClipboardList },
    { to: '/showcase', title: 'Showcase Approval', Icon: Briefcase },
    { to: '/talent', title: 'Talent Review', Icon: GraduationCap }
  ],
  industry: [
    { to: '/talent', title: 'Talent Directory', Icon: Briefcase, end: true }
  ]
};

const workspaceLabels = {
  student: 'Student workspace',
  agent: 'Service agent workspace',
  supervisor: 'Supervisor workspace',
  coordinator: 'FYP coordinator workspace',
  admin: 'University admin workspace',
  industry: 'Industry workspace'
};

const publicLinks = [
  { to: '/', title: 'Portal Home', Icon: LayoutDashboard, end: true },
  { to: '/complaints/new', title: 'Submit Complaint', Icon: ClipboardList },
  { to: '/complaints/track', title: 'Track Complaint', Icon: ClipboardCheck },
  { to: '/fyp', title: 'FYP Portal', Icon: FolderOpen },
  { to: '/staff/sign-in', title: 'Staff Sign in', Icon: ShieldCheck }
];

export default function Sidebar() {
  const { user } = useAuth();
  const roleWorkspace = { student: 'student', service_agent: 'agent', supervisor: 'supervisor', fyp_coordinator: 'coordinator', university_admin: 'admin', industry_user: 'industry' };
  const activeWorkspace = user ? (user.is_superuser ? 'admin' : roleWorkspace[user.role] || 'student') : null;
  const navItems = user ? workspaces[activeWorkspace] : publicLinks;
  const label = user ? workspaceLabels[activeWorkspace] : 'Public campus services';
  return <aside className={'sidebar' + (user ? '' : ' public-sidebar')} aria-label="University navigation">
    <NavLink className="brand" to="/" aria-label="University Home"><img className="brand-logo" src={logo} alt="University transparent blue U ornamental vector crest" /></NavLink>
    <div className="workspace-info"><span className="workspace-picker-label">{user ? 'Your workspace' : 'Start here'}</span><p className="workspace-current-label">{label}</p></div>
    <nav className="sidebar-nav" aria-label={label}>
      {navItems.map(({ to, title, Icon, end }) => <NavLink key={to} to={to} end={end} className={({ isActive }) => 'nav-button' + (isActive ? ' active' : '')}>
        <Icon size={22} strokeWidth={1.9} aria-hidden="true" /><span>{title}</span>
      </NavLink>)}
    </nav>
    <div className="sidebar-spacer" /><div className="sidebar-footer"><span>University Portal</span></div>
  </aside>;
}
