// Runs the site with sample tools, to see the design with content: npm run demo
// Everything is kept in memory. It never reads .env or touches a real database.
import { createApp } from '../server/app.js';
import { syncBuiltinAdmin } from '../server/auth.js';
import { loadConfig } from '../server/config.js';
import { embeddedPostgres, migrate } from '../server/db.js';

const CATEGORIES = [
  ['pdf', 'PDF and documents', 'Website'],
  ['image', 'Photos and images', 'Website'],
  ['text', 'Text and code', 'Website'],
  ['daily', 'Everyday life', 'Android App'],
  ['study', 'Study and focus', 'Android App'],
];

const TOOLS = [
  ['PDF Merger', 'pdf', 'Files', true, 'Combine several PDF files into one, in the order you choose.'],
  ['Image Resizer', 'image', 'Image', true, 'Make photos the right size for email, forms and social posts.'],
  ['QR Maker', 'image', 'QrCode', false, 'Turn a link, a phone number or some text into a QR code.'],
  ['Word Counter', 'text', 'Type', false, 'Count words, letters and reading time as you type.'],
  ['JSON Formatter', 'text', 'Braces', false, 'Paste messy JSON and get it back readable.'],
  ['PDF Splitter', 'pdf', 'Scissors', false, 'Take out only the pages you need from a long PDF.'],
  ['Pocket Notes', 'daily', 'NotebookPen', true, 'Quick notes that open the moment you need them.'],
  ['Unit Converter', 'daily', 'Ruler', false, 'Length, weight, temperature and more, without internet.'],
  ['Bill Splitter', 'daily', 'ReceiptText', false, 'Share a restaurant bill fairly between friends.'],
  ['Focus Timer', 'study', 'Timer', false, 'Work in short sessions with breaks in between.'],
  ['Flashcards', 'study', 'Layers', false, 'Make your own cards and review them on the bus.'],
];

const config = loadConfig({ NODE_ENV: 'development', PORT: process.env.PORT || '3100' });
const db = await embeddedPostgres();
await migrate(db);
await syncBuiltinAdmin(db, config);

for (const category of CATEGORIES) {
  await db.query('INSERT INTO categories (id, name, section) VALUES ($1, $2, $3)', category);
}
for (const [name, categoryId, icon, isFeatured, description] of TOOLS) {
  const slug = name.toLowerCase().replaceAll(' ', '-');
  const section = CATEGORIES.find(([id]) => id === categoryId)[2];
  await db.query(
    `INSERT INTO apps (id, name, description, section, category_id, is_featured, link, icon, app_slug)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $1)`,
    [slug, name, description, section, categoryId, isFeatured, `https://${slug}.example.com`, icon],
  );
}

createApp({ db, config }).listen(config.port, 'localhost', () => {
  console.log(`Demo with sample tools: http://localhost:${config.port}`);
});
