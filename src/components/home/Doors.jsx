import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { HEXAGON } from '../hexagon';
import styles from './Doors.module.css';

const APP_CELLS = [[-31, -54], [31, -54], [-62, 0], [0, 0], [62, 0], [-31, 54], [31, 54]];

/** The two ways into the collection: in the browser or on a phone. */
export default function Doors() {
  return (
    <section className={`container ${styles.section}`}>
      <h2 className="section-title">Open it here, or take it with you</h2>
      <div className={styles.doors}>
        <Link to="/tools?section=Website" className={styles.web}>
          <svg viewBox="0 0 460 260" aria-hidden="true">
            <rect x={40} y={36} width={380} height={260} rx={16} className={styles.window} />
            {[62, 78, 94].map((x) => <circle key={x} cx={x} cy={58} r={4.5} className={styles.faint} />)}
            <rect x={116} y={49} width={210} height={18} rx={9} className={styles.faint} />
            <rect x={76} y={100} width={308} height={92} rx={12} className={styles.drop} />
            <g className={styles.file}>
              <rect x={206} y={112} width={48} height={60} rx={7} />
              <path d="M218 130h24M218 142h24M218 154h14" />
            </g>
            <rect x={76} y={212} width={308} height={12} rx={6} className={styles.faint} />
            <rect x={76} y={212} width={308} height={12} rx={6} className={styles.progress} />
          </svg>
          <h3>Websites <ArrowRight size={20} /></h3>
          <p>Nothing to install. Open a tool in your browser and start.</p>
        </Link>
        <Link to="/tools?section=Android+App" className={styles.android}>
          <svg viewBox="0 0 460 260" aria-hidden="true">
            <rect x={128} y={28} width={204} height={300} rx={30} className={styles.window} />
            <rect x={204} y={44} width={52} height={7} rx={3.5} className={styles.faint} />
            <g transform="translate(230 156)">
              {APP_CELLS.map(([x, y], index) => (
                <g key={index} transform={`translate(${x} ${y}) scale(.5)`}>
                  <path d={HEXAGON} className={styles.cell} style={{ animationDelay: `${index * 0.16}s` }} />
                </g>
              ))}
            </g>
          </svg>
          <h3>Android apps <ArrowRight size={20} /></h3>
          <p>Keep the ones you use most on your phone’s home screen.</p>
        </Link>
      </div>
    </section>
  );
}
