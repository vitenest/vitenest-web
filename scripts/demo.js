// Runs the site with finished sample tools, to see the design with content: npm run demo
// Everything is kept in memory. It never reads .env or touches a real database.
import { createApp } from '../server/app.js';
import { syncBuiltinAdmin } from '../server/auth.js';
import { loadConfig } from '../server/config.js';
import { embeddedPostgres, migrate } from '../server/db.js';
import { addStarterTools } from '../server/starter.js';

const config = loadConfig({ NODE_ENV: 'development', PORT: process.env.PORT || '3100' });
const db = await embeddedPostgres();
await migrate(db);
await syncBuiltinAdmin(db, config);
await addStarterTools(db, (slug) => `https://${slug}.example.com`);
await db.query("UPDATE apps SET released_at = NOW() - INTERVAL '30 days' WHERE app_slug NOT IN ('qr-maker', 'flashcards')");

createApp({ db, config }).listen(config.port, 'localhost', () => {
  console.log(`Demo with sample tools: http://localhost:${config.port}`);
  console.log(`Demo admin login: ${config.adminUsername} / ${config.adminPassword}`);
});
