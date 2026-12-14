import { ClipboardList, FolderOpen } from 'lucide-react';
import FeatureCard from '../components/FeatureCard.jsx';
import { useComplaints } from '../state/ComplaintStore.jsx';
import { useFYP } from '../state/FYPStore.jsx';
import { useAuth } from '../auth/AuthContext.jsx';

export default function Dashboard() {
  const {cases,loading:complaintsLoading} = useComplaints();
  const {record,loading:fypLoading,projects} = useFYP();
  const {user} = useAuth();
  const open = cases.filter(c => c.status !== 'Resolved').length;
  const milestones = record.milestones || [];
  const completed = milestones.filter(m => m.status === 'Completed').length;
  const scope = user?.role === 'student' ? 'Your workspace' : `${user?.role?.replaceAll('_',' ')} workspace`;
  return <section aria-label="University account dashboard" className="view">
    <div className="overview-cards">
      <FeatureCard to="/complaints" Icon={ClipboardList} title={user?.role === 'student' ? 'My Complaints' : 'Complaint Queue'} subtitle="View authenticated campus requests" eyebrow="OPEN REQUESTS" detail={complaintsLoading ? 'Loading account records…' : `${open} active · ${cases.length} total`} actionLabel="View complaints" />
      <FeatureCard to="/fyp" Icon={FolderOpen} title={user?.role === 'student' ? 'My FYP' : 'FYP Workspace'} subtitle="Project progress and review" eyebrow="FYP RECORDS" detail={fypLoading ? 'Loading account records…' : projects.length ? `${completed} of ${milestones.length} milestones complete` : 'No FYP project is linked to this account'} actionLabel="View FYP" />
    </div>
    <p className="dashboard-note">{scope} · Records are loaded from your signed-in university account.</p>
  </section>;
}
