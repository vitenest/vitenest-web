import { useContent } from '../../../common/context/useContent';
import { HEXAGON } from '../../../common/components/hexagon';
import Rich from '../../../common/components/Rich';
import SmartLink from '../../../common/components/SmartLink';
import styles from './AdNetwork.module.css';

const BEAMS = [
  { color: 'var(--glow-blue)', d: 'M300 124C300 182 146 140 146 216' },
  { color: 'var(--glow-blue)', d: 'M300 124V300' },
  { color: 'var(--glow-green)', d: 'M300 124C300 182 490 140 490 206' },
];

/** Lines of placeholder page content. */
function Lines({ x, y, widths }) {
  return widths.map((width, index) => <rect key={index} x={x} y={y + index * 18} width={width} height={7} rx={3.5} className={styles.line} />);
}

function Slot({ beam, x, y, width, height, label }) {
  return (
    <g style={{ '--beam': BEAMS[beam].color, '--delay': `${beam * 0.9}s` }}>
      <rect x={x} y={y} width={width} height={height} rx={7} className={styles.slot} />
      <text x={x + width / 2} y={y + height / 2} className={styles.size}>{label}</text>
    </g>
  );
}

/** Shows how the sites stay free: one nest lighting up the ad spaces on every screen. */
export default function AdNetwork() {
  const t = useContent('homeAds');
  const words = useContent('words');
  return (
    <section className={styles.network}>
      <div className={`container ${styles.layout}`}>
        <div>
          <h2 className="section-title">{t.title}</h2>
          <Rich text={t.text} />
          {t.linkLabel && t.link && <SmartLink to={t.link}>{t.linkLabel}</SmartLink>}
        </div>
        <svg viewBox="0 0 600 540" role="img" aria-label="Ads travel from us to spaces on a website, a tablet and a phone">
          {BEAMS.map(({ d, color }, index) => (
            <g key={d} style={{ '--beam': color, '--delay': `${index * 0.9}s` }}>
              <path d={d} className={styles.wire} />
              <path d={d} pathLength="1" className={styles.pulse} />
            </g>
          ))}

          <g transform="translate(300 64)">
            <path d={HEXAGON} className={styles.halo} />
            <path d={HEXAGON} className={styles.hub} />
            <g transform="translate(0 16) scale(.52)"><path d={HEXAGON} className={styles.yolk} /></g>
          </g>

          <rect x={12} y={216} width={268} height={196} rx={14} className={styles.screen} />
          {[30, 44, 58].map((x) => <circle key={x} cx={x} cy={234} r={4} className={styles.line} />)}
          <Slot beam={0} x={28} y={252} width={236} height={40} label="728×90" />
          <Lines x={28} y={312} widths={[160, 140, 150, 120]} />
          <text x={12} y={438} className={styles.caption}>{words.website}</text>

          <rect x={206} y={300} width={188} height={226} rx={16} className={styles.screen} />
          <Slot beam={1} x={222} y={318} width={156} height={122} label="300×250" />
          <Lines x={222} y={458} widths={[150, 120, 138]} />

          <rect x={428} y={206} width={124} height={236} rx={20} className={styles.screen} />
          <Lines x={444} y={234} widths={[92, 70, 86, 60, 90, 74, 48]} />
          <Slot beam={2} x={438} y={384} width={104} height={42} label="320×50" />
          <text x={490} y={468} textAnchor="middle" className={`${styles.caption} ${styles.green}`}>{words.android}</text>
        </svg>
      </div>
    </section>
  );
}
