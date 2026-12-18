import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import HexIcon from './HexIcon';
import { toneOf } from '../lib/tone';
import styles from './AppGrid.module.css';

function AppCard({ app, isLead }) {
  const screenshot = isLead && app.images?.[0];
  return (
    <Link to={`/app/${app.appSlug}`} className={`${styles.card} ${isLead ? styles.lead : ''}`} style={toneOf(app.name)}>
      <div className={styles.plate}>
        <HexIcon icon={app.icon} size={isLead ? 164 : 128} />
        {screenshot && <img src={screenshot} alt="" className={styles.screenshot} loading="lazy" />}
      </div>
      <div className={styles.text}>
        <h3>{app.name}</h3>
        {app.description && <p>{app.description}</p>}
        <span className={styles.foot}>
          {app.section === 'Website' ? 'Website' : 'Android app'} <ArrowUpRight size={20} />
        </span>
      </div>
    </Link>
  );
}

/** With `lead`, the first card grows so that three-column rows are always full. */
export default function AppGrid({ apps, lead = false }) {
  const leadSpan = 3 - ((apps.length - 1) % 3);
  return (
    <div className={styles.grid} style={{ '--lead-span': leadSpan }}>
      {apps.map((app, index) => <AppCard key={app.id} app={app} isLead={lead && index === 0 && leadSpan > 1} />)}
    </div>
  );
}
