import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import AppIcon from '../../../common/components/AppIcon';
import Rich from '../../../common/components/Rich';
import NewBadge from '../NewBadge';
import ToolRow from '../ToolRow';
import { useContent } from '../../../common/context/useContent';
import { isComingSoon } from '../../../../shared/types';
import styles from './PhoneScreen.module.css';

const MAX_ROWS = 4;
const MAX_ICONS = 11;

/** Products on a phone's home screen. Pointing at one in the list finds its icon. */
export default function PhoneScreen({ type, apps, t }) {
  const words = useContent('words');
  const [pointedId, setPointedId] = useState(null);

  const allPlanned = apps.length > 0 && apps.every(isComingSoon);

  return (
    <section id={type.slug} className={`container ${styles.section}`}>
      <div className={`${styles.stage} tone-${type.tone}`}>
        <div className={styles.text}>
          <h2 className="section-title">{allPlanned ? t.soonTitle : t.title}</h2>
          <p>{allPlanned ? t.soonText : t.text}</p>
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
              <Link to={`/tools/${type.slug}`} className={styles.all}>{t.all}</Link>
            </div>
          ) : (
            <Rich text={t.empty} />
          )}
        </div>

        <div className={styles.scene}>
          <div className={styles.phone} data-pointing={pointedId !== null || undefined}>
            <ul>
              {apps.slice(0, MAX_ICONS).map((app) => (
                <li key={app.id} data-soon={isComingSoon(app) || undefined} data-pointed={app.id === pointedId || undefined}>
                  <Link to={`/app/${app.appSlug}`}>
                    <span><AppIcon icon={app.icon} size={26} /></span>
                    <NewBadge app={app} />
                    {app.name}
                  </Link>
                </li>
              ))}
              <li>
                <Link to="/request" className={styles.idea}>
                  <span><Plus size={26} /></span>
                  {words.idea}
                </Link>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
