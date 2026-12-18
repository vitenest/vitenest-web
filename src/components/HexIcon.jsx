import AppIcon from './AppIcon';
import { HEXAGON } from './hexagon';
import styles from './HexIcon.module.css';

/** An app's icon in its own nest cell. */
export default function HexIcon({ icon, size = 120 }) {
  return (
    <span className={styles.hex} style={{ width: size, height: size }}>
      <svg viewBox="-64 -64 128 128" aria-hidden="true">
        <path d={HEXAGON} fill="#fff" stroke="#fff" strokeWidth="13" strokeLinejoin="round" />
      </svg>
      <span className={styles.icon}><AppIcon icon={icon} size={size * 0.38} /></span>
    </span>
  );
}
