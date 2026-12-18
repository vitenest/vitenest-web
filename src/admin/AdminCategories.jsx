import { useState } from 'react';
import { categoryMeta } from '../../shared/seo';
import { useSite, useTypeOf } from '../common/context/useContent';
import { Pencil, Plus, Star, Trash2 } from 'lucide-react';
import { api, useApi } from '../common/api';
import SeoFields from './SeoFields';
import { Badge, Checkbox, Field, FormModal, Loaded, PageHeader } from './ui';
import styles from './Admin.module.css';

/** Adds a category, or edits `original` when it is given. */
function CategoryForm({ original, onClose, onSaved }) {
  const site = useSite();
  const [category, setCategory] = useState(original ?? {
    name: '', slug: '', section: site.types[0]?.key, description: '', isFeatured: true, metaTitle: '', metaDescription: '', shareImage: '', isNoindex: false,
  });
  return (
    <FormModal
      wide
      title={original ? `Edit ${original.name}` : 'Add category'}
      saveLabel={original ? 'Save' : 'Add category'}
      onClose={onClose}
      onSave={async () => {
        await api(original ? `/api/admin/categories/${original.id}` : '/api/admin/categories', {
          method: original ? 'PUT' : 'POST',
          body: category,
        });
        onSaved();
      }}
    >
      <Field label="Name">
        <input
          value={category.name}
          onChange={(e) => setCategory({ ...category, name: e.target.value })}
          required
          maxLength={80}
          placeholder="Image editors"
        />
      </Field>
      <Field label="Used for" hint={original && 'This cannot change, because the listings inside belong to it.'}>
        <select disabled={Boolean(original)} value={category.section} onChange={(e) => setCategory({ ...category, section: e.target.value })}>
          {site.types.map((type) => <option key={type.key} value={type.key}>{type.plural}</option>)}
        </select>
      </Field>
      <Field label="Description" hint="Shown at the top of the category’s page. A few sentences about what these tools do help it rank.">
        <textarea rows={4} value={category.description} maxLength={5000} onChange={(e) => setCategory({ ...category, description: e.target.value })} />
      </Field>
      <Checkbox
        label="Feature on the home page"
        hint="Shows this category and its tools in the categories section."
        checked={category.isFeatured}
        onChange={(isFeatured) => setCategory({ ...category, isFeatured })}
      />
      <SeoFields value={category} prefix="/category/" slugKey="slug" automatic={categoryMeta(site, { ...category, metaTitle: '', metaDescription: '' }, [])} onChange={(changes) => setCategory({ ...category, ...changes })} />
    </FormModal>
  );
}

export default function AdminCategories() {
  const typeOf = useTypeOf();
  const request = useApi('/api/categories');
  const [editing, setEditing] = useState(null); // null, 'new' or a category

  async function handleDelete(category) {
    if (!window.confirm(`Delete "${category.name}"? Listings in it stay, but lose their category.`)) return;
    try {
      await api(`/api/admin/categories/${category.id}`, { method: 'DELETE' });
      request.reload();
    } catch (err) {
      window.alert(err.message);
    }
  }

  return (
    <>
      <PageHeader title="Categories" description="Groups for your products. Featured ones, marked with a star, show on the home page.">
        <button className="btn-primary" onClick={() => setEditing('new')}><Plus size={18} /> Add category</button>
      </PageHeader>
      <Loaded request={request}>
        {request.data?.length === 0 ? (
          <div className="panel notice"><h2>No categories yet</h2><p>Add one to group your listings.</p></div>
        ) : (
          <div className={`panel ${styles.tableWrap}`}>
            <table className={styles.table}>
              <thead><tr><th>Name</th><th>Used for</th><th><span className="visually-hidden">Actions</span></th></tr></thead>
              <tbody>
                {request.data?.map((category) => (
                  <tr key={category.id}>
                    <td>
                      {category.name}{' '}
                      {category.isFeatured && <Star size={15} color="var(--star)" fill="var(--star)" aria-label="Featured" />}
                    </td>
                    <td><Badge>{typeOf(category).plural}</Badge></td>
                    <td className={styles.rowActions}>
                      <button className={styles.iconButton} onClick={() => setEditing(category)} aria-label={`Edit ${category.name}`}>
                        <Pencil size={18} />
                      </button>
                      <button
                        className={`${styles.iconButton} ${styles.dangerButton}`}
                        onClick={() => handleDelete(category)}
                        aria-label={`Delete ${category.name}`}
                      >
                        <Trash2 size={18} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Loaded>
      {editing && (
        <CategoryForm
          original={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={request.reload}
        />
      )}
    </>
  );
}
