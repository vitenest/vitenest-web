import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import AppIcon from '../AppIcon';
import ToolRow from '../ToolRow';
import { isComingSoon } from '../../lib/kind';
import styles from './AndroidApps.module.css';

const MAX_ROWS = 4;
const MAX_ICONS = 11;

/** Our apps on a phone's home screen. Pointing at an app in the list finds its icon. */
export default function AndroidApps({ apps }) {
  const [pointedId, setPointedId] = useState(null);

  const allPlanned = apps.every(isComingSoon);

  return (
    <section id="android-apps" className={`container ${styles.section}`}>
      <div className={`${styles.stage} is-android`}>
        <div className={styles.text}>
          <h2 className="section-title">{allPlanned ? 'Android apps on the way' : 'Android apps, one tap away'}</h2>
          <p>{allPlanned ? 'Tell us which one you want on your home screen first.' : 'Keep the tools you use every day on your home screen.'}</p>
          {apps.length > 0 ? (
            <div className={styles.list}>
              {apps.slice(0, MAX_ROWS).map((app) => (
                <ToolRow
                  key={app.id}
                  app={app}
                  onPointerEnter={() => setPointedId(app.id)}
                  onPointerLeave={() => setPointedId(null)}
                  onFocus={() => setPointedId(app.id)}
                  onBlur={() => setPointedId(null)}
                />
              ))}
              <Link to="/tools?section=Android+App" className={styles.all}>See all Android apps</Link>
            </div>
          ) : (
            <p>The first apps are on their way. <Link to="/request">Request one</Link></p>
          )}
        </div>

        <div className={styles.phone} data-pointing={pointedId !== null || undefined}>
          <ul>
            {apps.slice(0, MAX_ICONS).map((app) => (
              <li key={app.id} data-soon={isComingSoon(app) || undefined} data-pointed={app.id === pointedId || undefined}>
                <Link to={`/app/${app.appSlug}`}>
                  <span><AppIcon icon={app.icon} size={26} /></span>
                  {app.name}
                </Link>
              </li>
            ))}
            <li>
              <Link to="/request" className={styles.idea}>
                <span><Plus size={26} /></span>
                Your idea
              </Link>
            </li>
          </ul>
        </div>
      </div>
    </section>
  );
}
