import crypto from 'node:crypto';
import { Router } from 'express';
import { freeSlug } from '../db.js';
import { HttpError, dateOrNull, imageUrl, slugify, text } from '../validate.js';
import { insert, readFaqs, readList, readSeo, toSeo, update } from './catalog.js';

const toPost = (row) => ({
  id: row.id,
  slug: row.slug,
  title: row.title,
  summary: row.summary,
  coverImage: row.cover_image,
  coverAlt: row.cover_alt,
  author: row.author,
  topic: row.topic,
  isPublished: row.is_published,
  publishedAt: row.published_at,
  updatedAt: row.updated_at,
  ...toSeo(row),
});

const toFullPost = (row) => ({ ...toPost(row), content: row.content, productIds: row.product_ids, faqs: row.faqs });

// A date in the future schedules a post.
const IS_LIVE = 'is_published AND published_at <= NOW()';

export async function listPosts(db) {
  const { rows } = await db.query(`SELECT * FROM posts WHERE ${IS_LIVE} ORDER BY published_at DESC`);
  return rows.map(toPost);
}

export async function getPost(db, slug) {
  const { rows } = await db.query(`SELECT * FROM posts WHERE slug = $1 AND ${IS_LIVE}`, [slug]);
  return rows[0] ? toFullPost(rows[0]) : null;
}

export function publicBlog(db) {
  const router = Router();
  router.get('/posts', async (req, res) => res.json(await listPosts(db)));
  router.get('/posts/:slug', async (req, res) => {
    const post = await getPost(db, req.params.slug);
    if (!post) throw new HttpError(404, 'Post not found');
    res.json(post);
  });
  return router;
}

function readPost(body) {
  const isPublished = Boolean(body.isPublished);
  return {
    title: text(body.title, 'Title', { required: true }),
    summary: text(body.summary, 'Summary', { max: 500 }),
    content: text(body.content, 'Text', { max: 200_000, required: isPublished }),
    cover_image: imageUrl(body.coverImage, 'Cover image'),
    cover_alt: text(body.coverAlt, 'Cover image description', { max: 300 }),
    author: text(body.author, 'Author', { max: 100 }),
    topic: text(body.topic, 'Topic', { max: 60 }),
    product_ids: JSON.stringify(readList(body.productIds, 'the products', 12).map(String)),
    faqs: readFaqs(body.faqs),
    is_published: isPublished,
    published_at: dateOrNull(body.publishedAt, 'Publishing date') ?? (isPublished ? new Date().toISOString() : null),
    ...readSeo(body),
  };
}

export function adminBlog(db) {
  const router = Router();

  router.get('/', async (req, res) => {
    const { rows } = await db.query('SELECT * FROM posts ORDER BY COALESCE(published_at, created_at) DESC');
    res.json(rows.map(toPost));
  });

  router.get('/:id', async (req, res) => {
    const { rows } = await db.query('SELECT * FROM posts WHERE id = $1', [req.params.id]);
    if (!rows[0]) throw new HttpError(404, 'Post not found');
    res.json(toFullPost(rows[0]));
  });

  router.post('/', async (req, res) => {
    const post = readPost(req.body);
    const id = crypto.randomUUID();
    const slug = await freeSlug(db, 'posts', slugify(req.body.slug || post.title) || 'post', id);
    const { rows } = await insert(db, 'posts', { id, slug, ...post });
    res.status(201).json(toFullPost(rows[0]));
  });

  router.put('/:id', async (req, res) => {
    const post = readPost(req.body);
    const slug = await freeSlug(db, 'posts', slugify(req.body.slug || post.title) || 'post', req.params.id);
    const { rows } = await update(db, 'posts', 'id', req.params.id, { slug, ...post, updated_at: new Date() });
    if (!rows[0]) throw new HttpError(404, 'Post not found');
    res.json(toFullPost(rows[0]));
  });

  router.delete('/:id', async (req, res) => {
    await db.query('DELETE FROM posts WHERE id = $1', [req.params.id]);
    res.json({ success: true });
  });

  return router;
}
