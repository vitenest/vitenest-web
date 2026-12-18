import { Link } from 'react-router-dom';
import HexIcon from './HexIcon';
import { isComingSoon, isWebsite, kindClass } from '../lib/kind';
import styles from './AppGrid.module.css';

export default function AppGrid({ apps }) {
  return (
    <div className={styles.grid}>
      {apps.map((app) => (
        <Link key={app.id} to={`/app/${app.appSlug}`} className={`${styles.card} ${kindClass(app)}`}>
          <HexIcon icon={app.icon} />
          <h3>{app.name}</h3>
          {app.description && <p>{app.description}</p>}
          <span className={styles.kind}>{isWebsite(app) ? 'Website' : 'Android app'}{isComingSoon(app) && ', coming soon'}</span>
        </Link>
      ))}
    </div>
  );
}
