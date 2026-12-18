import crypto from 'node:crypto';
import { freeSlug } from './db.js';
import { HttpError, slugify } from './validate.js';

// A first collection that shows visitors what ViteNest is making. Everything can
// be edited or deleted in the admin panel afterwards.
const CATEGORIES = [
  ['PDF and documents', 'Website'],
  ['Photos and images', 'Website'],
  ['Text and code', 'Website'],
  ['Everyday life', 'Android App'],
  ['Study and focus', 'Android App'],
];

// Name, category, icon, featured, description
const TOOLS = [
  ['PDF Merger', 'PDF and documents', 'Files', true, 'Combine several PDF files into one, in the order you choose.'],
  ['Image Resizer', 'Photos and images', 'Image', true, 'Make photos the right size for email, forms and social posts.'],
  ['QR Maker', 'Photos and images', 'QrCode', true, 'Turn a link, a phone number or some text into a QR code.'],
  ['Word Counter', 'Text and code', 'Type', false, 'Count words, letters and reading time as you type.'],
  ['JSON Formatter', 'Text and code', 'Braces', false, 'Paste messy JSON and get it back readable.'],
  ['PDF Splitter', 'PDF and documents', 'Scissors', false, 'Take out only the pages you need from a long PDF.'],
  ['Pocket Notes', 'Everyday life', 'NotebookPen', true, 'Quick notes that open the moment you need them.'],
  ['Unit Converter', 'Everyday life', 'Ruler', false, 'Length, weight, temperature and more, without internet.'],
  ['Bill Splitter', 'Everyday life', 'ReceiptText', false, 'Share a restaurant bill fairly between friends.'],
  ['Focus Timer', 'Study and focus', 'Timer', true, 'Work in short sessions with breaks in between.'],
  ['Flashcards', 'Study and focus', 'Layers', false, 'Make your own cards and review them on the bus.'],
];

/**
 * Fills an empty catalog. Without `linkFor` the tools have no link, which lists
 * them as coming soon.
 */
export async function addStarterTools(db, linkFor = () => '') {
  await db.tx(async (tx) => {
    const { rows } = await tx.query('SELECT 1 FROM apps LIMIT 1');
    if (rows.length) throw new HttpError(409, 'The starter set can only be added while nothing is listed');

    const categories = new Map();
    for (const [name, section] of CATEGORIES) {
      const existing = await tx.query('SELECT id FROM categories WHERE name = $1 AND section = $2', [name, section]);
      const id = existing.rows[0]?.id ?? crypto.randomUUID();
      if (!existing.rows[0]) {
        await tx.query('INSERT INTO categories (id, name, section, slug, is_featured) VALUES ($1, $2, $3, $4, TRUE)', [id, name, section, await freeSlug(tx, 'categories', slugify(name), id)]);
      }
      categories.set(name, { id, section });
    }

    for (const [name, categoryName, icon, isFeatured, description] of TOOLS) {
      const category = categories.get(categoryName);
      const slug = slugify(name);
      await tx.query(
        `INSERT INTO apps (id, name, description, section, category_id, is_featured, link, icon, app_slug, released_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [crypto.randomUUID(), name, description, category.section, category.id, isFeatured, linkFor(slug), icon, slug, linkFor(slug) ? new Date() : null],
      );
    }
  });
}
