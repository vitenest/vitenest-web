import { useContent } from '../context/useContent';
import styles from './Logo.module.css';

/** The folded V of the favicon (public/favicon.svg), used as a letter. */
function Mark() {
  return (
    <svg viewBox="3.5 6 41 36" className={styles.mark} aria-hidden="true">
      <g strokeLinejoin="round" strokeWidth="5">
        <path d="M6 8.5H14L28.5 39.5H19.5Z" className={styles.left} />
        <path d="M42 8.5H34L19.5 39.5H28.5Z" className={styles.right} />
        <path d="M24 29.8 28.5 39.5H19.5Z" className={styles.fold} />
      </g>
    </svg>
  );
}

/** The site name in blue and yellow. A name that starts with V gets the V of the favicon. */
export default function Logo({ onDark = false }) {
  const { nameStart, nameEnd } = useContent('brand');
  const hasMark = nameStart.startsWith('V');
  return (
    <span className={`${styles.logo} ${onDark ? styles.onDark : ''}`}>
      {hasMark && <><Mark /><span className="visually-hidden">V</span></>}
      {hasMark ? nameStart.slice(1) : nameStart}<span className={styles.end}>{nameEnd}</span>
    </span>
  );
}
