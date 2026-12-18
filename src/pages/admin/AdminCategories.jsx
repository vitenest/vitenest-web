import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { api, useApi } from '../../lib/api';
import { Badge, Field, FormModal, Loaded, PageHeader } from './ui';
import styles from './Admin.module.css';

function CategoryForm({ onClose, onSaved }) {
  const [category, setCategory] = useState({ name: '', section: 'Website' });
  return (
    <FormModal
      title="Add category"
      saveLabel="Add category"
      onClose={onClose}
      onSave={async () => {
        await api('/api/admin/categories', { method: 'POST', body: category });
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
      <Field label="Used for">
        <select value={category.section} onChange={(e) => setCategory({ ...category, section: e.target.value })}>
          <option value="Website">Websites</option>
          <option value="Android App">Android apps</option>
        </select>
      </Field>
    </FormModal>
  );
}

export default function AdminCategories() {
  const request = useApi('/api/categories');
  const [isAdding, setIsAdding] = useState(false);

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
      <PageHeader title="Categories" description="Groups for your websites and Android apps.">
        <button className="btn-primary" onClick={() => setIsAdding(true)}><Plus size={18} /> Add category</button>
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
                    <td>{category.name}</td>
                    <td><Badge>{category.section === 'Website' ? 'Websites' : 'Android apps'}</Badge></td>
                    <td className={styles.rowActions}>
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
      {isAdding && <CategoryForm onClose={() => setIsAdding(false)} onSaved={request.reload} />}
    </>
  );
}
