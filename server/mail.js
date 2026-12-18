import nodemailer from 'nodemailer';
import { getSettings } from './settings.js';

const TITLES = { contact: 'New contact message', request: 'New tool request', newsletter: 'New newsletter sign-up' };

/** Sends one email through a saved SMTP account. Throws an Error that can be shown to an admin. */
export async function sendMail(account, vault, message) {
  const password = vault.unlock(account.password);
  if (password === null) throw new Error('The saved password cannot be read because JWT_SECRET has changed. Enter it again.');
  const transport = nodemailer.createTransport({
    host: account.host,
    port: account.port,
    secure: account.security === 'tls',
    requireTLS: account.security === 'starttls',
    ignoreTLS: account.security === 'none',
    auth: account.username ? { user: account.username, pass: password } : undefined,
    connectionTimeout: 15_000,
    greetingTimeout: 15_000,
    socketTimeout: 20_000,
    // Texts come from visitors, so nothing in them may load a file or an address.
    disableFileAccess: true,
    disableUrlAccess: true,
  });
  try {
    await transport.sendMail({ from: { name: account.from_name, address: account.from_email }, ...message });
  } finally {
    transport.close();
  }
}

/** Emails the admins about a new message and notes on the message how that went. Never throws. */
export async function notify(db, vault, config, message) {
  try {
    const { notifications } = await getSettings(db);
    if (!notifications.smtpId || !notifications.recipients.length || !notifications.kinds[message.kind]) return;
    const { rows } = await db.query('SELECT * FROM smtp_accounts WHERE id = $1', [notifications.smtpId]);
    if (!rows[0]) return;

    let status = 'sent';
    try {
      await sendMail(rows[0], vault, {
        to: notifications.recipients,
        replyTo: message.email || undefined,
        subject: `${TITLES[message.kind]}: ${message.subject || message.name || message.email}`,
        text: [
          message.name && `Name: ${message.name}`,
          message.email && `Email: ${message.email}`,
          message.subject && `Tool: ${message.subject}`,
          message.body && `\n${message.body}`,
          `\nSee it in the admin panel: ${config.siteUrl}/admin/messages/${message.kind}`,
        ].filter(Boolean).join('\n'),
      });
    } catch (err) {
      status = `failed: ${err.message}`.slice(0, 300);
      console.error('Notification email failed:', err.message);
    }
    await db.query('UPDATE messages SET email_status = $2 WHERE id = $1', [message.id, status]);
  } catch (err) {
    console.error('Notification failed:', err.message);
  }
}
