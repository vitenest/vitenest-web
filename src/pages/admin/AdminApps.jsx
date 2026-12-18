import { useState } from 'react';
import { ExternalLink, Pencil, Plus, Star, Trash2 } from 'lucide-react';
import { api, useApi } from '../../lib/api';
import { isComingSoon } from '../../lib/kind';
import AppForm from './AppForm';
import { Loaded, PageHeader } from './ui';
import styles from './Admin.module.css';

const COPY = {
  Website: { title: 'Websites', description: 'Websites listed on ViteNest.', add: 'Add website' },
  'Android App': { title: 'Android apps', description: 'Android apps listed on ViteNest.', add: 'Add app' },
};

export default function AdminApps({ section }) {
  const apps = useApi('/api/apps');
  const categories = useApi('/api/categories');
  const [editing, setEditing] = useState(null); // null, 'new' or the full app
  const copy = COPY[section];
  const visible = apps.data?.filter((app) => app.section === section) ?? [];

  function reload() {
    apps.reload();
    categories.reload();
  }

  async function handleStarter() {
    try {
      await api('/api/admin/starter', { method: 'POST' });
      reload();
    } catch (err) {
      window.alert(err.message);
    }
  }

  async function handleEdit(app) {
    try {
      // The list leaves out legal texts, so load the complete app first.
      setEditing(await api(`/api/admin/apps/${app.id}`));
    } catch (err) {
      window.alert(err.message);
    }
  }

  async function handleDelete(app) {
    if (!window.confirm(`Delete "${app.name}"? This cannot be undone.`)) return;
    try {
      await api(`/api/admin/apps/${app.id}`, { method: 'DELETE' });
      apps.reload();
    } catch (err) {
      window.alert(err.message);
    }
  }

  return (
    <>
      <PageHeader title={copy.title} description={copy.description}>
        <button className="btn-primary" onClick={() => setEditing('new')}><Plus size={18} /> {copy.add}</button>
      </PageHeader>
      <Loaded request={apps}>
        {visible.length === 0 ? (
          <div className="panel notice">
            <h2>Nothing listed yet</h2>
            <p>What you add here appears on the public website.</p>
            {apps.data?.length === 0 && (
              <>
                <p>Not ready? Add a starter set of categories, websites and apps marked as coming soon, then edit them.</p>
                <button className="btn-secondary" onClick={handleStarter}>Add starter set</button>
              </>
            )}
          </div>
        ) : (
          <div className={`panel ${styles.tableWrap}`}>
            <table className={styles.table}>
              <thead><tr><th>Name</th><th>Category</th><th>Link</th><th><span className="visually-hidden">Actions</span></th></tr></thead>
              <tbody>
                {visible.map((app) => (
                  <tr key={app.id}>
                    <td>
                      {app.name}{' '}
                      {app.isFeatured && <Star size={15} color="var(--star)" fill="var(--star)" aria-label="Featured" />}
                    </td>
                    <td>{categories.data?.find((c) => c.id === app.categoryId)?.name ?? 'None'}</td>
                    <td>
                      {isComingSoon(app) ? 'Coming soon' : (
                        <a href={app.link} target="_blank" rel="noopener noreferrer">
                          {app.link.replace(/^https?:\/\/(www\.)?/, '').slice(0, 40)} <ExternalLink size={13} />
                        </a>
                      )}
                    </td>
                    <td className={styles.rowActions}>
                      <button className={styles.iconButton} onClick={() => handleEdit(app)} aria-label={`Edit ${app.name}`}>
                        <Pencil size={18} />
                      </button>
                      <button
                        className={`${styles.iconButton} ${styles.dangerButton}`}
                        onClick={() => handleDelete(app)}
                        aria-label={`Delete ${app.name}`}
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
        <AppForm
          app={editing === 'new' ? null : editing}
          section={section}
          categories={categories.data ?? []}
          onClose={() => setEditing(null)}
          onSaved={reload}
        />
      )}
    </>
  );
}
