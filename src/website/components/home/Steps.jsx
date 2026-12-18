import { useEffect, useRef, useState } from 'react';
import { useContent } from '../../../common/context/useContent';
import { HEXAGON } from '../../../common/components/hexagon';
import styles from './Steps.module.css';

const CORNERS = [[0, -56], [48.5, -28], [48.5, 28], [0, 56], [-48.5, 28], [-48.5, -28]];
const WEDGES = CORNERS.map(([x1, y1], index) => {
  const [x2, y2] = CORNERS[(index + 1) % 6];
  return { d: `M0 0L${x1} ${y1}L${x2} ${y2}z`, x: x1 + x2, y: y1 + y2 };
});
const NEIGHBOURS = [[112, 0], [56, 97], [-56, 97], [-112, 0], [-56, -97], [56, -97]];

/** Three steps beside one drawing that assembles itself as the reader scrolls. */
export default function Steps() {
  const t = useContent('homeSteps');
  const list = useRef(null);
  const [step, setStep] = useState(0);

  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      const current = entries.find((entry) => entry.isIntersecting);
      if (current) setStep(Number(current.target.dataset.index));
    }, { rootMargin: '-50% 0px -50% 0px' });
    for (const item of list.current.children) observer.observe(item);
    return () => observer.disconnect();
  }, []);

  return (
    <section className={`container ${styles.steps}`}>
      <div className={styles.stage}>
        <svg viewBox="-176 -168 352 336" data-step={step} aria-hidden="true">
          {NEIGHBOURS.map(([x, y], index) => (
            <g key={index} transform={`translate(${x} ${y})`}>
              <path d={HEXAGON} className={styles.plan} />
              <path d={HEXAGON} className={styles.neighbour} style={{ transitionDelay: `${index * 60}ms` }} />
            </g>
          ))}
          <path d={HEXAGON} className={styles.outline} />
          {WEDGES.map(({ d, x, y }, index) => (
            <path key={d} d={d} className={styles.wedge} style={{ '--x': `${x}px`, '--y': `${y}px`, transitionDelay: `${index * 50}ms` }} />
          ))}
          <path d="M-18 1-5 14 19-12" pathLength="1" className={styles.check} />
        </svg>
      </div>
      <div className={styles.text}>
        <h2 className="section-title">{t.title}</h2>
        <ol ref={list}>
          {t.steps.map(({ title, text }, index) => (
            <li key={index} data-index={index} className={index === step ? styles.current : ''}>
              <h3>{title}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
