import { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Pencil, Plus, Send, Trash2 } from 'lucide-react';
import { api, useApi } from '../common/api';
import { ImageField } from './fields';
import { Badge, Checkbox, Field, FormModal, Loaded, PageHeader } from './ui';
import styles from './Admin.module.css';

const NEW_ACCOUNT = { name: '', host: '', port: 587, security: 'starttls', username: '', password: '', fromName: '', fromEmail: '' };
const toList = (text) => text.split(/[\s,;]+/).filter(Boolean);

/** One part of the settings with its own save button. onSave may throw. */
function Section({ title, description, onSave, children }) {
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();
    setStatus('saving');
    setError('');
    try {
      await onSave();
      setStatus('saved');
    } catch (err) {
      setError(err.message);
      setStatus('');
    }
  }

  return (
    <section className="panel">
      <form onSubmit={handleSubmit} onChange={() => setStatus('')}>
        <header className={styles.contentHeader}><div><h2>{title}</h2><p className={styles.hint} style={{ margin: 0 }}>{description}</p></div></header>
        <div className={styles.contentBody}>{children}</div>
        <footer className={styles.contentFooter} style={{ position: 'static' }}>
          {error && <p role="alert" className="error-message">{error}</p>}
          <span role="status">{status === 'saved' && 'Saved.'}</span>
          <button className="btn-primary" disabled={status === 'saving'}>{status === 'saving' ? 'Saving…' : 'Save'}</button>
        </footer>
      </form>
    </section>
  );
}

function AccountForm({ original, onClose, onSaved }) {
  const [account, setAccount] = useState({ ...NEW_ACCOUNT, ...original });
  const set = (key) => (event) => setAccount({ ...account, [key]: event.target.value });
  return (
    <FormModal
      title={original ? `Edit ${original.name}` : 'Add email account'}
      onClose={onClose}
      onSave={async () => {
        await api(original ? `/api/admin/settings/smtp/${original.id}` : '/api/admin/settings/smtp', { method: original ? 'PUT' : 'POST', body: account });
        onSaved();
      }}
    >
      <Field label="Name" hint="Only you see this."><input value={account.name} onChange={set('name')} required maxLength={80} placeholder="Company mail" /></Field>
      <Field label="SMTP server"><input value={account.host} onChange={set('host')} required placeholder="smtp.example.com" /></Field>
      <div className={styles.columns}>
        <Field label="Security">
          <select
            value={account.security}
            onChange={(e) => setAccount({ ...account, security: e.target.value, port: { tls: 465, starttls: 587, none: 25 }[e.target.value] })}
          >
            <option value="starttls">STARTTLS (usual)</option>
            <option value="tls">SSL / TLS</option>
            <option value="none">None, not safe</option>
          </select>
        </Field>
        <Field label="Port"><input type="number" min={1} max={65535} value={account.port} onChange={set('port')} required /></Field>
        <Field label="Username"><input value={account.username} onChange={set('username')} autoComplete="off" /></Field>
        <Field label="Password" hint={original?.hasPassword && 'Leave empty to keep the saved one.'}>
          <input type="password" value={account.password} onChange={set('password')} autoComplete="new-password" />
        </Field>
        <Field label="Sender name (optional)"><input value={account.fromName} onChange={set('fromName')} maxLength={100} /></Field>
        <Field label="Sender address"><input type="email" value={account.fromEmail} onChange={set('fromEmail')} required /></Field>
      </div>
      <p className={styles.hint}>Gmail and some others need an app password here, not your normal one.</p>
    </FormModal>
  );
}

function TestForm({ account, onClose }) {
  const [to, setTo] = useState('');
  return (
    <FormModal
      title={`Test ${account.name}`}
      saveLabel="Send test"
      onClose={onClose}
      onSave={async () => {
        await api(`/api/admin/settings/smtp/${account.id}/test`, { method: 'POST', body: { to } });
        window.alert(`The test email was handed to ${account.host}. Check the inbox of ${to}, and its spam folder.`);
      }}
    >
      <Field label="Send a test email to"><input type="email" value={to} onChange={(e) => setTo(e.target.value)} required /></Field>
    </FormModal>
  );
}

function Accounts({ accounts, activeId, reload }) {
  const [editing, setEditing] = useState(null); // null, 'new' or an account
  const [testing, setTesting] = useState(null);

  async function handleDelete(account) {
    if (!window.confirm(`Delete "${account.name}"?`)) return;
    try {
      await api(`/api/admin/settings/smtp/${account.id}`, { method: 'DELETE' });
      reload();
    } catch (err) {
      window.alert(err.message);
    }
  }

  return (
    <section className="panel">
      <header className={styles.contentHeader}>
        <div><h2>Email accounts</h2><p className={styles.hint} style={{ margin: 0 }}>SMTP accounts that can send email for this website.</p></div>
        <button className="btn-secondary" onClick={() => setEditing('new')}><Plus size={17} /> Add account</button>
      </header>
      {accounts.length === 0 ? <p className="notice">No email accounts yet.</p> : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <tbody>
              {accounts.map((account) => (
                <tr key={account.id}>
                  <td>
                    {account.name} {account.id === activeId && <Badge tone="success">Sends alerts</Badge>} {account.needsPassword && <Badge>Enter the password again</Badge>}
                    <small>{account.fromEmail} through {account.host}:{account.port}</small>
                  </td>
                  <td>
                    <div className={styles.rowActions}>
                      <button className={styles.iconButton} onClick={() => setTesting(account)} aria-label={`Test ${account.name}`} title="Send a test email"><Send size={18} /></button>
                      <button className={styles.iconButton} onClick={() => setEditing(account)} aria-label={`Edit ${account.name}`}><Pencil size={18} /></button>
                      <button className={`${styles.iconButton} ${styles.dangerButton}`} onClick={() => handleDelete(account)} aria-label={`Delete ${account.name}`}><Trash2 size={18} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {editing && <AccountForm original={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={reload} />}
      {testing && <TestForm account={testing} onClose={() => setTesting(null)} />}
    </section>
  );
}

function Alerts({ settings, accounts, reload }) {
  const [form, setForm] = useState({ ...settings, recipients: settings.recipients.join('\n') });
  const kind = (key, label) => (
    <Checkbox label={label} checked={form.kinds[key]} onChange={(isOn) => setForm({ ...form, kinds: { ...form.kinds, [key]: isOn } })} />
  );
  return (
    <Section
      title="Email alerts"
      description="Get an email when somebody writes. Messages are always kept in the admin panel too."
      onSave={async () => {
        await api('/api/admin/settings/notifications', { method: 'PUT', body: { ...form, recipients: toList(form.recipients) } });
        reload();
      }}
    >
      <Field label="Send alerts with" hint={accounts.length === 0 && 'Add an email account first.'}>
        <select value={form.smtpId} onChange={(e) => setForm({ ...form, smtpId: e.target.value })}>
          <option value="">Do not send alerts</option>
          {accounts.map((account) => <option key={account.id} value={account.id}>{account.name} ({account.fromEmail})</option>)}
        </select>
      </Field>
      <Field label="Send them to" hint="One address per line, up to 10.">
        <textarea rows={3} value={form.recipients} onChange={(e) => setForm({ ...form, recipients: e.target.value })} placeholder="you@example.com" />
      </Field>
      {kind('request', 'Tool requests')}
      {kind('contact', 'Contact messages')}
      {kind('newsletter', 'New subscribers')}
    </Section>
  );
}

function Google({ settings, reload }) {
  const [form, setForm] = useState({ ...settings, captchaSecret: '' });
  const set = (key) => (event) => setForm({ ...form, [key]: event.target.value });
  return (
    <Section
      title="Google and spam protection"
      description="These start working on the public pages as soon as you save. They never load in this admin panel."
      onSave={async () => {
        await api('/api/admin/settings/google', { method: 'PUT', body: form });
        setForm({ ...form, captchaSecret: '' });
        reload();
      }}
    >
      <Field label="Tag Manager ID (optional)" hint="From tagmanager.google.com. Add Google Analytics inside Tag Manager.">
        <input value={form.gtmId} onChange={set('gtmId')} placeholder="GTM-ABC1234" maxLength={20} />
      </Field>
      <Field label="Search Console code (optional)" hint="Choose the “HTML tag” method in Search Console and paste the tag here.">
        <input value={form.searchConsole} onChange={set('searchConsole')} />
      </Field>
      <Field label="reCAPTCHA" hint="Get the keys at google.com/recaptcha/admin. The kind there must match the kind here.">
        <select value={form.captcha} onChange={set('captcha')}>
          <option value="off">Off</option>
          <option value="v3">Version 3: invisible</option>
          <option value="v2">Version 2: “I’m not a robot” box</option>
        </select>
      </Field>
      {form.captcha !== 'off' && (
        <div className={styles.columns}>
          <Field label="Site key"><input value={form.captchaSiteKey} onChange={set('captchaSiteKey')} required autoComplete="off" /></Field>
          <Field label="Secret key" hint={settings.hasCaptchaSecret && 'Leave empty to keep the saved one.'}>
            <input type="password" value={form.captchaSecret} onChange={set('captchaSecret')} required={!settings.hasCaptchaSecret} autoComplete="new-password" />
          </Field>
        </div>
      )}
      <Field label="WebMCP trial token (optional)" hint="Lets AI assistants in Chrome search your products and posts. Chrome still tests this, so register your domain for “WebMCP” at developer.chrome.com/origintrials.">
        <input value={form.webmcpToken} onChange={set('webmcpToken')} autoComplete="off" />
      </Field>
    </Section>
  );
}

function Company({ settings, reload }) {
  const [form, setForm] = useState({ ...settings, profiles: settings.profiles.join('\n') });
  return (
    <Section
      title="Company details for search engines"
      description="Helps Google connect your website with your company."
      onSave={async () => {
        await api('/api/admin/settings/organization', { method: 'PUT', body: { ...form, profiles: toList(form.profiles) } });
        reload();
      }}
    >
      <Field label="Company name (optional)" hint="Empty uses the website’s name.">
        <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={200} />
      </Field>
      <ImageField label="Logo" hint="Square, at least 112 × 112 pixels. Empty uses the website’s icon." value={form.logo} onChange={(logo) => setForm({ ...form, logo })} />
      <ImageField
        label="Image for shared links"
        hint="Used for pages that have no image of their own. Empty uses a picture with the ViteNest logo. Best at 1200 × 630 pixels."
        value={form.shareImage}
        onChange={(shareImage) => setForm({ ...form, shareImage })}
      />
      <Field label="Your other profiles (optional)" hint="One link per line, such as your LinkedIn, YouTube or Play Store page.">
        <textarea rows={3} value={form.profiles} onChange={(e) => setForm({ ...form, profiles: e.target.value })} placeholder="https://" />
      </Field>
    </Section>
  );
}

export default function AdminSettings() {
  const user = useOutletContext();
  const request = useApi('/api/admin/settings');
  const { data, reload } = request;
  if (user.role !== 'admin') return <p className="notice">Only admins can change the settings.</p>;
  return (
    <>
      <PageHeader title="Settings" description="Email, Google and spam protection." />
      <Loaded request={request}>
        {data && (
          <div className={styles.settings}>
            <Accounts accounts={data.smtp} activeId={data.notifications.smtpId} reload={reload} />
            <Alerts settings={data.notifications} accounts={data.smtp} reload={reload} />
            <Google settings={data.google} reload={reload} />
            <Company settings={data.organization} reload={reload} />
          </div>
        )}
      </Loaded>
    </>
  );
}
