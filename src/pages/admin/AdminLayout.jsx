import { Suspense } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { Globe, Grid, Inbox, LayoutDashboard, LogOut, Megaphone, Moon, Smartphone, Sun, Users } from 'lucide-react';
import { useTheme } from '../../context/useTheme';
import { api, useApi } from '../../lib/api';
import styles from './Admin.module.css';

const LINKS = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/monetization', label: 'Ad manager', icon: Megaphone, adminOnly: true },
  { to: '/admin/websites', label: 'Websites', icon: Globe },
  { to: '/admin/android-apps', label: 'Android apps', icon: Smartphone },
  { to: '/admin/categories', label: 'Categories', icon: Grid },
  { to: '/admin/messages', label: 'Messages', icon: Inbox },
  { to: '/admin/users', label: 'Users', icon: Users, adminOnly: true },
];

export default function AdminLayout() {
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
  // When nobody is signed in, this call sends the browser to the sign-in page.
  const { data: user, error } = useApi('/api/admin/me');

  async function handleLogout() {
    await api('/api/admin/logout', { method: 'POST' });
    navigate('/admin/login');
  }

  if (!user) return <p className="notice">{error || 'Loading…'}</p>;

  return (
    <div className={styles.shell}>
      <Helmet><meta name="robots" content="noindex, nofollow" /></Helmet>
      <nav className={styles.sidebar} aria-label="Admin">
        <Link to="/" className={styles.brand}>ViteNest</Link>
        {LINKS.filter((link) => !link.adminOnly || user.role === 'admin').map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) => `${styles.navItem} ${isActive ? styles.active : ''}`}
          >
            <Icon size={19} /> {label}
          </NavLink>
        ))}
        <div className={styles.sidebarFooter}>
          <p>Signed in as {user.name}</p>
          <button onClick={toggleTheme} className={styles.navItem}>
            {theme === 'dark' ? <Sun size={19} /> : <Moon size={19} />}
            {theme === 'dark' ? 'Light mode' : 'Dark mode'}
          </button>
          <button onClick={handleLogout} className={styles.navItem}><LogOut size={19} /> Sign out</button>
        </div>
      </nav>
      <main className={styles.main}>
        <Suspense fallback={<p className="notice">Loading…</p>}>
          <Outlet context={user} />
        </Suspense>
      </main>
    </div>
  );
}
