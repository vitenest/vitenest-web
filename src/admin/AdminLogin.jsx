import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../common/api';
import Logo from '../common/components/Logo';
import styles from './Admin.module.css';

export default function AdminLogin() {
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();
  useEffect(() => { document.title = 'Sign in | Admin'; }, []);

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
      <form onSubmit={handleLogin} className={`panel ${styles.loginCard}`}>
        <p className={styles.brand}><Logo /> <small>Admin</small></p>
        <h1>Sign in</h1>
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
