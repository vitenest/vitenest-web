import { useState } from 'react';
import { Field } from '../ui';
import { SIZES } from './sizes';
import styles from '../Admin.module.css';

/** A standard ad size, one that fits the space, or own numbers. Calls onChange({ width, height }). */
export default function SizeField({ width, height, onChange }) {
  const [isCustom, setIsCustom] = useState(false);
  const isStandard = SIZES.some(([size]) => size === `${width}x${height}`);
  const isAuto = !width && !height;
  const value = isCustom || !(isStandard || isAuto) ? 'custom' : isAuto ? 'auto' : `${width}x${height}`;

  function choose(next) {
    setIsCustom(next === 'custom');
    if (next === 'auto') onChange({ width: null, height: null });
    else if (next !== 'custom') {
      const [w, h] = next.split('x').map(Number);
      onChange({ width: w, height: h });
    }
  }

  return (
    <>
      <Field label="Size">
        <select value={value} onChange={(e) => choose(e.target.value)}>
          {SIZES.map(([size, label]) => <option key={size} value={size}>{size.replace('x', ' × ')} ({label})</option>)}
          <option value="auto">Fit the space (responsive)</option>
          <option value="custom">Custom size</option>
        </select>
      </Field>
      {value === 'custom' && (
        <div className={styles.columns}>
          <Field label="Width in pixels">
            <input type="number" min={1} max={4000} value={width ?? ''} onChange={(e) => onChange({ width: e.target.value, height })} />
          </Field>
          <Field label="Height in pixels">
            <input type="number" min={1} max={4000} value={height ?? ''} onChange={(e) => onChange({ width, height: e.target.value })} />
          </Field>
        </div>
      )}
    </>
  );
}
