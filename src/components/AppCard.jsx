import { Link } from 'react-router-dom';
import { Globe, Smartphone } from 'lucide-react';
import AppIcon from './AppIcon';
import styles from './AppCard.module.css';

export default function AppCard({ app }) {
  return (
    <Link to={`/app/${app.appSlug}`} className={`panel ${styles.card}`}>
      <div className={styles.top}>
        <span className={styles.icon}><AppIcon icon={app.icon} /></span>
        <div className={styles.heading}>
          <h3>{app.name}</h3>
          <span className={styles.section}>
            {app.section === 'Website' ? <Globe size={14} /> : <Smartphone size={14} />}
            {app.section}
          </span>
        </div>
      </div>
      {app.description && <p>{app.description}</p>}
    </Link>
  );
}
