import path from 'node:path';
import compression from 'compression';
import express from 'express';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { createAuth, publicUser } from './auth.js';
import { INDEXNOW_FILE, indexNowKey } from './indexnow.js';
import { createPages, loadSite } from './page.js';
import { createStorage, receiveFile, receiveMedia } from './storage.js';
import { adminCatalog, publicCatalog } from './routes/catalog.js';
import { adminContent, publicContent } from './routes/content.js';
import { adminBlog, publicBlog } from './routes/blog.js';
import { adminMessages, publicMessages } from './routes/messages.js';
import { adminPlacements } from './routes/placements.js';
import { adminSettings } from './routes/settings.js';
import { adminUsers } from './routes/users.js';
import { embedRoutes } from './routes/embed.js';
import { createVault } from './settings.js';
import { oneOf } from './validate.js';

const DIST = path.join(import.meta.dirname, '..', 'dist');

export function createApp({ db, config }) {
  const app = express();
  const auth = createAuth(db, config);
  const storage = createStorage(config);
  const vault = createVault(config);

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

  app.use(compression());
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
      (SELECT COUNT(*) FROM posts WHERE is_published)::int AS posts,
      (SELECT COUNT(*) FROM messages WHERE NOT is_read AND kind = 'contact')::int AS "unreadContact",
      (SELECT COUNT(*) FROM messages WHERE NOT is_read AND kind = 'request')::int AS "unreadRequest",
      (SELECT COUNT(*) FROM messages WHERE NOT is_read AND kind = 'newsletter')::int AS "unreadNewsletter",
      (SELECT COUNT(*) FROM ad_sites WHERE is_active)::int AS "adSites",
      (SELECT COUNT(*) FROM ad_creatives WHERE is_active)::int AS "activeAds",
      (SELECT COALESCE(SUM(views), 0) FROM ad_stats WHERE day > CURRENT_DATE - 30)::int AS "adViews",
      (SELECT COALESCE(SUM(clicks), 0) FROM ad_stats WHERE day > CURRENT_DATE - 30)::int AS "adClicks"`);
    res.json(rows[0]);
  });
  // Ads are missing here, because editors cannot touch them. See routes/placements.js.
  const areaOf = (req) => oneOf(req.params.area, ['assets', 'products', 'blog'], 'Place');
  admin.post('/upload/file', receiveFile, async (req, res) => res.json(await storage.saveFile(req.file)));
  admin.post('/upload/:area', receiveMedia, async (req, res) => {
    const area = areaOf(req);
    res.json(await storage.saveMedia(req.file, area, { allowVideo: area !== 'assets' }));
  });
  admin.get('/media/:area', async (req, res) => res.json(await storage.listMedia(areaOf(req))));
  admin.use(adminCatalog(db));
  admin.use('/content', adminContent(db));
  admin.use('/posts', adminBlog(db));
  admin.use(adminMessages(db));
  // Ad code runs on every connected website, so editors cannot touch it.
  admin.use('/placements', auth.requireAdmin, adminPlacements(db, storage));
  admin.use('/settings', auth.requireAdmin, adminSettings(db, vault));
  admin.use('/users', auth.requireAdmin, adminUsers(db));
  app.use('/api/admin', admin);

  // ── Public API ─────────────────────────────────────────────────────────────
  // Data for the pages, not something to find in search results.
  app.use('/api', (req, res, next) => {
    res.set('X-Robots-Tag', 'noindex');
    next();
  });
  app.use('/api', publicCatalog(db));
  app.use('/api', publicContent(db));
  // Only the development server needs this. Finished pages carry it inside them.
  app.get('/api/site', async (req, res) => res.json((await loadSite(db, config)).site));
  app.use('/api', publicBlog(db));
  app.use('/api', publicMessages(db, vault, config));
  app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

  // ── Website ────────────────────────────────────────────────────────────────
  const pages = createPages({ db, config, dist: DIST });
  app.get('/robots.txt', (req, res) => {
    res.type('text').send([
      '# Search engines and AI assistants are welcome.',
      `# A short guide for AI assistants: ${config.siteUrl}/llms.txt`,
      'User-agent: *',
      'Disallow: /admin',
      'Disallow: /embed/',
      '',
      `Sitemap: ${config.siteUrl}/sitemap.xml`,
      '',
    ].join('\n'));
  });
  app.get(INDEXNOW_FILE, async (req, res, next) => {
    const key = await indexNowKey(db);
    if (req.path !== `/indexnow-${key}.txt`) return next();
    return res.type('text').send(key);
  });
  app.get('/sitemap.xml', pages.sitemap);
  app.get('/blog/rss.xml', pages.rss);
  app.get('/llms.txt', pages.llms);
  app.use('/assets', express.static(path.join(DIST, 'assets'), { immutable: true, maxAge: '1y', fallthrough: false }));
  // The bare templates must not be reachable next to the finished pages.
  app.get('/index.html', (req, res) => res.redirect(301, '/'));
  app.get('/admin/index.html', (req, res) => res.redirect(301, '/admin'));
  app.use(express.static(DIST, { index: false, redirect: false, maxAge: '1d' }));
  app.get(['/admin', '/admin/{*path}'], pages.admin);
  app.get('/{*path}', pages.public);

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
