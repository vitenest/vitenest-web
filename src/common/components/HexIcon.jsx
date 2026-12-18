import AppIcon from './AppIcon';
import { HEXAGON } from './hexagon';
import styles from './HexIcon.module.css';

/** An app's icon in its own nest cell, drawn in the color of its product type. Children sit on top of it. */
export default function HexIcon({ icon, size = 56, children }) {
  return (
    <span className={styles.hex} style={{ width: size, height: size }}>
      <svg viewBox="-64 -64 128 128" aria-hidden="true">
        <path d={HEXAGON} className={styles.edge} style={{ strokeWidth: 13 + 260 / size }} />
        <path d={HEXAGON} className={styles.face} />
      </svg>
      <span className={styles.icon}><AppIcon icon={icon} size={size * 0.42} /></span>
      {children}
    </span>
  );
}
