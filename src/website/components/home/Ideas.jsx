import { Link } from 'react-router-dom';
import { useContent } from '../../../common/context/useContent';
import styles from './Ideas.module.css';

/** Two drifting rows of ideas. Choosing one starts a request with it. */
export default function Ideas() {
  const t = useContent('homeIdeas');
  // Suggestions for the request form. These are not existing tools.
  const rows = [0, 1].map((side) => t.ideas.filter((_, index) => index % 2 === side)).filter((row) => row.length > 0);
  return (
    <section id="ideas" className={styles.ideas}>
      <div className={`container ${styles.heading}`}>
        <div>
          <h2 className="section-title">{t.title}</h2>
          <p>{t.text}</p>
        </div>
        <Link to="/request" className="btn-primary">{t.button}</Link>
      </div>
      {rows.map((row, index) => (
        <div key={index} className={styles.row}>
          {[false, true].map((isCopy) => (
            <ul key={String(isCopy)} aria-hidden={isCopy || undefined}>
              {row.map((idea, position) => (
                <li key={position}>
                  <Link to={`/request?idea=${encodeURIComponent(idea)}`} tabIndex={isCopy ? -1 : undefined}>{idea}</Link>
                </li>
              ))}
            </ul>
          ))}
        </div>
      ))}
    </section>
  );
}
