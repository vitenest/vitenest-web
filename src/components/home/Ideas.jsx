import { Link } from 'react-router-dom';
import styles from './Ideas.module.css';

// Suggestions for the request form. These are not existing tools.
const ROWS = [
  ['PDF to Word', 'Remove a background', 'Trim audio', 'Make an invoice', 'Compress a video', 'Text from a photo', 'Typing test'],
  ['Build a resume', 'Loan calculator', 'Merge photos', 'Pick a color', 'Age calculator', 'Split a bill', 'Track a habit'],
];

/** Two drifting rows of ideas. Choosing one starts a request with it. */
export default function Ideas() {
  return (
    <section id="ideas" className={styles.ideas}>
      <div className={`container ${styles.heading}`}>
        <div>
          <h2 className="section-title">What is missing from the nest?</h2>
          <p>Pick an idea to ask for it, or send us your own.</p>
        </div>
        <Link to="/request" className="btn-primary">Send your own</Link>
      </div>
      {ROWS.map((row, index) => (
        <div key={index} className={styles.row}>
          {[false, true].map((isCopy) => (
            <ul key={String(isCopy)} aria-hidden={isCopy || undefined}>
              {row.map((idea) => (
                <li key={idea}>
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
