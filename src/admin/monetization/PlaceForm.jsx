import { useState } from 'react';
import { api } from '../../common/api';
import { Field, FormModal } from '../ui';
import styles from '../Admin.module.css';

/** An ad place of the user's own, next to the standard ones. */
export default function PlaceForm({ site, onClose, onSaved }) {
  const [form, setForm] = useState({ name: '', placement: 'manual', position: 'after', selector: '' });
  const set = (key) => (event) => setForm({ ...form, [key]: event.target.value });

  return (
    <FormModal
      title="Add your own place"
      saveLabel="Add place"
      onClose={onClose}
      onSave={async () => {
        await api(`/api/admin/placements/sites/${site.id}/places`, { method: 'POST', body: form });
        onSaved();
      }}
    >
      <Field label="Name"><input value={form.name} onChange={set('name')} required maxLength={80} placeholder="Next to the download button" /></Field>
      <Field label="Where it shows" hint={form.placement === 'manual' ? 'You get a short tag to paste on your website.' : undefined}>
        <select value={form.placement} onChange={set('placement')}>
          <option value="manual">Where I paste its tag</option>
          <option value="selector">Next to something on the page (advanced)</option>
        </select>
      </Field>
      {form.placement === 'selector' && (
        <div className={styles.columns}>
          <Field label="Position">
            <select value={form.position} onChange={set('position')}>
              <option value="before">Before</option>
              <option value="prepend">At the start of</option>
              <option value="append">At the end of</option>
              <option value="after">After</option>
            </select>
          </Field>
          <Field label="Page element" hint="A CSS selector, such as #content.">
            <input className={styles.code} value={form.selector} onChange={set('selector')} required />
          </Field>
        </div>
      )}
    </FormModal>
  );
}
