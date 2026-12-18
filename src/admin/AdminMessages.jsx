import { useParams } from 'react-router-dom';
import { Mail, MailOpen, Trash2 } from 'lucide-react';
import { api, useApi } from '../common/api';
import { Badge, Loaded, PageHeader } from './ui';
import styles from './Admin.module.css';

const KINDS = {
  request: { title: 'Tool requests', description: 'Ideas sent through the request form.' },
  contact: { title: 'Contact messages', description: 'Messages sent through the contact form.' },
  newsletter: { title: 'Subscribers', description: 'Addresses left for news about new tools.' },
};

export default function AdminMessages() {
  const { kind } = useParams();
  const copy = KINDS[kind] ?? KINDS.contact;
  const request = useApi(`/api/admin/messages?kind=${KINDS[kind] ? kind : 'contact'}`);

  async function change(message, options) {
    try {
      await api(`/api/admin/messages/${message.id}`, options);
      request.reload();
    } catch (err) {
      window.alert(err.message);
    }
  }

  return (
    <>
      <PageHeader title={copy.title} description={copy.description} />
      <Loaded request={request}>
        <div className="panel">
          {request.data?.length === 0 && (
            <div className="notice"><h2>Nothing here yet</h2><p>New ones from your website appear here.</p></div>
          )}
          {request.data?.map((message) => (
            <article key={message.id} className={styles.message}>
              <div className={styles.messageHeader}>
                {!message.isRead && <Badge tone="accent">New</Badge>}
                <strong>{message.subject || message.name || message.email}</strong>
                {message.email && <a href={`mailto:${message.email}`}>{message.email}</a>}
                <time dateTime={message.createdAt}>{new Date(message.createdAt).toLocaleString()}</time>
                <button
                  className={styles.iconButton}
                  onClick={() => change(message, { method: 'PUT', body: { isRead: !message.isRead } })}
                  aria-label={message.isRead ? 'Mark as unread' : 'Mark as read'}
                  title={message.isRead ? 'Mark as unread' : 'Mark as read'}
                >
                  {message.isRead ? <MailOpen size={18} /> : <Mail size={18} />}
                </button>
                <button
                  className={`${styles.iconButton} ${styles.dangerButton}`}
                  onClick={() => window.confirm('Delete this message?') && change(message, { method: 'DELETE' })}
                  aria-label="Delete message"
                >
                  <Trash2 size={18} />
                </button>
              </div>
              {message.body && <p>{message.body}</p>}
              {message.emailStatus.startsWith('failed') && <p className={styles.mailFailed}>The alert email was not sent: {message.emailStatus.slice(8)}</p>}
            </article>
          ))}
        </div>
      </Loaded>
    </>
  );
}
