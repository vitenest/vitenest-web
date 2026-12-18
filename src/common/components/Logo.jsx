import { useContent } from '../context/useContent';
import styles from './Logo.module.css';

/** The site name: a blue gradient, then a yellow one. */
export default function Logo({ onDark = false }) {
  const { nameStart, nameEnd } = useContent('brand');
  return (
    <span className={`${styles.logo} ${onDark ? styles.onDark : ''}`}>
      <span className={styles.start}>{nameStart}</span><span className={styles.end}>{nameEnd}</span>
    </span>
  );
}
