import { CheckCircle2, Clock3, Circle } from 'lucide-react';
export function Card({title,children,action,className=''}) {return <section className={'content-card '+className}><div className="content-card-heading"><h2>{title}</h2>{action}</div>{children}</section>}
export function Chip({children}){return <span className="demo-chip">{children}</span>}
export function InfoLine({label,value}){return <div className="info-line"><span>{label}</span><strong>{value}</strong></div>}
export function MilestoneList({items}){return <div className="milestone-list">{items.map((m,i)=><div className="milestone" key={m.name}>{m.complete?<CheckCircle2 color="#3AAB65" size={18}/>:m.current?<Clock3 color="var(--accent)" size={18}/>:<Circle color="var(--muted)" size={18}/>}<span><strong>{m.name}</strong><small>{m.sub}</small></span></div>)}</div>}
export function DemoNote({children}){return <p className="supporting-note">{children||'Illustrative frontend only. No server or AI model is connected.'}</p>}
