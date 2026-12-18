import { useContent } from '../context/useContent';
import styles from './Logo.module.css';

/** The site name in the two brand colors, the same on light and dark. */
export default function Logo() {
  const { nameStart, nameEnd } = useContent('brand');
  return <span className={styles.logo}>{nameStart}<span className={styles.end}>{nameEnd}</span></span>;
}
