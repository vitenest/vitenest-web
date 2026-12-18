import { useContent } from '../context/useContent';
import { HEXAGON } from './hexagon';
import styles from './Logo.module.css';

/** The site name in the text color and blue. The dot on its first "i" is a yellow cell of the nest. */
export default function Logo() {
  const { nameStart, nameEnd } = useContent('brand');
  const at = nameStart.indexOf('i');
  return (
    <span className={styles.logo}>
      <span className="visually-hidden">{nameStart}{nameEnd}</span>
      <span aria-hidden="true">
        {at < 0 ? nameStart : (
          <>
            {nameStart.slice(0, at)}
            <span className={styles.letter}>
              ı
              <svg viewBox="-64 -64 128 128">
                <path d={HEXAGON} fill="currentColor" stroke="currentColor" strokeWidth="13" strokeLinejoin="round" />
              </svg>
            </span>
            {nameStart.slice(at + 1)}
          </>
        )}
        <span className={styles.end}>{nameEnd}</span>
      </span>
    </span>
  );
}
