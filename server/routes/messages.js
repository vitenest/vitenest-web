import crypto from 'node:crypto';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { email, oneOf, text } from '../validate.js';

export function publicMessages(db) {
  const router = Router();
  const limiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: 10,
    message: { error: 'Too many messages. Please try again in an hour.' },
  });

  router.post('/messages', limiter, async (req, res) => {
    const kind = oneOf(req.body.kind, ['contact', 'request', 'newsletter'], 'Kind');
    const values = [
      crypto.randomUUID(),
      kind,
      text(req.body.name, 'Name', { max: 120, required: kind === 'contact' }),
      email(req.body.email, { required: kind !== 'request' }),
      text(req.body.subject, 'Tool name', { max: 200, required: kind === 'request' }),
      text(req.body.body, 'Message', { max: 5000, required: kind !== 'newsletter' }),
    ];
    // Hidden field that people never see. Bots fill it in, so drop the message quietly.
    if (!req.body.company) {
      await db.query(
        'INSERT INTO messages (id, kind, name, email, subject, body) VALUES ($1, $2, $3, $4, $5, $6)',
        values,
      );
    }
    res.status(201).json({ success: true });
  });

  return router;
}

export function adminMessages(db) {
  const router = Router();

  router.get('/messages', async (req, res) => {
    const { rows } = await db.query('SELECT * FROM messages ORDER BY created_at DESC LIMIT 500');
    res.json(rows.map(({ is_read, created_at, ...row }) => ({ ...row, isRead: is_read, createdAt: created_at })));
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
