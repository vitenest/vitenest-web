import { useState } from 'react';
import { ChevronDown, ChevronUp, Plus, Trash2, X } from 'lucide-react';
import MediaLibrary from './MediaLibrary';
import UploadButton from './UploadButton';
import { Checkbox, Field } from './ui';
import styles from './Admin.module.css';

export const IMAGE_TYPES = 'image/jpeg,image/png,image/gif,image/webp,image/avif';
export const MEDIA_TYPES = `${IMAGE_TYPES},video/mp4,video/webm`;

/** An image as a link, an upload or an earlier upload. */
export function ImageField({ label, hint, value, onChange }) {
  const [isPicking, setIsPicking] = useState(false);
  return (
    <div className="field">
      <label className="field" style={{ margin: 0 }}>
        <span>{label} (optional)</span>
        <input value={value} onChange={(e) => onChange(e.target.value)} placeholder="https://" maxLength={2000} />
      </label>
      {hint && <small>{hint}</small>}
      {value && (
        <div className={styles.picture}>
          <img src={value} alt="" />
          <button type="button" className={styles.iconButton} onClick={() => onChange('')} aria-label={`Remove ${label.toLowerCase()}`}><X size={18} /></button>
        </div>
      )}
      <div className={styles.thumbs}>
        <UploadButton accept={IMAGE_TYPES} onUploaded={({ url }) => onChange(url)}>Upload</UploadButton>
        <button type="button" className="btn-secondary" onClick={() => setIsPicking(true)}>Choose uploaded</button>
      </div>
      {isPicking && <MediaLibrary onClose={() => setIsPicking(false)} onSelect={([url]) => onChange(url)} />}
    </div>
  );
}

const emptyItem = (fields) => Object.fromEntries(fields.map((field) => [field.key, '']));

export function MoveButtons({ items, index, name, onChange }) {
  function move(step) {
    const next = [...items];
    [next[index], next[index + step]] = [next[index + step], next[index]];
    onChange(next);
  }
  return (
    <>
      <button type="button" className={styles.iconButton} disabled={index === 0} onClick={() => move(-1)} aria-label={`Move ${name} up`}>
        <ChevronUp size={18} />
      </button>
      <button type="button" className={styles.iconButton} disabled={index === items.length - 1} onClick={() => move(1)} aria-label={`Move ${name} down`}>
        <ChevronDown size={18} />
      </button>
    </>
  );
}

function ListInput({ field, value, onChange }) {
  const set = (index, item) => onChange(value.map((current, i) => (i === index ? item : current)));
  return (
    <fieldset className={styles.fieldset}>
      <legend>{field.label}</legend>
      {field.hint && <p className={styles.hint}>{field.hint}</p>}
      {value.map((item, index) => {
        const name = `${field.item} ${index + 1}`;
        return (
          <div key={index} className={styles.contentItem}>
            <div className={styles.contentItemHeader}>
              <strong>{name[0].toUpperCase() + name.slice(1)}</strong>
              {!field.fixed && (
                <>
                  <MoveButtons items={value} index={index} name={name} onChange={onChange} />
                  <button
                    type="button"
                    className={`${styles.iconButton} ${styles.dangerButton}`}
                    onClick={() => onChange(value.filter((_, i) => i !== index))}
                    aria-label={`Remove ${name}`}
                  >
                    <Trash2 size={17} />
                  </button>
                </>
              )}
            </div>
            <ContentFields fields={field.fields} values={item} onChange={(next) => set(index, next)} />
          </div>
        );
      })}
      {!field.fixed && value.length < (field.max ?? 60) && (
        <button type="button" className={`btn-secondary ${styles.addItem}`} onClick={() => onChange([...value, emptyItem(field.fields)])}>
          <Plus size={17} /> Add {field.item}
        </button>
      )}
    </fieldset>
  );
}

function OrderInput({ field, value, onChange }) {
  const labels = Object.fromEntries(field.options);
  return (
    <fieldset className={styles.fieldset}>
      <legend>{field.label}</legend>
      <p className={styles.hint}>{field.hint}</p>
      {value.map((item, index) => (
        <div key={item.id} className={styles.orderRow}>
          <Checkbox
            label={labels[item.id]}
            checked={item.show}
            onChange={(show) => onChange(value.map((current) => (current === item ? { ...item, show } : current)))}
          />
          <MoveButtons items={value} index={index} name={labels[item.id]} onChange={onChange} />
        </div>
      ))}
    </fieldset>
  );
}

/** Inputs for a list of fields like those in shared/content.js. */
export function ContentFields({ fields, values, onChange }) {
  return fields.map((field) => {
    const value = values[field.key];
    const set = (next) => onChange({ ...values, [field.key]: next });
    if (field.type === 'list') return <ListInput key={field.key} field={field} value={value} onChange={set} />;
    if (field.type === 'order') return <OrderInput key={field.key} field={field} value={value} onChange={set} />;

    if (field.type === 'switch') return <Checkbox key={field.key} label={field.label} hint={field.hint} checked={value} onChange={set} />;
    if (field.type === 'image') return <ImageField key={field.key} label={field.label} hint={field.hint} value={value} onChange={set} />;

    const label = field.optional ? `${field.label} (optional)` : field.label;
    if (field.type === 'lines') {
      return (
        <Field key={field.key} label={label} hint={field.hint}>
          <textarea rows={10} value={value.join('\n')} onChange={(e) => set(e.target.value.split('\n'))} />
        </Field>
      );
    }
    if (field.type === 'long') {
      return (
        <Field key={field.key} label={label} hint={field.hint}>
          <textarea rows={field.rows ?? 2} value={value} required={field.required} maxLength={field.max ?? 5000} onChange={(e) => set(e.target.value)} />
        </Field>
      );
    }
    const isLink = field.type === 'link';
    return (
      <Field key={field.key} label={label} hint={field.hint ?? (isLink ? 'A page such as /contact, or a full address starting with https://' : undefined)}>
        <input value={value} maxLength={isLink ? 2000 : field.max ?? 200} required={!field.optional} onChange={(e) => set(e.target.value)} />
      </Field>
    );
  });
}
