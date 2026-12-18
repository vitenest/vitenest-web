import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Menu, Moon, Sun, X } from 'lucide-react';
import { useContent } from '../../common/context/useContent';
import Logo from '../../common/components/Logo';
import SmartLink from '../../common/components/SmartLink';
import styles from './Navbar.module.css';
import { useTheme } from '../../common/context/useTheme';

export default function Navbar() {
  const [isOpen, setIsOpen] = useState(false);
  const { theme, toggleTheme } = useTheme();
  const { header, buttonLabel, buttonLink } = useContent('menus');
  const close = () => setIsOpen(false);

  return (
    <header className={styles.header}>
      <div className={`container ${styles.bar}`}>
        <Link to="/" className={styles.logo} onClick={close}>
          <Logo />
        </Link>

        <nav id="main-nav" className={`${styles.nav} ${isOpen ? styles.open : ''}`} aria-label="Main">
          {header.map((item, index) => (
            <SmartLink
              key={index}
              isNav
              to={item.link}
              onClick={close}
              className={({ isActive }) => `${styles.link} ${isActive ? styles.active : ''}`}
            >
              {item.label}
            </SmartLink>
          ))}
          <SmartLink to={buttonLink} className={`btn-primary ${styles.menuRequest}`} onClick={close}>{buttonLabel}</SmartLink>
        </nav>

        <div className={styles.actions}>
          <button
            onClick={toggleTheme}
            className={styles.iconButton}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
          </button>
          <SmartLink to={buttonLink} className="btn-primary" onClick={close}>{buttonLabel}</SmartLink>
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
