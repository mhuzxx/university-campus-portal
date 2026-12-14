import { useEffect, useState } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import Sidebar from './components/Sidebar.jsx';
import Header from './components/Header.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Complaints from './pages/Complaints.jsx';
import ComplaintForm from './pages/ComplaintForm.jsx';
import ComplaintTracking from './pages/ComplaintTracking.jsx';
import FYPManagement from './pages/FYPManagement.jsx';
import FYPGroup from './pages/FYPGroup.jsx';
import { FYPProvider } from './state/FYPStore.jsx';
import FYPProposal from './pages/FYPProposal.jsx';
import FYPMilestones from './pages/FYPMilestones.jsx';
import FYPDocuments from './pages/FYPDocuments.jsx';
import AIAssistant from './pages/AIAssistant.jsx';
import Calendar from './pages/Calendar.jsx';
import Profile from './pages/Profile.jsx';
import Supervisor from './pages/Supervisor.jsx';
import SupervisorEvaluation from './pages/SupervisorEvaluation.jsx';
import Coordinator from './pages/Coordinator.jsx';
import Admin from './pages/Admin.jsx';
import Routing from './pages/Routing.jsx';
import Showcase from './pages/Showcase.jsx';
import NotFound from './pages/NotFound.jsx';
import { ComplaintProvider } from './state/ComplaintStore.jsx';
import Login from './pages/Login.jsx';
import PublicShowcase from './pages/PublicShowcase.jsx';
import Talent from './pages/Talent.jsx';
import PortalHome from './pages/PortalHome.jsx';
import FYPPortal from './pages/FYPPortal.jsx';
import StudentRegistration from './pages/StudentRegistration.jsx';
import PublicComplaintTracking from './pages/PublicComplaintTracking.jsx';
import { AuthProvider } from './auth/AuthContext.jsx';
import { useAuth } from './auth/AuthContext.jsx';

function getSavedTheme(){try{return localStorage.getItem('university-theme')==='dark'?'dark':'light'}catch{return 'light'}}
function RedirectToLogin(){const location=useLocation();return <Navigate to="/login" replace state={{from:location.pathname}}/>}
export default function App(){return <AuthProvider><AppRuntime/></AuthProvider>}
function AppRuntime(){
 const {user,loading}=useAuth();
 const [theme,setTheme]=useState(getSavedTheme);const [notice,setNotice]=useState('');
 useEffect(()=>{document.documentElement.dataset.theme=theme;try{localStorage.setItem('university-theme',theme)}catch{}},[theme]);
 useEffect(()=>{if(!notice)return;const t=setTimeout(()=>setNotice(''),3500);return ()=>clearTimeout(t)},[notice]);
 if(loading)return <main className="login-view" aria-live="polite">Loading your university account…</main>;
 if(!user)return <div className="page-stage"><ComplaintProvider><div className="dashboard-shell public-layout"><Sidebar/><main className="main-content" id="main-content"><Header theme={theme} onToggleTheme={()=>setTheme(v=>v==='light'?'dark':'light')} onNotice={setNotice}/><Routes>
 <Route path="/" element={<PortalHome/>}/>
 <Route path="/complaints" element={<PortalHome/>}/>
 <Route path="/complaints/new" element={<ComplaintForm/>}/>
 <Route path="/complaints/track" element={<PublicComplaintTracking/>}/>
 <Route path="/fyp" element={<FYPPortal/>}/>
 <Route path="/fyp/student/register" element={<StudentRegistration/>}/>
 <Route path="/fyp/student/sign-in" element={<Login title="Student FYP sign in" allowedRoles={['student']} destination="/fyp"/>}/>
 <Route path="/fyp/supervisor/sign-in" element={<Login title="Supervisor sign in" allowedRoles={['supervisor']} destination="/supervisor"/>}/>
 <Route path="/staff/sign-in" element={<Login title="University staff sign in" allowedRoles={['service_agent','supervisor','fyp_coordinator','university_admin']} destination="/admin" roleDestinations={{service_agent:'/admin/routing',supervisor:'/supervisor',fyp_coordinator:'/coordinator'}} allowSuperuser/>}/>
 <Route path="/login" element={<Login title="University staff sign in" allowedRoles={['service_agent','supervisor','fyp_coordinator','university_admin']} destination="/admin" roleDestinations={{service_agent:'/admin/routing',supervisor:'/supervisor',fyp_coordinator:'/coordinator'}} allowSuperuser/>}/>
 <Route path="/public/showcase" element={<PublicShowcase/>}/>
 <Route path="*" element={<Navigate to="/" replace/>}/>
 </Routes></main></div></ComplaintProvider><p className="preview-footer">University Campus · Public services</p>{notice&&<div className="toast-preview" role="status" aria-live="polite">{notice}<button type="button" onClick={()=>setNotice('')} className="toast-close" aria-label="Dismiss">×</button></div>}</div>;
 return <div className="page-stage"><ComplaintProvider><FYPProvider><div className="dashboard-shell"><Sidebar/><main className="main-content" id="main-content"><Header theme={theme} onToggleTheme={()=>setTheme(v=>v==='light'?'dark':'light')} onNotice={setNotice}/><Routes>
 <Route path="/" element={<Dashboard/>}/>
 <Route path="/complaints" element={<Complaints/>}/>
 <Route path="/complaints/new" element={<ComplaintForm/>}/>
 <Route path="/complaints/:id" element={<ComplaintTracking/>}/>
 <Route path="/agent/complaints" element={<Navigate to="/admin/routing" replace/>}/>
 <Route path="/fyp" element={<FYPManagement/>}/>
 <Route path="/fyp/proposal" element={<FYPProposal/>}/>
 <Route path="/fyp/group" element={<FYPGroup/>}/>
 <Route path="/fyp/milestones" element={<FYPMilestones/>}/>
 <Route path="/fyp/documents" element={<FYPDocuments/>}/>
 <Route path="/calendar" element={<Calendar/>}/>
 <Route path="/profile" element={<Profile/>}/>
 <Route path="/login" element={<Login/>}/>
 <Route path="/staff/sign-in" element={<Navigate to="/" replace/>}/>
 <Route path="/public/showcase" element={<PublicShowcase/>}/>
 <Route path="/assistant" element={<AIAssistant/>}/>
 <Route path="/supervisor" element={<Supervisor/>}/>
 <Route path="/supervisor/evaluation" element={<SupervisorEvaluation/>}/>
 <Route path="/coordinator" element={<Coordinator/>}/>
 <Route path="/admin" element={<Admin/>}/>
 <Route path="/admin/routing" element={<Routing/>}/>
 <Route path="/showcase" element={<Showcase/>}/>
 <Route path="/talent" element={<Talent/>}/>
 <Route path="*" element={<NotFound/>}/>
 </Routes></main></div></FYPProvider></ComplaintProvider><p className="preview-footer">University Campus · Authenticated university workspace</p>
 {notice&&<div className="toast-preview" role="status" aria-live="polite">{notice}<button type="button" onClick={()=>setNotice('')} className="toast-close" aria-label="Dismiss">×</button></div>}
 </div>;
}
