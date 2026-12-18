import { Link } from 'react-router-dom';
import HexIcon from './HexIcon';
import styles from './AppGrid.module.css';

export default function AppGrid({ apps }) {
  return (
    <div className={styles.grid}>
      {apps.map((app) => (
        <Link key={app.id} to={`/app/${app.appSlug}`} className={styles.card}>
          <HexIcon icon={app.icon} />
          <h3>{app.name}</h3>
          {app.description && <p>{app.description}</p>}
          <span className={styles.kind}>{app.section === 'Website' ? 'Website' : 'Android app'}</span>
        </Link>
      ))}
    </div>
  );
}
