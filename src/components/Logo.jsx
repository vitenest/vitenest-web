import { HEXAGON } from './hexagon';

/** The ViteNest mark: a cell with a yolk resting in it. */
export default function Logo({ size = 30 }) {
  return (
    <svg width={size} height={size} viewBox="-66 -66 132 132" aria-hidden="true">
      <path d={HEXAGON} fill="currentColor" stroke="currentColor" strokeWidth="16" strokeLinejoin="round" />
      <g transform="translate(0 18) scale(.54)">
        <path d={HEXAGON} fill="var(--yolk)" stroke="var(--yolk)" strokeWidth="20" strokeLinejoin="round" />
      </g>
    </svg>
  );
}
