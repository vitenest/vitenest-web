import { Router } from 'express';
import { GROUPS, isSafeLink } from '../../shared/content.js';
import { HttpError, bad, imageUrl, text } from '../validate.js';

const MAX_ITEMS = 60;

function readItems(value, label, max = MAX_ITEMS) {
  if (!Array.isArray(value)) throw bad(`${label} must be a list`);
  if (value.length > max) throw bad(`${label} can have at most ${max} items`);
  return value;
}

const READERS = {
  line: (field, value) => text(value, field.label, { max: field.max ?? 200, required: !field.optional }),
  long: (field, value) => text(value, field.label, { max: field.max ?? 5000 }),
  link(field, value) {
    const url = text(value, field.label, { max: 2000, required: !field.optional });
    if (url && !isSafeLink(url)) throw bad(`${field.label} must start with / or https://`);
    return url;
  },
  image: (field, value) => imageUrl(value, field.label),
  switch: (field, value) => Boolean(value),
  lines: (field, value) => readItems(value, field.label)
    .map((item) => text(item, field.label)).filter(Boolean),
  list(field, value) {
    const items = readItems(value, field.label, field.max);
    if (field.fixed && items.length !== field.value.length) throw bad(`${field.label} must have ${field.value.length} items`);
    return items.map((item) => readFields(field.fields, item));
  },
  order(field, value) {
    const items = readItems(value, field.label).map((item) => ({ id: item?.id, show: Boolean(item?.show) }));
    const ids = new Set(items.map((item) => item.id));
    if (ids.size !== items.length || !items.every((item) => field.options.some(([id]) => id === item.id))) {
      throw bad(`${field.label} has an unknown section`);
    }
    return items;
  },
};

function readFields(fields, body) {
  if (!body || typeof body !== 'object') throw bad('Content is missing');
  return Object.fromEntries(fields.map((field) => [field.key, READERS[field.type](field, body[field.key])]));
}

/** Everything an admin has changed, by group. Groups with the original text are left out. */
export async function savedContent(db) {
  const { rows } = await db.query('SELECT key, content FROM site_content');
  return Object.fromEntries(rows.map((row) => [row.key, row.content]));
}

export function publicContent(db) {
  const router = Router();
  router.get('/content', async (req, res) => res.json(await savedContent(db)));
  return router;
}

export function adminContent(db) {
  const router = Router();

  router.param('key', (req, res, next, key) => {
    next(Object.hasOwn(GROUPS, key) ? undefined : new HttpError(404, 'This content does not exist'));
  });

  router.put('/:key', async (req, res) => {
    const content = readFields(GROUPS[req.params.key].fields, req.body);
    await db.query(
      `INSERT INTO site_content (key, content) VALUES ($1, $2)
       ON CONFLICT (key) DO UPDATE SET content = EXCLUDED.content, updated_at = NOW()`,
      [req.params.key, JSON.stringify(content)],
    );
    res.json(content);
  });

  // Brings back the original text.
  router.delete('/:key', async (req, res) => {
    await db.query('DELETE FROM site_content WHERE key = $1', [req.params.key]);
    res.json({ success: true });
  });

  return router;
}
