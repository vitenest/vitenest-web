import { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Plus, Trash2 } from 'lucide-react';
import { api, useApi } from '../common/api';
import { Badge, Field, FormModal, Loaded, PageHeader } from './ui';
import styles from './Admin.module.css';

const EMPTY = { name: '', username: '', password: '', role: 'editor' };

function UserForm({ onClose, onSaved }) {
  const [user, setUser] = useState(EMPTY);
  const set = (key) => (event) => setUser({ ...user, [key]: event.target.value });

  return (
    <FormModal
      title="Add user"
      saveLabel="Add user"
      onClose={onClose}
      onSave={async () => {
        await api('/api/admin/users', { method: 'POST', body: user });
        onSaved();
      }}
    >
      <Field label="Full name"><input value={user.name} onChange={set('name')} required /></Field>
      <Field label="Username">
        <input value={user.username} onChange={set('username')} required autoComplete="off" />
      </Field>
      <Field label="Password" hint="At least 10 characters.">
        <input type="password" value={user.password} onChange={set('password')} required minLength={10} autoComplete="new-password" />
      </Field>
      <Field label="Role" hint="Editors manage listings, categories and messages. Only administrators manage ads and users.">
        <select value={user.role} onChange={set('role')}>
          <option value="editor">Editor</option>
          <option value="admin">Administrator</option>
        </select>
      </Field>
    </FormModal>
  );
}

export default function AdminUsers() {
  const currentUser = useOutletContext();
  const request = useApi('/api/admin/users');
  const [isAdding, setIsAdding] = useState(false);

  async function handleDelete(user) {
    if (!window.confirm(`Delete ${user.name}? They will be signed out right away.`)) return;
    try {
      await api(`/api/admin/users/${user.id}`, { method: 'DELETE' });
      request.reload();
    } catch (err) {
      window.alert(err.message);
    }
  }

  return (
    <>
      <PageHeader title="Users" description="People who can sign in to this admin panel.">
        <button className="btn-primary" onClick={() => setIsAdding(true)}><Plus size={18} /> Add user</button>
      </PageHeader>
      <Loaded request={request}>
        <div className={`panel ${styles.tableWrap}`}>
          <table className={styles.table}>
            <thead><tr><th>Name</th><th>Username</th><th>Role</th><th>Added</th><th><span className="visually-hidden">Actions</span></th></tr></thead>
            <tbody>
              {request.data?.map((user) => (
                <tr key={user.id}>
                  <td>{user.name}</td>
                  <td>{user.username}</td>
                  <td><Badge tone={user.role === 'admin' ? 'accent' : 'neutral'}>{user.role === 'admin' ? 'Administrator' : 'Editor'}</Badge></td>
                  <td>{new Date(user.createdAt).toLocaleDateString()}</td>
                  <td className={styles.rowActions}>
                    {!user.isBuiltin && user.id !== currentUser.id && (
                      <button
                        className={`${styles.iconButton} ${styles.dangerButton}`}
                        onClick={() => handleDelete(user)}
                        aria-label={`Delete ${user.name}`}
                      >
                        <Trash2 size={18} />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Loaded>
      {isAdding && <UserForm onClose={() => setIsAdding(false)} onSaved={request.reload} />}
    </>
  );
}
