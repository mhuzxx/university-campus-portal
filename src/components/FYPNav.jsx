import {useEffect,useRef} from 'react';
import {NavLink,useLocation} from 'react-router-dom';
import {LayoutDashboard, FilePenLine, UsersRound, CalendarCheck2, Files, MessagesSquare} from 'lucide-react';
const items=[['/fyp','Overview',LayoutDashboard],['/fyp/proposal','Proposal',FilePenLine],['/fyp/group','CS Group',UsersRound],['/fyp/milestones','Milestones',CalendarCheck2],['/fyp/documents','Documents',Files],['/supervisor/evaluation','Feedback',MessagesSquare]];
export default function FYPNav(){
 const ref=useRef(null);const {pathname}=useLocation();
 useEffect(()=>{
  const nav=ref.current;const active=nav?.querySelector('.is-active');
  if(nav&&active){const left=active.offsetLeft-nav.offsetLeft;const right=left+active.offsetWidth;const max=nav.scrollLeft+nav.clientWidth;
   if(left<nav.scrollLeft||right>max)nav.scrollTo({left:Math.max(0,left-nav.clientWidth/4),behavior:'auto'});
  }
 },[pathname]);
 return <nav ref={ref} className="fyp-tabs" aria-label="FYP workspace navigation">{items.map(([to,name,Icon])=><NavLink key={to} to={to} end={to==='/fyp'} className={({isActive})=>'fyp-tab'+(isActive?' is-active':'')}><Icon size={22} aria-hidden="true"/><span>{name}</span></NavLink>)}</nav>
}
