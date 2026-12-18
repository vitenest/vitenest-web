import { useContent } from '../context/useContent';
import styles from './Logo.module.css';

/** The site name in the two brand colors, blue and yellow. */
export default function Logo({ onDark = false }) {
  const { nameStart, nameEnd } = useContent('brand');
  return <span className={`${styles.logo} ${onDark ? styles.onDark : ''}`}>{nameStart}<span>{nameEnd}</span></span>;
}
