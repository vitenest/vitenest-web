import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { api } from '../../lib/api';
import styles from './Admin.module.css';

export default function AdminLogin() {
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();

  async function handleLogin(event) {
    event.preventDefault();
    const credentials = Object.fromEntries(new FormData(event.currentTarget));
    setError('');
    setIsLoading(true);
    try {
      await api('/api/admin/login', { method: 'POST', body: credentials });
      // Left over from the old version, which kept the session where scripts could read it.
      localStorage.removeItem('adminToken');
      localStorage.removeItem('adminUser');
      navigate('/admin');
    } catch (err) {
      setError(err.message);
      setIsLoading(false);
    }
  }

  return (
    <main className={styles.login}>
      <Helmet>
        <title>Sign in | ViteNest Admin</title>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>
      <form onSubmit={handleLogin} className={`panel ${styles.loginCard}`}>
        <h1>ViteNest Admin</h1>
        <label className="field">
          <span>Username</span>
          <input name="username" required autoComplete="username" autoFocus />
        </label>
        <label className="field">
          <span>Password</span>
          <input type="password" name="password" required autoComplete="current-password" />
        </label>
        {error && <p role="alert" className="error-message" style={{ marginBottom: 16 }}>{error}</p>}
        <button type="submit" className="btn-primary" disabled={isLoading}>{isLoading ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </main>
  );
}
