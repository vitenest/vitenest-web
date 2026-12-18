import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, LockKeyhole } from 'lucide-react';
import AppIcon from '../AppIcon';
import HexIcon from '../HexIcon';
import { isComingSoon } from '../../lib/kind';
import styles from './Websites.module.css';

const MAX_TABS = 5;

function hostOf(link) {
  try {
    return new URL(link).hostname.replace(/^www\./, '');
  } catch {
    return link;
  }
}

/** Our websites shown where they live: each one is a tab in a browser window. */
export default function Websites({ apps }) {
  const [openId, setOpenId] = useState(null);
  const open = apps.find((app) => app.id === openId) ?? apps[0];

  const allPlanned = apps.every(isComingSoon);

  return (
    <section id="websites" className={`container ${styles.section}`}>
      <div className={styles.stage}>
        <header>
          <div>
            <h2 className="section-title">{allPlanned ? 'Websites on the way' : 'Websites, ready in a tab'}</h2>
            <p>Nothing to install. {open ? 'Switch between them to see what each one does.' : 'Each one opens in your browser.'}</p>
          </div>
          {apps.length > 0 && <Link to="/tools?section=Website">See all websites</Link>}
        </header>

        <div className={styles.browser}>
          {open ? (
            <>
              <div className={styles.tabs} role="group" aria-label="Websites">
                {apps.slice(0, MAX_TABS).map((app) => (
                  <button key={app.id} aria-pressed={app === open} onClick={() => setOpenId(app.id)}>
                    <AppIcon icon={app.icon} size={16} />
                    <span>{app.name}</span>
                  </button>
                ))}
              </div>
              <div className={styles.address}>{isComingSoon(open) ? 'Coming soon' : <><LockKeyhole size={14} /> {hostOf(open.link)}</>}</div>
              <div className={styles.page} key={open.id}>
                <div>
                  <h3>{open.name}</h3>
                  <p>{open.description}</p>
                  <div className={styles.actions}>
                    {isComingSoon(open) ? (
                      <Link to={`/request?idea=${encodeURIComponent(open.name)}`} className="btn-primary">I want this first</Link>
                    ) : (
                      <a href={open.link} target="_blank" rel="noopener noreferrer" className="btn-primary">
                        Open website <ExternalLink size={16} />
                      </a>
                    )}
                    <Link to={`/app/${open.appSlug}`} className="btn-secondary">Details</Link>
                  </div>
                </div>
                <div className={styles.picture}>
                  {open.images?.[0] ? <img src={open.images[0]} alt="" loading="lazy" /> : <HexIcon icon={open.icon} size={176} />}
                </div>
              </div>
            </>
          ) : (
            <div className={styles.empty}>
              <h3>The first websites are on their way</h3>
              <p>Tell us which one you would use, and it may be next.</p>
              <Link to="/request" className="btn-primary">Request a website</Link>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
