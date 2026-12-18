import crypto from 'node:crypto';
import { Router } from 'express';
import { sendMail } from '../mail.js';
import { getSettings, saveSetting } from '../settings.js';
import { HttpError, bad, email, httpUrl, imageUrl, integer, oneOf, text } from '../validate.js';
import { insert, readList, update } from './catalog.js';

// Passwords never leave the server. The panel only learns whether one is saved.
const toAccount = (vault) => ({ password, from_name, from_email, ...row }) => ({
  id: row.id,
  name: row.name,
  host: row.host,
  port: row.port,
  security: row.security,
  username: row.username,
  fromName: from_name,
  fromEmail: from_email,
  hasPassword: Boolean(password),
  needsPassword: Boolean(password) && vault.unlock(password) === null,
});

const readAccount = (body) => {
  const host = text(body.host, 'Server', { required: true });
  if (!/^[a-z0-9.-]+$/i.test(host)) throw bad('Enter the server as a name such as smtp.example.com');
  return {
    name: text(body.name, 'Name', { required: true, max: 80 }),
    host,
    port: integer(body.port, 'Port', { min: 1, max: 65535, fallback: 587 }),
    security: oneOf(body.security, ['tls', 'starttls', 'none'], 'Security'),
    username: text(body.username, 'Username'),
    from_name: text(body.fromName, 'Sender name', { max: 100 }),
    from_email: email(body.fromEmail, { required: true }),
  };
};

const pattern = (value, label, regex, example, max) => {
  const raw = text(value, label, { max });
  if (raw && !regex.test(raw)) throw bad(`${label} should look like ${example}`);
  return raw;
};

export function adminSettings(db, vault) {
  const router = Router();
  const present = toAccount(vault);

  router.get('/', async (req, res) => {
    const { google: { captchaSecret, ...google }, ...settings } = await getSettings(db);
    const { rows } = await db.query('SELECT * FROM smtp_accounts ORDER BY created_at');
    res.json({
      ...settings,
      google: { ...google, hasCaptchaSecret: Boolean(captchaSecret) && vault.unlock(captchaSecret) !== null },
      smtp: rows.map(present),
    });
  });

  router.put('/google', async (req, res) => {
    const { google: current } = await getSettings(db);
    const secret = text(req.body.captchaSecret, 'reCAPTCHA secret key');
    // Google gives a whole tag, so take the code out of it when somebody pastes that.
    const code = /content="([^"]+)"/.exec(req.body.searchConsole ?? '')?.[1] ?? req.body.searchConsole;
    const value = {
      gtmId: pattern(String(req.body.gtmId ?? '').toUpperCase(), 'Tag Manager ID', /^GTM-[A-Z0-9]{4,12}$/, 'GTM-ABC1234'),
      searchConsole: pattern(code, 'Search Console code', /^[\w-]{20,100}$/, 'the code in the HTML tag Google gives you'),
      webmcpToken: pattern(req.body.webmcpToken, 'WebMCP trial token', /^[A-Za-z0-9+/=]{50,}$/, 'the token from Chrome Origin Trials', 2000),
      captcha: oneOf(req.body.captcha, ['off', 'v3', 'v2'], 'reCAPTCHA'),
      captchaSiteKey: pattern(req.body.captchaSiteKey, 'reCAPTCHA site key', /^[\w-]{20,100}$/, 'the site key from Google'),
      captchaSecret: secret ? vault.lock(secret) : current.captchaSecret,
    };
    if (value.captcha !== 'off' && !(value.captchaSiteKey && vault.unlock(value.captchaSecret))) {
      throw bad('Enter both reCAPTCHA keys before switching it on');
    }
    await saveSetting(db, 'google', value);
    res.json({ success: true });
  });

  router.put('/organization', async (req, res) => {
    await saveSetting(db, 'organization', {
      name: text(req.body.name, 'Company name'),
      logo: imageUrl(req.body.logo, 'Logo'),
      shareImage: imageUrl(req.body.shareImage, 'Share image'),
      profiles: readList(req.body.profiles, 'the profiles', 20).map((url) => httpUrl(url, 'Profile link')).filter(Boolean),
    });
    res.json({ success: true });
  });

  router.put('/notifications', async (req, res) => {
    const smtpId = text(req.body.smtpId, 'Email account');
    if (smtpId) {
      const { rows } = await db.query('SELECT 1 FROM smtp_accounts WHERE id = $1', [smtpId]);
      if (!rows.length) throw bad('Choose an email account that exists');
    }
    const recipients = readList(req.body.recipients, 'the recipients', 10).map((address) => email(address)).filter(Boolean);
    if (smtpId && !recipients.length) throw bad('Add at least one address that should receive the alerts');
    await saveSetting(db, 'notifications', {
      smtpId,
      recipients,
      kinds: Object.fromEntries(['contact', 'request', 'newsletter'].map((kind) => [kind, Boolean(req.body.kinds?.[kind])])),
    });
    res.json({ success: true });
  });

  // ── Email accounts ─────────────────────────────────────────────────────────
  router.post('/smtp', async (req, res) => {
    const { rows } = await insert(db, 'smtp_accounts', {
      id: crypto.randomUUID(),
      ...readAccount(req.body),
      password: vault.lock(text(req.body.password, 'Password', { max: 500 })),
    });
    res.status(201).json(present(rows[0]));
  });

  // An empty password keeps the saved one, but only for the same server and user.
  // Otherwise the saved password could be sent to a different server.
  router.put('/smtp/:id', async (req, res) => {
    const existing = await db.query('SELECT * FROM smtp_accounts WHERE id = $1', [req.params.id]);
    const current = existing.rows[0];
    if (!current) throw new HttpError(404, 'Email account not found');
    const account = readAccount(req.body);
    const password = text(req.body.password, 'Password', { max: 500 });
    if (password) account.password = vault.lock(password);
    else if (current.password && (account.host !== current.host || account.username !== current.username)) {
      throw bad('Enter the password again when you change the server or username');
    }
    const { rows } = await update(db, 'smtp_accounts', 'id', req.params.id, account);
    res.json(present(rows[0]));
  });

  router.delete('/smtp/:id', async (req, res) => {
    const { notifications } = await getSettings(db);
    if (notifications.smtpId === req.params.id) throw new HttpError(409, 'This account sends your alerts. Choose another one for them first.');
    await db.query('DELETE FROM smtp_accounts WHERE id = $1', [req.params.id]);
    res.json({ success: true });
  });

  router.post('/smtp/:id/test', async (req, res) => {
    const to = email(req.body.to, { required: true });
    const { rows } = await db.query('SELECT * FROM smtp_accounts WHERE id = $1', [req.params.id]);
    if (!rows[0]) throw new HttpError(404, 'Email account not found');
    try {
      await sendMail(rows[0], vault, {
        to,
        subject: 'Test email from your website',
        text: 'This email account works. Alerts about new messages can be sent through it.',
      });
    } catch (err) {
      throw new HttpError(502, `The email could not be sent: ${err.message}`);
    }
    res.json({ success: true });
  });

  return router;
}
