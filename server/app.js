import path from 'node:path';
import express from 'express';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { createAuth, publicUser } from './auth.js';
import { createStorage, receiveImage } from './storage.js';
import { adminCatalog, publicCatalog } from './routes/catalog.js';
import { adminMessages, publicMessages } from './routes/messages.js';
import { adminPlacements } from './routes/placements.js';
import { adminUsers } from './routes/users.js';
import { embedRoutes } from './routes/embed.js';

const DIST = path.join(import.meta.dirname, '..', 'dist');

export function createApp({ db, config }) {
  const app = express();
  const auth = createAuth(db, config);
  const storage = createStorage(config);

  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxy);
  app.use(helmet({
    contentSecurityPolicy: {
      useDefaults: false,
      directives: {
        // Scripts are not restricted: the ad preview has to run any network's code (in a sandbox).
        'default-src': helmet.contentSecurityPolicy.dangerouslyDisableDefaultSrc,
        'base-uri': ["'self'"],
        'object-src': ["'none'"],
        'frame-ancestors': ["'self'"],
      },
    },
    crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    strictTransportSecurity: config.isProduction,
  }));

  app.use(embedRoutes(db));
  app.use(express.json({ limit: '300kb' }));
  app.use((req, res, next) => {
    req.body ??= {};
    next();
  });

  // ── Admin API ──────────────────────────────────────────────────────────────
  const admin = express.Router();
  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    skipSuccessfulRequests: true,
    message: { error: 'Too many attempts. Please wait 15 minutes.' },
  });
  admin.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  admin.use(auth.requireSameSite);
  admin.post('/login', loginLimiter, auth.login);
  admin.post('/logout', auth.logout);
  admin.use(auth.requireAuth);
  admin.get('/me', (req, res) => res.json(publicUser(req.user)));
  admin.get('/stats', async (req, res) => {
    const { rows } = await db.query(`SELECT
      (SELECT COUNT(*) FROM apps)::int AS apps,
      (SELECT COUNT(*) FROM categories)::int AS categories,
      (SELECT COUNT(*) FROM messages WHERE NOT is_read)::int AS "unreadMessages",
      (SELECT COUNT(*) FROM ad_sites WHERE is_active)::int AS "adSites",
      (SELECT COUNT(*) FROM ad_creatives WHERE is_active)::int AS "activeAds",
      (SELECT COALESCE(SUM(views), 0) FROM ad_stats WHERE day > CURRENT_DATE - 30)::int AS "adViews",
      (SELECT COALESCE(SUM(clicks), 0) FROM ad_stats WHERE day > CURRENT_DATE - 30)::int AS "adClicks"`);
    res.json(rows[0]);
  });
  admin.post('/upload', receiveImage, async (req, res) => {
    res.json(await storage.save(req.file, { folder: 'icons' }));
  });
  admin.get('/media', async (req, res) => res.json(await storage.list('icons')));
  admin.use(adminCatalog(db));
  admin.use(adminMessages(db));
  // Ad code runs on every connected website, so editors cannot touch it.
  admin.use('/placements', auth.requireAdmin, adminPlacements(db, storage));
  admin.use('/users', auth.requireAdmin, adminUsers(db));
  app.use('/api/admin', admin);

  // ── Public API ─────────────────────────────────────────────────────────────
  app.use('/api', publicCatalog(db));
  app.use('/api', publicMessages(db));
  app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

  // ── Website ────────────────────────────────────────────────────────────────
  app.get('/robots.txt', (req, res) => {
    res.type('text').send(`User-agent: *\nDisallow: /admin\nDisallow: /embed/\nSitemap: ${config.siteUrl}/sitemap.xml\n`);
  });
  app.get('/sitemap.xml', async (req, res) => {
    const { rows } = await db.query('SELECT app_slug FROM apps WHERE app_slug IS NOT NULL ORDER BY created_at DESC');
    const pages = ['/', '/tools', '/categories', '/request', '/about', '/contact', '/support', '/advertise', '/privacy', '/terms', '/disclaimer'];
    const urls = [...pages, ...rows.map((row) => `/app/${encodeURIComponent(row.app_slug)}`)];
    res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((url) => `<url><loc>${config.siteUrl}${url}</loc></url>`).join('\n')}
</urlset>`);
  });
  app.use('/assets', express.static(path.join(DIST, 'assets'), { immutable: true, maxAge: '1y', fallthrough: false }));
  app.use(express.static(DIST, { index: false }));
  app.get('/{*path}', (req, res) => {
    res.set('Cache-Control', 'no-cache').sendFile(path.join(DIST, 'index.html'), { cacheControl: false });
  });

  // ── Errors ─────────────────────────────────────────────────────────────────
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    if (err.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ error: 'That file is too large' });
    const status = err.status || (err.name === 'MulterError' ? 400 : 500);
    // Details of unexpected errors go to the log, not to the visitor.
    if (status === 500) console.error(`${req.method} ${req.path}`, err);
    res.status(status).json({ error: status === 500 ? 'Something went wrong. Please try again.' : err.message });
  });

  return app;
}
