import crypto from 'node:crypto';
import { Router } from 'express';
import { hashPassword, publicUser } from '../auth.js';
import { HttpError, bad, oneOf, text } from '../validate.js';

export function adminUsers(db) {
  const router = Router();

  router.get('/', async (req, res) => {
    const { rows } = await db.query('SELECT * FROM admin_users ORDER BY created_at');
    res.json(rows.map(publicUser));
  });

  router.post('/', async (req, res) => {
    const name = text(req.body.name, 'Name', { max: 120, required: true });
    const username = text(req.body.username, 'Username', { max: 60, required: true });
    const role = oneOf(req.body.role, ['admin', 'editor'], 'Role');
    const { password } = req.body;
    if (typeof password !== 'string' || password.length < 10 || password.length > 200) {
      throw bad('Password must be at least 10 characters');
    }
    const { rows } = await db.query(
      `INSERT INTO admin_users (id, name, username, password_hash, role)
       VALUES ($1, $2, $3, $4, $5) ON CONFLICT (username) DO NOTHING RETURNING *`,
      [crypto.randomUUID(), name, username, await hashPassword(password), role],
    );
    if (!rows[0]) throw new HttpError(409, 'That username is taken');
    res.status(201).json(publicUser(rows[0]));
  });

  router.delete('/:id', async (req, res) => {
    if (req.params.id === req.user.id) throw new HttpError(403, 'You cannot delete your own account');
    const { rows } = await db.query('SELECT is_builtin FROM admin_users WHERE id = $1', [req.params.id]);
    if (!rows[0]) throw new HttpError(404, 'User not found');
    if (rows[0].is_builtin) throw new HttpError(403, 'The built-in admin is managed by the server settings');
    await db.query('DELETE FROM admin_users WHERE id = $1', [req.params.id]);
    res.json({ success: true });
  });

  return router;
}
