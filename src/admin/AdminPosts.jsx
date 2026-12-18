import { Link } from 'react-router-dom';
import { ExternalLink, Pencil, Plus, Trash2 } from 'lucide-react';
import { api, useApi } from '../common/api';
import { Badge, Loaded, PageHeader } from './ui';
import styles from './Admin.module.css';

function status(post) {
  if (!post.isPublished) return ['neutral', 'Draft'];
  const date = new Date(post.publishedAt);
  return date > new Date() ? ['accent', `Planned for ${date.toLocaleString()}`] : ['success', 'Published'];
}

export default function AdminPosts() {
  const request = useApi('/api/admin/posts');

  async function handleDelete(post) {
    if (!window.confirm(`Delete "${post.title}"? This cannot be undone.`)) return;
    try {
      await api(`/api/admin/posts/${post.id}`, { method: 'DELETE' });
      request.reload();
    } catch (err) {
      window.alert(err.message);
    }
  }

  return (
    <>
      <PageHeader title="Blog" description="Guides and news that bring visitors to your products.">
        <Link to="/admin/blog/new" className="btn-primary"><Plus size={18} /> Write post</Link>
      </PageHeader>
      <Loaded request={request}>
        {request.data?.length === 0 ? (
          <div className="panel notice"><h2>No posts yet</h2><p>Start with a guide that answers a question your product solves.</p></div>
        ) : (
          <div className={`panel ${styles.tableWrap}`}>
            <table className={styles.table}>
              <thead><tr><th>Title</th><th>Status</th><th><span className="visually-hidden">Actions</span></th></tr></thead>
              <tbody>
                {request.data?.map((post) => {
                  const [tone, label] = status(post);
                  return (
                    <tr key={post.id}>
                      <td><Link to={`/admin/blog/${post.id}`}>{post.title}</Link></td>
                      <td><Badge tone={tone}>{label}</Badge></td>
                      <td>
                        <div className={styles.rowActions}>
                          {label === 'Published' && (
                            <a href={`/blog/${post.slug}`} target="_blank" rel="noopener" className={styles.iconButton} aria-label={`View ${post.title}`}><ExternalLink size={18} /></a>
                          )}
                          <Link to={`/admin/blog/${post.id}`} className={styles.iconButton} aria-label={`Edit ${post.title}`}><Pencil size={18} /></Link>
                          <button className={`${styles.iconButton} ${styles.dangerButton}`} onClick={() => handleDelete(post)} aria-label={`Delete ${post.title}`}><Trash2 size={18} /></button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Loaded>
    </>
  );
}
