import { useState } from 'react';
import { Download, ExternalLink, Pencil, Plus, Star, Trash2 } from 'lucide-react';
import { api, useApi } from '../common/api';
import { inSentence, isComingSoon } from '../../shared/types';
import AppForm from './AppForm';
import { Loaded, PageHeader } from './ui';
import styles from './Admin.module.css';

/** The products of one type. */
export default function AdminApps({ type }) {
  const apps = useApi('/api/apps');
  const categories = useApi('/api/categories');
  const [editing, setEditing] = useState(null); // null, 'new' or the full app
  const visible = apps.data?.filter((app) => app.section === type.key) ?? [];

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
      <PageHeader title={type.plural} description={`Everything listed under ${inSentence(type.plural)}.`}>
        <button className="btn-primary" onClick={() => setEditing('new')}><Plus size={18} /> Add {inSentence(type.name)}</button>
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
                      <a href={`/app/${app.appSlug}`} target="_blank" rel="noopener">{app.name}</a>{' '}
                      {app.isFeatured && <Star size={15} color="var(--star)" fill="var(--star)" aria-label="Featured" />}
                    </td>
                    <td>{categories.data?.find((c) => c.id === app.categoryId)?.name ?? 'None'}</td>
                    <td>
                      {isComingSoon(app) ? 'Coming soon' : (
                        <>
                          {app.link && (
                            <a href={app.link} target="_blank" rel="noopener noreferrer">
                              {app.link.replace(/^https?:\/\/(www\.)?/, '').slice(0, 40)} <ExternalLink size={13} />
                            </a>
                          )}
                          {app.link && app.file && <br />}
                          {app.file && <a href={app.file.url}>{app.file.name} <Download size={13} /></a>}
                        </>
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
          type={type}
          categories={categories.data ?? []}
          onClose={() => setEditing(null)}
          onSaved={reload}
        />
      )}
    </>
  );
}
