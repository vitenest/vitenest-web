import { CircleCheck, CircleDashed } from 'lucide-react';
import { useSite } from '../common/context/useContent';
import { Checkbox, Field } from './ui';
import { ImageField } from './fields';
import styles from './Admin.module.css';

// About how much Google shows before it cuts the text off.
const MAX_TITLE = 60;
const MAX_DESCRIPTION = 160;

export function SearchPreview({ path, title, description }) {
  const { origin } = useSite();
  return (
    <div className={styles.preview}>
      <small>{origin.replace(/^https?:\/\//, '')}{path}</small>
      <strong>{title}</strong>
      <p>{description}</p>
    </div>
  );
}

function Length({ text, max }) {
  return <span className={text.length > max ? styles.tooLong : undefined}>{text.length} of {max} characters{text.length > max && ', the end may be cut off'}</span>;
}

/**
 * The search settings of a product, category, type or post. `automatic` has the title
 * and description that are used while the fields are empty.
 */
export default function SeoFields({ value, onChange, automatic, prefix, slugKey, checks }) {
  const { origin } = useSite();
  const title = value.metaTitle || automatic.title;
  const description = value.metaDescription || automatic.description;
  return (
    <>
      <h3 className={styles.sectionTitle}>Search engines</h3>
      {checks && (
        <>
          <p className={styles.hint}>{checks.filter(([, done]) => done).length} of {checks.length} things that help this page rank are done.</p>
          <ul className={styles.checks}>
            {checks.map(([label, done]) => (
              <li key={label} data-done={done || undefined}>{done ? <CircleCheck size={17} /> : <CircleDashed size={17} />} {label}</li>
            ))}
          </ul>
        </>
      )}
      <SearchPreview path={prefix + (value[slugKey] || '…')} title={title} description={description} />
      <Field label="Search title (optional)" hint={<Length text={title} max={MAX_TITLE} />}>
        <input value={value.metaTitle} maxLength={200} placeholder={automatic.title} onChange={(e) => onChange({ metaTitle: e.target.value })} />
      </Field>
      <Field label="Search description (optional)" hint={<Length text={description} max={MAX_DESCRIPTION} />}>
        <textarea rows={3} value={value.metaDescription} maxLength={500} placeholder={automatic.description} onChange={(e) => onChange({ metaDescription: e.target.value })} />
      </Field>
      <Field label="Page address (optional)" hint={`${origin}${prefix}${value[slugKey] || '…'}. Made from the name if left empty. Changing it later breaks old links.`}>
        <input value={value[slugKey]} maxLength={80} onChange={(e) => onChange({ [slugKey]: e.target.value })} />
      </Field>
      <ImageField label="Image for shared links" hint="Best at 1200 × 630 pixels." value={value.shareImage} onChange={(shareImage) => onChange({ shareImage })} />
      {'isNoindex' in value && (
        <Checkbox label="Hide from search engines" checked={value.isNoindex} onChange={(isNoindex) => onChange({ isNoindex })} />
      )}
    </>
  );
}
