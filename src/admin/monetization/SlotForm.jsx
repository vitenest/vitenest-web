import { useState } from 'react';
import { api } from '../../common/api';
import { Checkbox, Field, FormModal } from '../ui';
import { DEVICES, SIZES } from './sizes';
import styles from '../Admin.module.css';

const EMPTY = {
  name: '', width: 300, height: 250, placement: 'selector', selector: '', position: 'after', device: 'all', isActive: true,
};

function initialSize({ width, height }) {
  if (!width && !height) return 'auto';
  return SIZES.some(([size]) => size === `${width}x${height}`) ? `${width}x${height}` : 'custom';
}

export default function SlotForm({ site, slot, onClose, onSaved }) {
  const isApp = site.kind === 'app';
  const [form, setForm] = useState(slot ?? { ...EMPTY, placement: isApp ? 'manual' : 'selector' });
  const [size, setSize] = useState(() => initialSize(form));
  const update = (changes) => setForm({ ...form, ...changes });

  function handleSize(value) {
    setSize(value);
    if (value === 'auto') update({ width: null, height: null });
    else if (value !== 'custom') {
      const [width, height] = value.split('x').map(Number);
      update({ width, height });
    }
  }

  return (
    <FormModal
      title={slot ? `Edit ${slot.name}` : `Add a slot to ${site.name}`}
      saveLabel={slot ? 'Save' : 'Add slot'}
      onClose={onClose}
      onSave={async () => {
        await api(slot ? `/api/admin/placements/slots/${slot.id}` : `/api/admin/placements/sites/${site.id}/slots`, {
          method: slot ? 'PUT' : 'POST',
          body: form,
        });
        onSaved();
      }}
    >
      <Field label="Slot name">
        <input value={form.name} onChange={(e) => update({ name: e.target.value })} required maxLength={80} placeholder="Below header" />
      </Field>
      <Field label="Size">
        <select value={size} onChange={(e) => handleSize(e.target.value)}>
          {SIZES.map(([value, label]) => <option key={value} value={value}>{value.replace('x', ' × ')} ({label})</option>)}
          <option value="auto">Fit the space (responsive)</option>
          <option value="custom">Custom size</option>
        </select>
      </Field>
      {size === 'custom' && (
        <div className={styles.columns}>
          <Field label="Width in pixels">
            <input type="number" min={1} max={4000} value={form.width ?? ''} onChange={(e) => update({ width: e.target.value })} />
          </Field>
          <Field label="Height in pixels">
            <input type="number" min={1} max={4000} value={form.height ?? ''} onChange={(e) => update({ height: e.target.value })} />
          </Field>
        </div>
      )}

      {!isApp && (
        <>
          <Field label="Where it shows">
            <select value={form.placement} onChange={(e) => update({ placement: e.target.value })}>
              <option value="selector">Next to something on the page</option>
              <option value="sticky_bottom">Stuck to the bottom of the screen</option>
              <option value="sticky_top">Stuck to the top of the screen</option>
              <option value="manual">Where I paste its tag myself</option>
            </select>
          </Field>
          {form.placement === 'selector' && (
            <div className={styles.columns}>
              <Field label="Position">
                <select value={form.position} onChange={(e) => update({ position: e.target.value })}>
                  <option value="before">Before</option>
                  <option value="prepend">At the start of</option>
                  <option value="append">At the end of</option>
                  <option value="after">After</option>
                </select>
              </Field>
              <Field label="Page element" hint="A CSS selector: header, footer, #content or article p:nth-of-type(3).">
                <input
                  className={styles.code}
                  value={form.selector}
                  onChange={(e) => update({ selector: e.target.value })}
                  required
                  placeholder="header"
                  list="common-selectors"
                />
                <datalist id="common-selectors">
                  {['header', 'nav', 'main', 'article', 'aside', 'footer', 'body', 'h1'].map((s) => <option key={s} value={s} />)}
                </datalist>
              </Field>
            </div>
          )}
          <Field label="Devices">
            <select value={form.device} onChange={(e) => update({ device: e.target.value })}>
              {Object.entries(DEVICES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </Field>
        </>
      )}
      <Checkbox label="Slot is on" checked={form.isActive} onChange={(isActive) => update({ isActive })} />
    </FormModal>
  );
}
