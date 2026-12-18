import { NavLink } from 'react-router-dom';
import { House, Info, LayoutGrid, Lightbulb, Mail, Newspaper, Shapes } from 'lucide-react';
import { useContent } from '../../common/context/useContent';
import styles from './TabBar.module.css';

const ICONS = { '/tools': LayoutGrid, '/categories': Shapes, '/blog': Newspaper, '/about': Info, '/contact': Mail };

/** The main pages within reach of the thumb, on phones only. Follows the top menu. */
export default function TabBar() {
  const { header } = useContent('menus');
  const { idea } = useContent('words');
  const tabs = [
    { label: 'Home', link: '/', icon: House },
    ...header.filter((item) => ICONS[item.link]).slice(0, 3).map((item) => ({ ...item, icon: ICONS[item.link] })),
    { label: idea, link: '/request', icon: Lightbulb },
  ];
  return (
    <nav className={styles.bar} aria-label="Quick links">
      {tabs.map(({ label, link, icon: Icon }) => (
        <NavLink key={link} to={link} end={link === '/'} className={({ isActive }) => (isActive ? styles.active : '')}>
          <span><Icon size={21} /></span>
          {label}
        </NavLink>
      ))}
    </nav>
  );
}
