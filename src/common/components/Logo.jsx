import { useContent } from '../context/useContent';
import styles from './Logo.module.css';

/** The site name in blue and yellow. The first "i" has a green dot. */
export default function Logo({ onDark = false }) {
  const { nameStart, nameEnd } = useContent('brand');
  const [, before, i, after] = /^([^i]*)(i?)(.*)$/.exec(nameStart);
  return (
    <span className={`${styles.logo} ${onDark ? styles.onDark : ''}`}>
      {before}{i && <span className={styles.dot}>{i}</span>}{after}<span className={styles.end}>{nameEnd}</span>
    </span>
  );
}
