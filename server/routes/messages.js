import crypto from 'node:crypto';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { notify } from '../mail.js';
import { getSettings } from '../settings.js';
import { HttpError, bad, email, oneOf, text } from '../validate.js';

// reCAPTCHA v3 rates visitors from 0 (a bot) to 1 (a person).
const MIN_SCORE = 0.5;

async function checkCaptcha(db, vault, config, token) {
  const { google } = await getSettings(db);
  if (google.captcha === 'off') return;
  if (!token || typeof token !== 'string') throw bad('Please confirm that you are not a robot');
  let result;
  try {
    const res = await fetch(config.captchaUrl, {
      method: 'POST',
      body: new URLSearchParams({ secret: vault.unlock(google.captchaSecret) ?? '', response: token }),
      signal: AbortSignal.timeout(10_000),
    });
    result = await res.json();
  } catch (err) {
    console.error('reCAPTCHA could not be reached:', err.message);
    throw new HttpError(503, 'The spam check is not answering. Please try again in a minute.');
  }
  if (!result.success || (google.captcha === 'v3' && result.score < MIN_SCORE)) {
    if (!result.success) console.warn('reCAPTCHA refused a message:', result['error-codes']);
    throw bad('The spam check did not pass. Please try again.');
  }
}

export function publicMessages(db, vault, config) {
  const router = Router();
  const limiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: 10,
    message: { error: 'Too many messages. Please try again in an hour.' },
  });

  router.post('/messages', limiter, async (req, res) => {
    const kind = oneOf(req.body.kind, ['contact', 'request', 'newsletter'], 'Kind');
    const message = {
      id: crypto.randomUUID(),
      kind,
      name: text(req.body.name, 'Name', { max: 120, required: kind === 'contact' }),
      email: email(req.body.email, { required: kind !== 'request' }),
      subject: text(req.body.subject, 'Tool name', { max: 200, required: kind === 'request' }),
      body: text(req.body.body, 'Message', { max: 5000, required: kind !== 'newsletter' }),
    };
    // Hidden field that people never see. Bots fill it in, so drop the message quietly.
    if (req.body.company) return res.status(201).json({ success: true });
    await checkCaptcha(db, vault, config, req.body.captcha);
    await db.query(
      'INSERT INTO messages (id, kind, name, email, subject, body) VALUES ($1, $2, $3, $4, $5, $6)',
      Object.values(message),
    );
    res.status(201).json({ success: true });
    // The visitor does not wait for the email, and the message is safe if it fails.
    notify(db, vault, config, message);
  });

  return router;
}

export function adminMessages(db) {
  const router = Router();

  router.get('/messages', async (req, res) => {
    const kind = oneOf(req.query.kind ?? 'contact', ['contact', 'request', 'newsletter'], 'Kind');
    const { rows } = await db.query('SELECT * FROM messages WHERE kind = $1 ORDER BY created_at DESC LIMIT 1000', [kind]);
    res.json(rows.map(({ is_read, created_at, email_status, ...row }) => ({
      ...row, isRead: is_read, createdAt: created_at, emailStatus: email_status,
    })));
  });

  router.put('/messages/:id', async (req, res) => {
    await db.query('UPDATE messages SET is_read = $2 WHERE id = $1', [req.params.id, Boolean(req.body.isRead)]);
    res.json({ success: true });
  });

  router.delete('/messages/:id', async (req, res) => {
    await db.query('DELETE FROM messages WHERE id = $1', [req.params.id]);
    res.json({ success: true });
  });

  return router;
}
