import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { LogIn } from 'lucide-react';
import { Card } from '../components/UI.jsx';
import { ApiError } from '../api/client.js';
import { useAuth } from '../auth/AuthContext.jsx';

export default function Login({ title = 'Sign in to University', allowedRoles = null, destination = '/', roleDestinations = null, allowSuperuser = false }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, login, logout } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const signedInUser = await login(username.trim(), password);
      if (allowedRoles && !allowedRoles.includes(signedInUser.role) && !(allowSuperuser && signedInUser.is_superuser)) {
        await logout();
        setError('This account does not have access to this sign-in area. Use the sign-in option for your role.');
        return;
      }
      const roleDestination = roleDestinations?.[signedInUser.role] || (allowSuperuser && signedInUser.is_superuser ? '/admin' : null);
      navigate(location.state?.from || roleDestination || destination, { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'The sign-in service is unavailable. Start the backend and try again.');
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    await logout();
    navigate('/', { replace: true });
  }

  return <section className="view login-view">
    <Card title={user ? 'Signed in to University' : title} className="login-card">
      {user ? <div className="login-current-user"><p><strong>{user.name}</strong></p><p>{user.role.replaceAll('_', ' ')} · {user.department || 'Department not set'}</p><button className="secondary-btn" type="button" onClick={signOut}>Sign out</button></div> : <form className="login-form" onSubmit={submit}>
        <label htmlFor="login-username">Username<input id="login-username" autoComplete="username" required value={username} onChange={event => setUsername(event.target.value)} /></label>
        <label htmlFor="login-password">Password<input id="login-password" type="password" autoComplete="current-password" required value={password} onChange={event => setPassword(event.target.value)} /></label>
        {error && <p className="login-error" role="alert">{error}</p>}
        <button className="primary-btn" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'} <LogIn size={18} aria-hidden="true" /></button>
        <p className="login-help">Accounts are created by authorized university administrators.</p>
      </form>}
      <p className="login-help">Sign-in is required. Contact your authorized university administrator if you need an account.</p>
    </Card>
  </section>;
}
