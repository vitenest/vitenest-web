import { Link } from 'react-router-dom';
import styles from './Footer.module.css';

const COLUMNS = [
  {
    title: 'Explore',
    links: [
      ['All tools', '/tools'],
      ['Websites', '/tools?section=Website'],
      ['Android apps', '/tools?section=Android+App'],
      ['Categories', '/categories'],
    ],
  },
  {
    title: 'Company',
    links: [
      ['About', '/about'],
      ['Contact', '/contact'],
      ['Advertise', '/advertise'],
      ['Request a tool', '/request'],
    ],
  },
  {
    title: 'Help and legal',
    links: [
      ['Support', '/support'],
      ['Privacy Policy', '/privacy'],
      ['Terms of Service', '/terms'],
      ['Disclaimer', '/disclaimer'],
    ],
  },
];

export default function Footer() {
  return (
    <footer className={styles.footer}>
      <div className={`container ${styles.grid}`}>
        <div>
          <p className={styles.name}>ViteNest</p>
          <p>Free websites, tools and Android apps, paid for by ads.</p>
        </div>
        {COLUMNS.map((column) => (
          <nav key={column.title} aria-label={column.title}>
            <h2>{column.title}</h2>
            {column.links.map(([label, path]) => <Link key={path} to={path}>{label}</Link>)}
          </nav>
        ))}
      </div>
      <p className={`container ${styles.copyright}`}>
        &copy; {new Date().getFullYear()} ViteNest. All rights reserved.
      </p>
    </footer>
  );
}
