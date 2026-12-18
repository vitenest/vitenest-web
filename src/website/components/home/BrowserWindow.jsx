import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, LockKeyhole } from 'lucide-react';
import AppIcon from '../../../common/components/AppIcon';
import NewBadge from '../NewBadge';
import Slider from '../Slider';
import HexIcon from '../../../common/components/HexIcon';
import { countVisit } from '../../../common/api';
import { useContent } from '../../../common/context/useContent';
import { isComingSoon } from '../../../../shared/types';
import styles from './BrowserWindow.module.css';

const MAX_TABS = 5;

function hostOf(link) {
  try {
    return new URL(link).hostname.replace(/^www\./, '');
  } catch {
    return link;
  }
}

/** Products shown in a browser window, each one as a tab. */
export default function BrowserWindow({ type, apps, t }) {
  const words = useContent('words');
  const [openId, setOpenId] = useState(null);
  const open = apps.find((app) => app.id === openId) ?? apps[0];

  const allPlanned = apps.length > 0 && apps.every(isComingSoon);

  return (
    <section id={type.slug} className={`container ${styles.section} tone-${type.tone}`}>
      <div>
        <header>
          <div>
            <h2 className="section-title">{allPlanned ? t.soonTitle : t.title}</h2>
            {open && t.text && <p>{t.text}</p>}
          </div>
          {apps.length > 0 && <Link to={`/tools/${type.slug}`}>{t.all}</Link>}
        </header>

        <div className={styles.browser}>
          {open ? (
            <>
              <Slider className={styles.tabs} outerClass={styles.tabBar} role="group" aria-label={type.plural}>
                {apps.slice(0, MAX_TABS).map((app) => (
                  <button key={app.id} aria-pressed={app === open} onClick={() => setOpenId(app.id)}>
                    <AppIcon icon={app.icon} size={16} />
                    <span>{app.name}</span>
                  </button>
                ))}
              </Slider>
              <div className={styles.address}>{isComingSoon(open) ? words.comingSoon : <><LockKeyhole size={14} /> {hostOf(open.link)}</>}</div>
              <div className={styles.page} key={open.id}>
                <div>
                  <h3>{open.name}</h3>
                  <p>{open.description}</p>
                  <div className={styles.actions}>
                    {isComingSoon(open) ? (
                      <Link to={`/request?idea=${encodeURIComponent(open.name)}`} className="btn-primary">{words.wantFirst}</Link>
                    ) : (
                      <a href={open.link} target="_blank" rel="noopener noreferrer" className="btn-primary" onClick={() => countVisit(open.appSlug)}>
                        {type.button} <ExternalLink size={16} />
                      </a>
                    )}
                    <Link to={`/app/${open.appSlug}`} className="btn-secondary">{words.details}</Link>
                  </div>
                </div>
                <div className={styles.picture}>
                  <NewBadge app={open} />
                  {open.images?.[0] ? <img src={open.images[0]} alt="" loading="lazy" /> : <HexIcon icon={open.icon} size={176} />}
                </div>
              </div>
            </>
          ) : (
            <div className={styles.empty}>
              <h3>{t.emptyTitle}</h3>
              <p>{t.emptyText}</p>
              <Link to="/request" className="btn-primary">{t.emptyButton}</Link>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
