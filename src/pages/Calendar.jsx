import { CalendarDays } from 'lucide-react';
import { Card } from '../components/UI.jsx';
import { useFYP } from '../state/FYPStore.jsx';
export default function Calendar(){
 const {record,loading,error}=useFYP();
 const events=(record.milestones||[]).filter(item=>item.due&&item.due!=='Not scheduled').sort((a,b)=>a.due.localeCompare(b.due));
 return <section className="view"><Card title="Project Schedule"><p className="supporting-note">Dates come from the milestones assigned to your project.</p>{loading?<p role="status">Loading project schedule…</p>:error?<p className="phase2-error" role="alert">{error}</p>:events.length?<ul className="simple-list">{events.map(item=><li key={item.id}><span className="list-icon"><CalendarDays size={17}/></span><span><strong>{item.name}</strong><small>{new Date(`${item.due}T00:00:00`).toLocaleDateString()} · {item.status}</small></span></li>)}</ul>:<p className="empty-state">No dated milestones are assigned to your project.</p>}</Card></section>
}
