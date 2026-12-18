import crypto from 'node:crypto';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { DISPLAYS, SCHEMA_TYPES, TONES } from '../../shared/types.js';
import { freeSlug } from '../db.js';
import { addStarterTools } from '../starter.js';
import { HttpError, bad, httpUrl, imageUrl, integer, oneOf, slugify, text } from '../validate.js';

const toSeo = (row) => ({
  metaTitle: row.meta_title,
  metaDescription: row.meta_description,
  shareImage: row.share_image,
  isNoindex: row.is_noindex,
});

/** The search fields that products, categories and posts share. */
export const readSeo = (body) => ({
  meta_title: text(body.metaTitle, 'Search title'),
  meta_description: text(body.metaDescription, 'Search description', { max: 500 }),
  share_image: imageUrl(body.shareImage, 'Share image'),
  is_noindex: Boolean(body.isNoindex),
});

const toType = (row) => ({
  key: row.key,
  slug: row.slug,
  name: row.name,
  plural: row.plural,
  icon: row.icon,
  tone: row.tone,
  display: row.display,
  schemaType: row.schema_type,
  platform: row.platform,
  button: row.button,
  note: row.note,
  intro: row.intro,
  position: row.position,
  ...toSeo(row),
});

const toCategory = (row) => ({
  id: row.id,
  name: row.name,
  slug: row.slug,
  section: row.section,
  description: row.description,
  isFeatured: row.is_featured,
  updatedAt: row.updated_at,
  ...toSeo(row),
});

const toApp = (row) => ({
  id: row.id,
  name: row.name,
  description: row.description ?? '',
  section: row.section,
  categoryId: row.category_id,
  isFeatured: row.is_featured,
  link: row.link,
  file: row.file,
  icon: row.icon,
  appSlug: row.app_slug,
  images: row.images || [],
  createdAt: row.created_at,
  releasedAt: row.released_at,
  trendRank: row.trend_rank ?? null,
  updatedAt: row.updated_at,
  isNoindex: row.is_noindex,
});

const toFullApp = (row) => ({
  ...toApp(row),
  links: row.links,
  content: row.content,
  features: row.features,
  faqs: row.faqs,
  version: row.version,
  requirements: row.requirements,
  hasLegal: row.has_legal,
  termsOfService: row.terms_of_service,
  privacyPolicy: row.privacy_policy,
  ...toSeo(row),
});

// Long texts are left out of the list. getApp has them.
const LIST_COLUMNS = `id, name, description, section, category_id, is_featured, link, file, icon, app_slug, images,
  created_at, released_at, updated_at, is_noindex`;

// Places by visits in the last 7 days. The numbers themselves stay private.
const TREND = `SELECT app_id, (RANK() OVER (ORDER BY SUM(visits) DESC))::int AS trend_rank
  FROM app_stats WHERE day > CURRENT_DATE - 7 GROUP BY app_id`;

export async function listTypes(db) {
  const { rows } = await db.query('SELECT * FROM product_types ORDER BY position, name');
  return rows.map(toType);
}

export async function listCategories(db) {
  const { rows } = await db.query('SELECT * FROM categories ORDER BY name');
  return rows.map(toCategory);
}

export async function listApps(db) {
  const { rows } = await db.query(
    `SELECT ${LIST_COLUMNS}, trend_rank FROM apps LEFT JOIN (${TREND}) AS trend ON app_id = id ORDER BY created_at DESC, name`,
  );
  return rows.map(toApp);
}

export async function getApp(db, slug) {
  const { rows } = await db.query('SELECT * FROM apps WHERE app_slug = $1', [slug]);
  return rows[0] ? toFullApp(rows[0]) : null;
}

export function publicCatalog(db) {
  const router = Router();
  router.get('/types', async (req, res) => res.json(await listTypes(db)));
  router.get('/categories', async (req, res) => res.json(await listCategories(db)));
  router.get('/apps', async (req, res) => res.json(await listApps(db)));
  router.get('/apps/:slug', async (req, res) => {
    const app = await getApp(db, req.params.slug);
    if (!app) throw new HttpError(404, 'App not found');
    res.json(app);
  });
  router.post('/apps/:slug/visit', rateLimit({ windowMs: 60_000, limit: 60, message: { error: 'Too many requests' } }), async (req, res) => {
    await db.query(
      `INSERT INTO app_stats (app_id, visits) SELECT id, 1 FROM apps WHERE app_slug = $1
       ON CONFLICT (app_id, day) DO UPDATE SET visits = app_stats.visits + 1`,
      [req.params.slug],
    );
    res.status(204).end();
  });
  return router;
}

function legalDocument(doc, label, fallbackSlug) {
  if (!doc || typeof doc !== 'object') return null;
  return JSON.stringify({
    title: text(doc.title, `${label} title`) || label,
    slug: slugify(doc.slug || '') || fallbackSlug,
    headline: text(doc.headline, `${label} summary`, { max: 500 }),
    content: text(doc.content, label, { max: 100_000 }),
  });
}

export function readList(value, label, max = 40) {
  const list = value ?? [];
  if (!Array.isArray(list) || list.length > max) throw bad(`Add at most ${max} items to ${label}`);
  return list;
}

export const readFaqs = (value) => JSON.stringify(readList(value, 'questions').map((item) => ({
  question: text(item?.question, 'Question', { max: 300, required: true }),
  answer: text(item?.answer, 'Answer', { max: 5000, required: true }),
})));

const readFile = (file) => (file ? JSON.stringify({
  url: httpUrl(file.url, 'File', { required: true }),
  name: text(file.name, 'File name', { required: true }),
  size: integer(file.size, 'File size', { min: 0, max: 5e9, fallback: 0 }),
}) : null);

const isFinished = (row) => Boolean(row.link || row.file);

async function readApp(db, body) {
  const name = text(body.name, 'Name', { required: true });
  const section = text(body.section, 'Type', { required: true });
  const { rows } = await db.query('SELECT 1 FROM product_types WHERE key = $1', [section]);
  if (!rows.length) throw bad('Choose a product type that exists');
  const hasLegal = Boolean(body.hasLegal);
  return {
    name,
    description: text(body.description, 'Short description', { max: 10_000 }),
    section,
    category_id: text(body.categoryId, 'Category') || null,
    is_featured: Boolean(body.isFeatured),
    // A listing without a link or a file is shown as coming soon.
    link: httpUrl(body.link, 'Link'),
    file: readFile(body.file),
    links: JSON.stringify(readList(body.links, 'the extra links', 10).map((item) => ({
      label: text(item?.label, 'Link text', { max: 60, required: true }),
      url: httpUrl(item?.url, 'Extra link', { required: true }),
    }))),
    icon: text(body.icon, 'Icon', { max: 2000 }) || 'FileText',
    app_slug: slugify(body.appSlug || name) || `app-${crypto.randomUUID().slice(0, 8)}`,
    content: text(body.content, 'Full description', { max: 60_000 }),
    features: JSON.stringify(readList(body.features, 'the features').map((item) => text(item, 'Feature', { max: 300 })).filter(Boolean)),
    faqs: readFaqs(body.faqs),
    version: text(body.version, 'Version', { max: 60 }),
    requirements: text(body.requirements, 'Requirements', { max: 200 }),
    has_legal: hasLegal,
    terms_of_service: hasLegal ? legalDocument(body.termsOfService, 'Terms of Service', 'terms') : null,
    privacy_policy: hasLegal ? legalDocument(body.privacyPolicy, 'Privacy Policy', 'privacy') : null,
    images: JSON.stringify(readList(body.images, 'the images and videos', 20).map((url) => imageUrl(url, 'Image or video', { required: true }))),
    ...readSeo(body),
  };
}

const insert = (db, table, row) => {
  const columns = Object.keys(row);
  return db.query(
    `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING *`,
    Object.values(row),
  );
};

const update = (db, table, idColumn, id, row) => db.query(
  `UPDATE ${table} SET ${Object.keys(row).map((c, i) => `${c} = $${i + 2}`).join(', ')} WHERE ${idColumn} = $1 RETURNING *`,
  [id, ...Object.values(row)],
);

export { insert, update };

const readType = (body) => {
  const name = text(body.name, 'Name of one', { required: true, max: 60 });
  const seo = readSeo(body);
  delete seo.is_noindex;
  return {
    name,
    plural: text(body.plural, 'Name of several', { required: true, max: 60 }),
    icon: text(body.icon, 'Icon', { max: 60 }) || 'Box',
    tone: oneOf(body.tone, TONES, 'Color'),
    display: oneOf(body.display, DISPLAYS.map(([key]) => key), 'Home page look'),
    schema_type: oneOf(body.schemaType, SCHEMA_TYPES.map(([key]) => key), 'Kind of software'),
    platform: text(body.platform, 'Runs on', { max: 100 }),
    button: text(body.button, 'Button text', { required: true, max: 60 }),
    note: text(body.note, 'Short note', { max: 200 }),
    intro: text(body.intro, 'Introduction', { max: 2000 }),
    ...seo,
  };
};

const readCategory = (body) => ({
  name: text(body.name, 'Name', { required: true, max: 80 }),
  description: text(body.description, 'Description', { max: 5000 }),
  is_featured: Boolean(body.isFeatured),
  updated_at: new Date(),
  ...readSeo(body),
});

export function adminCatalog(db) {
  const router = Router();

  router.post('/starter', async (req, res) => {
    await addStarterTools(db);
    res.status(201).json({ success: true });
  });

  // ── Product types ──────────────────────────────────────────────────────────
  router.post('/types', async (req, res) => {
    const type = readType(req.body);
    const slug = await freeSlug(db, 'product_types', slugify(req.body.slug || type.plural) || 'products', '');
    const { rows } = await db.query('SELECT COALESCE(MAX(position), 0) + 1 AS next FROM product_types');
    const saved = await insert(db, 'product_types', { key: `${slug}-${crypto.randomUUID().slice(0, 6)}`, slug, position: rows[0].next, ...type });
    res.status(201).json(toType(saved.rows[0]));
  });

  router.put('/types/:key', async (req, res) => {
    const type = readType(req.body);
    const slug = await freeSlug(db, 'product_types', slugify(req.body.slug || type.plural) || 'products', req.params.key);
    const { rows } = await update(db, 'product_types', 'key', req.params.key, { slug, ...type });
    if (!rows[0]) throw new HttpError(404, 'Product type not found');
    res.json(toType(rows[0]));
  });

  router.put('/types-order', async (req, res) => {
    const keys = readList(req.body.keys, 'the order', 100);
    await db.tx(async (tx) => {
      for (const [position, key] of keys.entries()) await tx.query('UPDATE product_types SET position = $2 WHERE key = $1', [String(key), position]);
    });
    res.json(await listTypes(db));
  });

  router.delete('/types/:key', async (req, res) => {
    const { rows } = await db.query(
      'SELECT (SELECT COUNT(*) FROM apps WHERE section = $1)::int AS apps, (SELECT COUNT(*) FROM categories WHERE section = $1)::int AS categories',
      [req.params.key],
    );
    if (rows[0].apps || rows[0].categories) throw new HttpError(409, 'Delete or move its products and categories first');
    await db.query('DELETE FROM product_types WHERE key = $1', [req.params.key]);
    res.json({ success: true });
  });

  // ── Categories ─────────────────────────────────────────────────────────────
  router.post('/categories', async (req, res) => {
    const category = readCategory(req.body);
    const section = oneOf(req.body.section, (await listTypes(db)).map((type) => type.key), 'Type');
    const id = crypto.randomUUID();
    const slug = await freeSlug(db, 'categories', slugify(req.body.slug || category.name) || 'category', id);
    const { rows } = await insert(db, 'categories', { id, section, slug, ...category });
    res.status(201).json(toCategory(rows[0]));
  });

  // The type stays, because the listings in a category all belong to it.
  router.put('/categories/:id', async (req, res) => {
    const category = readCategory(req.body);
    const slug = await freeSlug(db, 'categories', slugify(req.body.slug || category.name) || 'category', req.params.id);
    const { rows } = await update(db, 'categories', 'id', req.params.id, { slug, ...category });
    if (!rows[0]) throw new HttpError(404, 'Category not found');
    res.json(toCategory(rows[0]));
  });

  router.delete('/categories/:id', async (req, res) => {
    await db.query('DELETE FROM categories WHERE id = $1', [req.params.id]);
    res.json({ success: true });
  });

  // ── Products ───────────────────────────────────────────────────────────────
  router.get('/apps/:id', async (req, res) => {
    const { rows } = await db.query('SELECT * FROM apps WHERE id = $1', [req.params.id]);
    if (!rows[0]) throw new HttpError(404, 'App not found');
    res.json(toFullApp(rows[0]));
  });

  router.post('/apps', async (req, res) => {
    const app = await readApp(db, req.body);
    const id = crypto.randomUUID();
    app.app_slug = await freeSlug(db, 'apps', app.app_slug, id);
    const { rows } = await insert(db, 'apps', { id, ...app, released_at: isFinished(app) ? new Date() : null });
    res.status(201).json(toFullApp(rows[0]));
  });

  // Fields missing from the request keep their current value.
  router.put('/apps/:id', async (req, res) => {
    const existing = await db.query('SELECT * FROM apps WHERE id = $1', [req.params.id]);
    if (!existing.rows[0]) throw new HttpError(404, 'App not found');
    const app = await readApp(db, { ...toFullApp(existing.rows[0]), ...req.body });
    app.app_slug = await freeSlug(db, 'apps', app.app_slug, req.params.id);
    const released_at = existing.rows[0].released_at ?? (isFinished(app) ? new Date() : null);
    const { rows } = await update(db, 'apps', 'id', req.params.id, { ...app, released_at, updated_at: new Date() });
    res.json(toFullApp(rows[0]));
  });

  router.delete('/apps/:id', async (req, res) => {
    await db.query('DELETE FROM apps WHERE id = $1', [req.params.id]);
    res.json({ success: true });
  });

  return router;
}

export { toSeo };
