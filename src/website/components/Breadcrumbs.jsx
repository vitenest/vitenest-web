import { Link } from 'react-router-dom';
import styles from './Breadcrumbs.module.css';

/** The way back up. `trail` is a list of [label, address], without the current page. */
export default function Breadcrumbs({ trail }) {
  return (
    <nav aria-label="Breadcrumb" className={styles.trail}>
      <ol>{trail.map(([label, path]) => <li key={path}><Link to={path}>{label}</Link></li>)}</ol>
    </nav>
  );
}
