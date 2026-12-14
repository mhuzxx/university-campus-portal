import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, UserPlus } from 'lucide-react';
import { Card } from '../components/UI.jsx';
import { api, ApiError } from '../api/client.js';

export default function StudentRegistration() {
  const [form, setForm] = useState({ name: '', roll_number: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [created, setCreated] = useState(false);
  const [busy, setBusy] = useState(false);
  const change = (key, value) => { setForm(current => ({ ...current, [key]: value })); setError(''); };
  async function submit(event) {
    event.preventDefault(); setBusy(true); setError('');
    try { await api.post('/api/auth/register-fyp-student/', form); setCreated(true); }
    catch (err) { setError(err instanceof ApiError ? err.message : 'Registration service is unavailable. Start the backend and try again.'); }
    finally { setBusy(false); }
  }
  return <section className="view login-view"><Card title={created ? 'Student account created' : 'Create a student account'} className="login-card">
    {created ? <div className="login-current-user"><p role="status"><CheckCircle2 size={19}/> Registration complete. Sign in with your roll number as the username.</p><Link className="primary-btn" to="/fyp/student/sign-in">Continue to student sign in</Link></div> : <form className="login-form" onSubmit={submit}>
      <label htmlFor="register-name">Full name<input id="register-name" autoComplete="name" required minLength={2} maxLength={160} value={form.name} onChange={event=>change('name',event.target.value)} /></label>
      <label htmlFor="register-roll">Roll number<input id="register-roll" required maxLength={150} autoComplete="username" placeholder="e.g. S23BDOCS1M01143 or F22BIMS3123" value={form.roll_number} onChange={event=>change('roll_number',event.target.value)} /><span className="login-help">Use your roll number, for example S23BDOCS1M01143 or F22BIMS3123. It must be unique.</span></label>
      <label htmlFor="register-email">Email (optional)<input id="register-email" type="email" autoComplete="email" value={form.email} onChange={event=>change('email',event.target.value)} /></label>
      <label htmlFor="register-password">Password<input id="register-password" type="password" required minLength={10} maxLength={128} autoComplete="new-password" value={form.password} onChange={event=>change('password',event.target.value)} /></label>
      {error&&<p className="login-error" role="alert">{error}</p>}
      <button className="primary-btn" type="submit" disabled={busy}>{busy?'Creating account…':'Register as a student'} <UserPlus size={18}/></button>
      <p className="login-help">Registration creates a student account only. A coordinator must add it to an FYP group. Supervisor accounts are created by an administrator.</p>
      <Link className="fyp-text-link" to="/fyp/student/sign-in">Already registered? Sign in</Link>
    </form>}
  </Card></section>;
}
