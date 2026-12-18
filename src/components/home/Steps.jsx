import { useEffect, useRef, useState } from 'react';
import { HEXAGON } from '../hexagon';
import styles from './Steps.module.css';

const STEPS = [
  ['You ask', 'Tell us about a job that should be easier. One sentence is enough, and you do not need an account.'],
  ['We build', 'We read every request and choose what to make next. Some become websites, others become Android apps.'],
  ['Everyone uses it', 'The finished tool joins the nest, free for you and for anyone else with the same problem.'],
];

const CORNERS = [[0, -56], [48.5, -28], [48.5, 28], [0, 56], [-48.5, 28], [-48.5, -28]];
const WEDGES = CORNERS.map(([x1, y1], index) => {
  const [x2, y2] = CORNERS[(index + 1) % 6];
  return { d: `M0 0L${x1} ${y1}L${x2} ${y2}z`, x: x1 + x2, y: y1 + y2 };
});
const NEIGHBOURS = [[112, 0], [56, 97], [-56, 97], [-112, 0], [-56, -97], [56, -97]];

/** Three steps beside one drawing that assembles itself as the reader scrolls. */
export default function Steps() {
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
        <h2 className="section-title">From your idea to a free tool</h2>
        <ol ref={list}>
          {STEPS.map(([title, text], index) => (
            <li key={title} data-index={index} className={index === step ? styles.current : ''}>
              <h3>{title}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
