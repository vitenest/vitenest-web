import { Suspense, useEffect } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  ExternalLink, Grid, Layers, LayoutDashboard, Lightbulb, LogOut, MailPlus, Megaphone, MessageSquare, Moon, Newspaper, PencilLine, Settings, Sun, Users,
} from 'lucide-react';
import AppIcon from '../common/components/AppIcon';
import Logo from '../common/components/Logo';
import { useSite } from '../common/context/useContent';
import { useTheme } from '../common/context/useTheme';
import { api, useApi } from '../common/api';
import styles from './Admin.module.css';

export default function AdminLayout() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { types } = useSite();
  const { theme, toggleTheme } = useTheme();
  // When nobody is signed in, this call sends the browser to the sign-in page.
  const { data: user, error } = useApi('/api/admin/me');
  const { data: stats, reload } = useApi('/api/admin/stats');
  useEffect(reload, [pathname, reload]);

  async function handleLogout() {
    await api('/api/admin/logout', { method: 'POST' });
    navigate('/admin/login');
  }

  if (!user) return <p className="notice">{error || 'Loading…'}</p>;

  const isAdmin = user.role === 'admin';
  const groups = [
    ['', [
      { to: '/admin', label: 'Dashboard', icon: <LayoutDashboard size={19} />, end: true },
      isAdmin && { to: '/admin/monetization', label: 'Ad manager', icon: <Megaphone size={19} /> },
    ]],
    ['Products', [
      ...types.map((type) => ({ to: `/admin/products/${type.slug}`, label: type.plural, icon: <AppIcon icon={type.icon} size={19} /> })),
      { to: '/admin/categories', label: 'Categories', icon: <Grid size={19} /> },
      { to: '/admin/types', label: 'Product types', icon: <Layers size={19} /> },
    ]],
    ['Website', [
      { to: '/admin/blog', label: 'Blog', icon: <Newspaper size={19} /> },
      { to: '/admin/content', label: 'Page content', icon: <PencilLine size={19} /> },
    ]],
    ['Inbox', [
      { to: '/admin/messages/request', label: 'Tool requests', icon: <Lightbulb size={19} />, count: stats?.unreadRequest },
      { to: '/admin/messages/contact', label: 'Contact messages', icon: <MessageSquare size={19} />, count: stats?.unreadContact },
      { to: '/admin/messages/newsletter', label: 'Subscribers', icon: <MailPlus size={19} />, count: stats?.unreadNewsletter },
    ]],
    ['Setup', isAdmin ? [
      { to: '/admin/settings', label: 'Settings', icon: <Settings size={19} /> },
      { to: '/admin/users', label: 'Users', icon: <Users size={19} /> },
    ] : []],
  ];

  return (
    <div className={styles.shell}>
      <nav className={styles.sidebar} aria-label="Admin">
        <Link to="/admin" className={styles.brand}><Logo /> <small>Admin</small></Link>
        <a href="/" target="_blank" rel="noopener" className={styles.navItem}><ExternalLink size={19} /> View website</a>
        {groups.map(([title, links]) => links.length > 0 && (
          <div key={title} className={styles.navSection}>
            {title && <h2 className={styles.navGroup}>{title}</h2>}
            {links.filter(Boolean).map(({ to, label, icon, end, count }) => (
              <NavLink key={to} to={to} end={end} className={({ isActive }) => `${styles.navItem} ${isActive ? styles.active : ''}`}>
                {icon} {label} {count > 0 && <span className={styles.count}>{count}</span>}
              </NavLink>
            ))}
          </div>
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
