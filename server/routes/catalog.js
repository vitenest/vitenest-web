import crypto from 'node:crypto';
import { Router } from 'express';
import { addStarterTools } from '../starter.js';
import { HttpError, bad, httpUrl, oneOf, slugify, text } from '../validate.js';

const SECTIONS = ['Website', 'Android App'];

const toCategory = (row) => ({ id: row.id, name: row.name, section: row.section });

const toApp = (row) => ({
  id: row.id,
  name: row.name,
  description: row.description ?? '',
  section: row.section,
  categoryId: row.category_id,
  isFeatured: row.is_featured,
  link: row.link,
  icon: row.icon,
  appSlug: row.app_slug,
  hasLegal: row.has_legal,
  termsOfService: row.terms_of_service,
  privacyPolicy: row.privacy_policy,
  images: row.images || [],
  createdAt: row.created_at,
});

export function publicCatalog(db) {
  const router = Router();

  router.get('/categories', async (req, res) => {
    const { rows } = await db.query('SELECT * FROM categories ORDER BY name');
    res.json(rows.map(toCategory));
  });

  router.get('/apps', async (req, res) => {
    // Legal documents can be long, so the list leaves them out. /apps/:slug has them.
    const { rows } = await db.query(
      `SELECT id, name, description, section, category_id, is_featured, link, icon, app_slug, has_legal, images, created_at
       FROM apps ORDER BY created_at DESC`,
    );
    res.json(rows.map(toApp));
  });

  router.get('/apps/:slug', async (req, res) => {
    const { rows } = await db.query('SELECT * FROM apps WHERE app_slug = $1', [req.params.slug]);
    if (!rows[0]) throw new HttpError(404, 'App not found');
    res.json(toApp(rows[0]));
  });

  return router;
}

function legalDocument(doc, label, fallbackSlug) {
  if (!doc || typeof doc !== 'object') return null;
  return JSON.stringify({
    title: text(doc.title, `${label} title`) || label,
    slug: slugify(doc.slug || '') || fallbackSlug,
    headline: text(doc.headline, `${label} headline`, { max: 500 }),
    content: text(doc.content, label, { max: 100_000 }),
  });
}

function readApp(body) {
  const images = body.images ?? [];
  if (!Array.isArray(images) || images.length > 20) throw bad('Add at most 20 screenshots');
  const name = text(body.name, 'Name', { required: true });
  const hasLegal = Boolean(body.hasLegal);
  return {
    name,
    description: text(body.description, 'Description', { max: 10_000 }),
    section: oneOf(body.section, SECTIONS, 'Section'),
    category_id: text(body.categoryId, 'Category') || null,
    is_featured: Boolean(body.isFeatured),
    // A listing without a link is shown as coming soon.
    link: httpUrl(body.link, 'Link'),
    icon: text(body.icon, 'Icon', { max: 2000 }) || 'FileText',
    app_slug: slugify(body.appSlug || name) || `app-${crypto.randomUUID().slice(0, 8)}`,
    has_legal: hasLegal,
    terms_of_service: hasLegal ? legalDocument(body.termsOfService, 'Terms of Service', 'terms') : null,
    privacy_policy: hasLegal ? legalDocument(body.privacyPolicy, 'Privacy Policy', 'privacy') : null,
    images: JSON.stringify(images.map((url) =>
      // Listings from before R2 have site-relative image paths.
      (typeof url === 'string' && url.startsWith('/') ? url : httpUrl(url, 'Screenshot', { required: true })))),
  };
}

async function freeSlug(db, slug, ownId) {
  for (let n = 1; ; n++) {
    const candidate = n === 1 ? slug : `${slug}-${n}`;
    const { rows } = await db.query('SELECT 1 FROM apps WHERE app_slug = $1 AND id <> $2', [candidate, ownId]);
    if (!rows.length) return candidate;
  }
}

export function adminCatalog(db) {
  const router = Router();

  router.post('/starter', async (req, res) => {
    await addStarterTools(db);
    res.status(201).json({ success: true });
  });

  router.post('/categories', async (req, res) => {
    const { rows } = await db.query(
      'INSERT INTO categories (id, name, section) VALUES ($1, $2, $3) RETURNING *',
      [
        crypto.randomUUID(),
        text(req.body.name, 'Name', { required: true, max: 80 }),
        oneOf(req.body.section, SECTIONS, 'Section'),
      ],
    );
    res.status(201).json(toCategory(rows[0]));
  });

  router.delete('/categories/:id', async (req, res) => {
    await db.query('DELETE FROM categories WHERE id = $1', [req.params.id]);
    res.json({ success: true });
  });

  router.get('/apps/:id', async (req, res) => {
    const { rows } = await db.query('SELECT * FROM apps WHERE id = $1', [req.params.id]);
    if (!rows[0]) throw new HttpError(404, 'App not found');
    res.json(toApp(rows[0]));
  });

  router.post('/apps', async (req, res) => {
    const app = readApp(req.body);
    const id = crypto.randomUUID();
    app.app_slug = await freeSlug(db, app.app_slug, id);
    const columns = ['id', ...Object.keys(app)];
    const { rows } = await db.query(
      `INSERT INTO apps (${columns.join(', ')}) VALUES (${columns.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING *`,
      [id, ...Object.values(app)],
    );
    res.status(201).json(toApp(rows[0]));
  });

  // Fields missing from the request keep their current value.
  router.put('/apps/:id', async (req, res) => {
    const existing = await db.query('SELECT * FROM apps WHERE id = $1', [req.params.id]);
    if (!existing.rows[0]) throw new HttpError(404, 'App not found');
    const app = readApp({ ...toApp(existing.rows[0]), ...req.body });
    app.app_slug = await freeSlug(db, app.app_slug, req.params.id);
    const { rows } = await db.query(
      `UPDATE apps SET ${Object.keys(app).map((c, i) => `${c} = $${i + 2}`).join(', ')} WHERE id = $1 RETURNING *`,
      [req.params.id, ...Object.values(app)],
    );
    res.json(toApp(rows[0]));
  });

  router.delete('/apps/:id', async (req, res) => {
    await db.query('DELETE FROM apps WHERE id = $1', [req.params.id]);
    res.json({ success: true });
  });

  return router;
}
