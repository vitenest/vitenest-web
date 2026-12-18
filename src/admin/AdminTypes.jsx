import { useContext, useState } from 'react';
import { Link } from 'react-router-dom';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { typeMeta } from '../../shared/seo';
import { DISPLAYS, SCHEMA_TYPES, TONES } from '../../shared/types';
import AppIcon from '../common/components/AppIcon';
import HexIcon from '../common/components/HexIcon';
import { ContentContext } from '../common/context/useContent';
import { api, useApi } from '../common/api';
import { MoveButtons } from './fields';
import SeoFields from './SeoFields';
import { Field, FormModal, Loaded, PageHeader } from './ui';
import styles from './Admin.module.css';

const EMPTY = {
  name: '', plural: '', slug: '', icon: 'Box', tone: 'pink', display: 'cards', schemaType: 'SoftwareApplication', platform: '',
  button: 'Open', note: '', intro: '', metaTitle: '', metaDescription: '', shareImage: '',
};

function TypeForm({ original, onClose, onSaved }) {
  const { site } = useContext(ContentContext);
  const [type, setType] = useState(original ?? EMPTY);
  const set = (key) => (event) => setType({ ...type, [key]: event.target.value });
  return (
    <FormModal
      wide
      title={original ? `Edit ${original.plural}` : 'Add product type'}
      onClose={onClose}
      onSave={async () => {
        await api(original ? `/api/admin/types/${encodeURIComponent(original.key)}` : '/api/admin/types', { method: original ? 'PUT' : 'POST', body: type });
        onSaved();
      }}
    >
      <div className={styles.columns}>
        <Field label="Name of one"><input value={type.name} onChange={set('name')} required maxLength={60} placeholder="POS app" /></Field>
        <Field label="Name of several"><input value={type.plural} onChange={set('plural')} required maxLength={60} placeholder="POS apps" /></Field>
        <Field label="Icon" hint="A name from lucide.dev/icons, such as Store.">
          <span className={styles.inline}>
            <span className={styles.iconPreview}><AppIcon icon={type.icon} /></span>
            <input value={type.icon} onChange={set('icon')} maxLength={60} />
          </span>
        </Field>
        <Field label="Color">
          <span className={`${styles.inline} tone-${type.tone}`}>
            <HexIcon icon={type.icon} size={46} />
            <select value={type.tone} onChange={set('tone')}>
              {TONES.map((tone) => <option key={tone} value={tone}>{tone[0].toUpperCase() + tone.slice(1)}</option>)}
            </select>
          </span>
        </Field>
        <Field label="Button on a product’s page"><input value={type.button} onChange={set('button')} required maxLength={60} /></Field>
        <Field label="Look on the home page">
          <select value={type.display} onChange={set('display')}>{DISPLAYS.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>
        </Field>
        <Field label="Kind of software" hint="Told to search engines.">
          <select value={type.schemaType} onChange={set('schemaType')}>{SCHEMA_TYPES.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>
        </Field>
        <Field label="Runs on (optional)" hint="For example Windows or iOS."><input value={type.platform} onChange={set('platform')} maxLength={100} /></Field>
      </div>
      <Field label="Short note (optional)" hint="Shown above its products in the categories section.">
        <input value={type.note} onChange={set('note')} maxLength={200} placeholder="For your shop" />
      </Field>
      <Field label="Introduction (optional)" hint="Shown at the top of its page and section.">
        <textarea rows={2} value={type.intro} onChange={set('intro')} maxLength={2000} />
      </Field>
      <SeoFields
        value={type}
        prefix="/tools/"
        slugKey="slug"
        automatic={typeMeta(site, { ...type, plural: type.plural || 'Name', metaTitle: '', metaDescription: '' }, [])}
        onChange={(changes) => setType({ ...type, ...changes })}
      />
    </FormModal>
  );
}

export default function AdminTypes() {
  const { site: { types }, update } = useContext(ContentContext);
  const apps = useApi('/api/apps');
  const [editing, setEditing] = useState(null); // null, 'new' or a type

  // The menu and every form read the types from the site, so refresh them there.
  const refresh = async () => update({ types: await api('/api/types') });

  async function run(action) {
    try {
      await action();
      await refresh();
    } catch (err) {
      window.alert(err.message);
    }
  }

  return (
    <>
      <PageHeader title="Product types" description="What you make: websites, apps, software. Each type gets its own page, filter and menu entry here. Visitors see it once it has a product.">
        <button className="btn-primary" onClick={() => setEditing('new')}><Plus size={18} /> Add product type</button>
      </PageHeader>
      <Loaded request={apps}>
        <div className={`panel ${styles.tableWrap}`}>
          <table className={styles.table}>
            <thead><tr><th>Type</th><th>Products</th><th><span className="visually-hidden">Actions</span></th></tr></thead>
            <tbody>
              {types.map((type, index) => (
                <tr key={type.key}>
                  <td>
                    <Link to={`/admin/products/${type.slug}`} className={`${styles.inline} tone-${type.tone}`}><HexIcon icon={type.icon} size={40} /> {type.plural}</Link>
                  </td>
                  <td className={styles.number}>{apps.data?.filter((app) => app.section === type.key).length}</td>
                  <td>
                    <div className={styles.rowActions}>
                      <MoveButtons
                        items={types}
                        index={index}
                        name={type.plural}
                        onChange={(next) => run(() => api('/api/admin/types-order', { method: 'PUT', body: { keys: next.map((item) => item.key) } }))}
                      />
                      <button className={styles.iconButton} onClick={() => setEditing(type)} aria-label={`Edit ${type.plural}`}><Pencil size={18} /></button>
                      <button
                        className={`${styles.iconButton} ${styles.dangerButton}`}
                        onClick={() => window.confirm(`Delete "${type.plural}"?`) && run(() => api(`/api/admin/types/${encodeURIComponent(type.key)}`, { method: 'DELETE' }))}
                        aria-label={`Delete ${type.plural}`}
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Loaded>
      {editing && <TypeForm original={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={refresh} />}
    </>
  );
}
