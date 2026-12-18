import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Calculator, Camera, CodeXml, FileText, Image, Languages, Lock, Music, Palette, Plus, QrCode, ScanLine, Type, Video,
} from 'lucide-react';
import AppIcon, { isImage } from '../../common/components/AppIcon';
import { HEXAGON } from '../../common/components/hexagon';
import { isComingSoon, isNew } from '../../../shared/types';
import { useContent, useTypeOf } from '../../common/context/useContent';
import styles from './Nest.module.css';

const SPACING = 112;
const RINGS = 3;
const REACH = 240; // how far the pointer's glow spreads
const MAX_APPS = 12;
const GLYPHS = [FileText, Image, QrCode, Music, Calculator, ScanLine, Type, Video, Palette, Lock, CodeXml, Languages, Camera];
// Missing cells at the edge, so the nest looks grown and not stamped.
const GAPS = new Set(['-3,0', '-3,1', '0,3', '3,-3', '-1,-2']);

// Light that runs outwards through the gaps between cells, in three directions.
const ROUTE = 'M0 64.700V129.300L56 161.700V226.300L112 258.700V340';
const ROUTE_ANGLES = [0, 120, 240];

/** Every cell, from the centre outwards. */
const CELLS = (() => {
  const cells = [];
  for (let q = -RINGS; q <= RINGS; q++) {
    for (let r = -RINGS; r <= RINGS; r++) {
      const ring = Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r));
      if (ring > RINGS || GAPS.has(`${q},${r}`)) continue;
      const x = SPACING * (q + r / 2);
      const y = SPACING * 0.866 * r;
      cells.push({ key: `${q},${r}`, ring, x, y, angle: Math.atan2(y, x) });
    }
  }
  return cells.sort((a, b) => a.ring - b.ring || a.angle - b.angle);
})();

/** A raised white cell: its shadow, its edge and its face. */
const Tile = () => (
  <>
    <path d={HEXAGON} className={styles.edge} />
    <path d={HEXAGON} className={styles.face} />
  </>
);

/**
 * The ViteNest signature: a honeycomb where each app owns a cell. Apps fill it
 * from the centre, and the next free cell is always open for a visitor's idea.
 * `highlight` fades every cell of another kind: the key of a product type, or "idea".
 */
export default function Nest({ apps, highlight }) {
  const svg = useRef(null);
  const navigate = useNavigate();
  const words = useContent('words');
  const typeOf = useTypeOf();
  const [active, setActive] = useState(null);
  const shown = apps.slice(0, MAX_APPS);

  // Cells near the pointer brighten and draw apart.
  useEffect(() => {
    if (!window.matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) return undefined;
    let frame = 0;
    function handleMove(event) {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const matrix = svg.current?.getScreenCTM();
        if (!matrix) return;
        const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
        for (const node of svg.current.querySelectorAll('[data-x]')) {
          const distance = Math.hypot(point.x - node.dataset.x, point.y - node.dataset.y);
          node.style.setProperty('--near', Math.max(0, 1 - distance / REACH).toFixed(3));
        }
      });
    }
    window.addEventListener('pointermove', handleMove, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', handleMove);
    };
  }, []);

  const kindClass = (kind) => `${styles.tile} ${highlight && highlight !== kind ? styles.faded : ''}`;

  function labelOf(app) {
    const note = isComingSoon(app) ? words.comingSoon : isNew(app) && words.new;
    return note ? `${app.name}, ${note.toLowerCase()}` : app.name;
  }

  function linkProps(cell, label, path) {
    const activate = () => setActive({ x: cell.x, y: cell.y, label });
    const clear = () => setActive(null);
    return {
      href: path,
      'aria-label': label,
      onClick: (event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey) return;
        event.preventDefault();
        navigate(path);
      },
      onPointerEnter: activate,
      onPointerLeave: clear,
      onFocus: activate,
      onBlur: clear,
    };
  }

  function content(cell, index) {
    const app = shown[index];
    if (app) {
      return (
        <a className={`${kindClass(app.section)} tone-${typeOf(app).tone}`} {...linkProps(cell, labelOf(app), `/app/${app.appSlug}`)}>
          <Tile />
          {isImage(app.icon)
            ? <image href={app.icon} x={-28} y={-28} width={56} height={56} preserveAspectRatio="xMidYMid slice" className={styles.image} />
            : <g transform="translate(-21 -21)"><AppIcon icon={app.icon} size={42} /></g>}
        </a>
      );
    }
    if (index === shown.length) {
      return (
        <a className={`${kindClass('idea')} ${styles.idea}`} {...linkProps(cell, words.idea, '/request')}>
          <Tile />
          <g transform="translate(-21 -21)"><Plus size={42} strokeWidth={2.5} /></g>
        </a>
      );
    }
    const Glyph = cell.ring < RINGS ? GLYPHS[index % GLYPHS.length] : null;
    return (
      <g className={styles.empty} aria-hidden="true">
        <path d={HEXAGON} />
        <path d={HEXAGON} className={styles.ripple} style={{ animationDelay: `${1 + cell.ring * 0.35 + (index % 5) * 0.06}s` }} />
        {Glyph && <g transform="translate(-16 -16)"><Glyph size={32} strokeWidth={1.75} /></g>}
      </g>
    );
  }

  return (
    <svg ref={svg} className={styles.nest} viewBox="-400 -350 800 700" role="group" aria-label="Our websites and apps">
      <linearGradient id="nest-face" gradientUnits="userSpaceOnUse" x1="-20" y1="-62" x2="20" y2="62">
        <stop className={styles.top} />
        <stop offset="1" className={styles.bottom} />
      </linearGradient>
      {CELLS.map((cell, index) => (
        <g key={cell.key} transform={`translate(${cell.x} ${cell.y})`}>
          <g className={styles.enter} style={{ animationDelay: `${cell.ring * 130 + (index % 6) * 22}ms` }}>
            <g className={styles.cell} data-x={cell.x} data-y={cell.y}>{content(cell, index)}</g>
          </g>
        </g>
      ))}
      {/* After the cells, so that no neighbour covers them */}
      {shown.map((app, index) => isNew(app) && (
        <foreignObject key={app.id} x={CELLS[index].x - 14} y={CELLS[index].y - 66} width={110} height={34} className={styles.badge} aria-hidden="true">
          <span>{words.new}</span>
        </foreignObject>
      ))}
      <g className={styles.routes} aria-hidden="true">
        {ROUTE_ANGLES.map((angle, index) => (
          <path key={angle} d={ROUTE} pathLength="1" transform={`rotate(${angle})`} style={{ animationDelay: `${1 + index * 1.1}s` }} />
        ))}
      </g>
      {active && (
        <foreignObject x={active.x - 160} y={active.y - 102} width={320} height={44} className={styles.label} aria-hidden="true">
          <span>{active.label}</span>
        </foreignObject>
      )}
    </svg>
  );
}
