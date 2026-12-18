import { Link } from 'react-router-dom';
import { isComingSoon } from '../../../../shared/types';
import AppGrid from '../AppGrid';
import styles from './Cards.module.css';

const MAX_CARDS = 6;

/** The plain look for product types that do not belong on a browser or a phone. */
export default function Cards({ type, apps, t }) {
  const allPlanned = apps.every(isComingSoon);
  return (
    <section id={type.slug} className={`container ${styles.section}`}>
      <header>
        <div>
          <h2 className="section-title">{allPlanned ? t.soonTitle : t.title}</h2>
          {t.text && <p>{t.text}</p>}
        </div>
        <Link to={`/tools/${type.slug}`}>{t.all}</Link>
      </header>
      <AppGrid apps={apps.slice(0, MAX_CARDS)} />
    </section>
  );
}
