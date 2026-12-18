import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Menu, Moon, Sun, X } from 'lucide-react';
import Logo from './Logo';
import styles from './Navbar.module.css';
import { useTheme } from '../context/useTheme';

const LINKS = [
  { name: 'All tools', path: '/tools' },
  { name: 'Categories', path: '/categories' },
  { name: 'About', path: '/about' },
  { name: 'Contact', path: '/contact' },
];

export default function Navbar() {
  const [isOpen, setIsOpen] = useState(false);
  const { theme, toggleTheme } = useTheme();
  const close = () => setIsOpen(false);

  return (
    <header className={styles.header}>
      <div className={`container ${styles.bar}`}>
        <Link to="/" className={styles.logo} onClick={close}>
          <Logo size={26} />
          <span>ViteNest</span>
        </Link>

        <nav id="main-nav" className={`${styles.nav} ${isOpen ? styles.open : ''}`} aria-label="Main">
          {LINKS.map((link) => (
            <NavLink
              key={link.path}
              to={link.path}
              onClick={close}
              className={({ isActive }) => `${styles.link} ${isActive ? styles.active : ''}`}
            >
              {link.name}
            </NavLink>
          ))}
          <Link to="/request" className={`btn-primary ${styles.menuRequest}`} onClick={close}>Request a tool</Link>
        </nav>

        <div className={styles.actions}>
          <button
            onClick={toggleTheme}
            className={styles.iconButton}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
          </button>
          <Link to="/request" className="btn-primary" onClick={close}>Request a tool</Link>
          <button
            className={`${styles.iconButton} ${styles.menuButton}`}
            onClick={() => setIsOpen(!isOpen)}
            aria-expanded={isOpen}
            aria-controls="main-nav"
            aria-label={isOpen ? 'Close menu' : 'Open menu'}
          >
            {isOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>
    </header>
  );
}
