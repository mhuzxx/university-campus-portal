import { useAuth } from '../auth/AuthContext.jsx';
import { Card, InfoLine } from '../components/UI.jsx';
export default function Profile(){
 const {user}=useAuth();
 const initials=(user?.name||user?.username||'U').split(/\s+/).slice(0,2).map(part=>part[0]).join('').toUpperCase();
 return <section className="view"><Card title="University Account"><div className="profile-content"><span className="profile-avatar large">{initials}</span><div><h2>{user?.name}</h2><p className="supporting-note">{user?.role?.replaceAll('_',' ')} · {user?.department||'Department not set'}</p></div></div><div style={{marginTop:22}}><InfoLine label="Username" value={user?.username}/><InfoLine label="Department" value={user?.department||'Not set'}/><InfoLine label="Account role" value={user?.role?.replaceAll('_',' ')}/><InfoLine label="Project visibility" value="Manage consent in Project Showcase"/></div></Card></section>
}
