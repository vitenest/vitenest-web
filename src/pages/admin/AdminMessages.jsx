import { Mail, MailOpen, Trash2 } from 'lucide-react';
import { api, useApi } from '../../lib/api';
import { Badge, Loaded, PageHeader } from './ui';
import styles from './Admin.module.css';

const KINDS = { contact: 'Contact', request: 'Tool request', newsletter: 'Newsletter sign-up' };

export default function AdminMessages() {
  const request = useApi('/api/admin/messages');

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
      <PageHeader title="Messages" description="Everything sent through the contact, request and newsletter forms." />
      <Loaded request={request}>
        <div className="panel">
          {request.data?.length === 0 && (
            <div className="notice"><h2>No messages yet</h2><p>New messages from your website appear here.</p></div>
          )}
          {request.data?.map((message) => (
            <article key={message.id} className={styles.message}>
              <div className={styles.messageHeader}>
                <Badge tone={message.isRead ? 'neutral' : 'accent'}>{KINDS[message.kind]}</Badge>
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
            </article>
          ))}
        </div>
      </Loaded>
    </>
  );
}
