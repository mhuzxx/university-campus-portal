import {Link} from 'react-router-dom';
import { Card } from '../components/UI.jsx';
export default function NotFound(){return <Card title="Page not found"><p className="supporting-note">This page does not exist in the University frontend.</p><Link className="secondary-btn" to="/">Back to Student Overview</Link></Card>}
