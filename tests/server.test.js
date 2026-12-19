import assert from 'node:assert/strict';
import http from 'node:http';
import net from 'node:net';
import { after, before, test } from 'node:test';
import jwt from 'jsonwebtoken';
import { createApp } from '../server/app.js';
import { syncBuiltinAdmin } from '../server/auth.js';
import { loadConfig } from '../server/config.js';
import { connect, embeddedPostgres, migrate } from '../server/db.js';
import { sendChanges } from '../server/indexnow.js';
import { listPages } from '../server/page.js';
import { createStorage, detectType } from '../server/storage.js';
import { startFakeR2 } from './fake-r2.js';
import { addStarterTools } from '../server/starter.js';
import { parse } from '../shared/markdown.js';
import { SORTS, buttonsOf, isComingSoon, isNew } from '../shared/types.js';
import { AD_PLACES, needsPage, sizeInCode } from '../shared/places.js';
import { hostAllowed, pickWeighted, youtubeId } from '../server/routes/embed.js';

const PASSWORD = 'test-password-for-ci';
const config = loadConfig({ JWT_SECRET: 'test-secret', ADMIN_PASSWORD: PASSWORD });
let db, server, base, cookie;

async function call(method, path, body, { as = cookie, headers = {} } = {}) {
  const res = await fetch(base + path, {
    method,
    redirect: 'manual',
    headers: {
      'X-Requested-With': 'vitenest',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(as ? { Cookie: as } : {}),
      ...headers,
    },
    body: body && JSON.stringify(body),
  });
  const raw = await res.text();
  let data = raw;
  try { data = JSON.parse(raw); } catch { /* not JSON */ }
  return { status: res.status, data, headers: res.headers };
}

async function login(username, password) {
  const res = await call('POST', '/api/admin/login', { username, password }, { as: null });
  return { ...res, cookie: res.headers.get('set-cookie')?.split(';')[0] };
}

before(async () => {
  // Set TEST_DATABASE_URL to an EMPTY database to run against a real PostgreSQL server.
  const databaseUrl = process.env.TEST_DATABASE_URL;
  db = databaseUrl ? await connect({ ...config, databaseUrl }) : await embeddedPostgres();
  await migrate(db);
  await migrate(db); // must be safe to run on every start
  await syncBuiltinAdmin(db, config);
  server = createApp({ db, config }).listen(0);
  // The built-in database blocks for seconds when it starts. Kept connections must survive that.
  server.keepAliveTimeout = 60_000;
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://localhost:${server.address().port}`;
  const session = await login('admin', PASSWORD);
  assert.equal(session.status, 200);
  assert.match(session.headers.get('set-cookie'), /HttpOnly/);
  assert.match(session.headers.get('set-cookie'), /SameSite=Strict/);
  cookie = session.cookie;
});

after(async () => {
  server.close();
  await db.close();
});

test('production never falls back to default credentials', () => {
  const prod = loadConfig({ NODE_ENV: 'production' });
  assert.equal(prod.adminPassword, '');
  assert.notEqual(prod.jwtSecret, 'changeme-set-in-env');
  assert.ok(prod.jwtSecret.length >= 64);
});

test('addresses in the settings work without https://', () => {
  const { r2, siteUrl } = loadConfig({ SITE_URL: 'example.com/', R2_ADS_URL: 'ads.example.com', R2_BLOG_URL: 'http://localhost:1/blog/' });
  assert.equal(siteUrl, 'https://example.com');
  assert.deepEqual([r2.buckets.ads.url, r2.buckets.blog.url, r2.buckets.assets.url], ['https://ads.example.com', 'http://localhost:1/blog', '']);
});

test('admin API rejects visitors, forged tokens and cross-site requests', async () => {
  assert.equal((await call('GET', '/api/admin/users', null, { as: null })).status, 401);
  const forged = jwt.sign({ sub: '1', v: 1, role: 'admin' }, 'changeme-set-in-env');
  assert.equal((await call('GET', '/api/admin/users', null, { as: `vn_admin=${forged}` })).status, 401);
  const crossSite = await call('POST', '/api/admin/categories', { name: 'x', section: 'Website' }, {
    headers: { 'X-Requested-With': '' },
  });
  assert.equal(crossSite.status, 403);
});

test('created users can sign in, editors are limited, deleted users are locked out', async () => {
  const created = await call('POST', '/api/admin/users', {
    name: 'Ed', username: 'ed', password: 'another-long-password', role: 'editor',
  });
  assert.equal(created.status, 201);
  assert.equal(created.data.password_hash, undefined);

  const editor = await login('ed', 'another-long-password');
  assert.equal(editor.status, 200);
  assert.equal((await call('GET', '/api/admin/messages', null, { as: editor.cookie })).status, 200);
  assert.equal((await call('GET', '/api/admin/users', null, { as: editor.cookie })).status, 403);
  assert.equal((await call('GET', '/api/admin/placements', null, { as: editor.cookie })).status, 403);

  assert.equal((await call('DELETE', `/api/admin/users/${created.data.id}`)).status, 200);
  assert.equal((await call('GET', '/api/admin/me', null, { as: editor.cookie })).status, 401);
});

test('apps: create, edit without losing fields, reject script links, unique slugs', async () => {
  const category = await call('POST', '/api/admin/categories', { name: 'PDF', section: 'Website' });
  const input = {
    name: 'PDF Tool', section: 'Website', link: 'https://pdf.example.com', categoryId: category.data.id,
    hasLegal: true, privacyPolicy: { content: 'We keep nothing.' },
  };
  const app = await call('POST', '/api/admin/apps', input);
  assert.equal(app.status, 201);
  assert.equal(app.data.appSlug, 'pdf-tool');
  assert.equal((await call('POST', '/api/admin/apps', input)).data.appSlug, 'pdf-tool-2');

  const edited = await call('PUT', `/api/admin/apps/${app.data.id}`, { name: 'PDF Tool Pro' });
  assert.equal(edited.data.name, 'PDF Tool Pro');
  assert.equal(edited.data.appSlug, 'pdf-tool');
  assert.equal(edited.data.categoryId, category.data.id);
  assert.equal(edited.data.privacyPolicy.content, 'We keep nothing.');

  const script = await call('POST', '/api/admin/apps', { ...input, link: 'javascript:alert(1)' });
  assert.equal(script.status, 400);
  assert.equal((await call('GET', '/api/nope')).status, 404);
});

test('listings without a link are coming soon, and the starter set needs an empty catalog', async () => {
  const planned = await call('POST', '/api/admin/apps', { name: 'Planned', section: 'Website', link: '' });
  assert.equal(planned.status, 201);
  assert.equal(planned.data.link, '');
  const finished = await call('PUT', `/api/admin/apps/${planned.data.id}`, { link: 'https://planned.example.com' });
  assert.equal(finished.data.link, 'https://planned.example.com');
  assert.equal((await call('POST', '/api/admin/starter')).status, 409);
  assert.equal((await call('POST', '/api/admin/starter', null, { as: null })).status, 401);

  const empty = await embeddedPostgres();
  await migrate(empty);
  await addStarterTools(empty);
  const { rows } = await empty.query('SELECT link, category_id FROM apps');
  assert.ok(rows.length > 5 && rows.every((row) => row.link === '' && row.category_id));
  await empty.close();
});

test('new products and trending ones', async () => {
  const add = async (name, link) => (await call('POST', '/api/admin/apps', { name, section: 'Website', link })).data;
  const listed = async (id) => (await call('GET', '/api/apps', null, { as: null })).data.find((app) => app.id === id);
  const [live, planned] = [await add('Fresh Live', 'https://fresh.example.com'), await add('Fresh Planned', '')];
  assert.equal(isNew(live), true);
  assert.equal(isNew(planned), false); // not finished yet

  // Planned for a month, finished today: its 7 days start today.
  await db.query("UPDATE apps SET created_at = NOW() - INTERVAL '30 days' WHERE id = $1", [planned.id]);
  await call('PUT', `/api/admin/apps/${planned.id}`, { link: 'https://planned.example.com' });
  assert.equal(isNew(await listed(planned.id)), true);

  // Later edits do not make an old product new again.
  await db.query("UPDATE apps SET released_at = NOW() - INTERVAL '8 days' WHERE id = $1", [live.id]);
  await call('PUT', `/api/admin/apps/${live.id}`, { description: 'Changed' });
  assert.equal(isNew(await listed(live.id)), false);

  assert.equal((await listed(live.id)).trendRank, null);
  const visit = (slug) => call('POST', `/api/apps/${slug}/visit`, null, { as: null });
  for (const slug of [live.appSlug, live.appSlug, planned.appSlug, 'does-not-exist']) assert.equal((await visit(slug)).status, 204);
  assert.equal((await listed(live.id)).trendRank, 1);
  assert.equal((await listed(planned.id)).trendRank, 2);
  // Visits from last week no longer count.
  await db.query('UPDATE app_stats SET day = CURRENT_DATE - 7 WHERE app_id = $1', [live.id]);
  assert.equal((await listed(live.id)).trendRank, null);

  const apps = [await listed(live.id), await listed(planned.id)];
  assert.deepEqual([...apps].sort(SORTS.new).map((app) => app.id), [planned.id, live.id]);
  assert.deepEqual([...apps].sort(SORTS.trending).map((app) => app.id), [planned.id, live.id]);
  assert.deepEqual([...apps].sort(SORTS.name).map((app) => app.name), ['Fresh Live', 'Fresh Planned']);
  for (const { id } of apps) await call('DELETE', `/api/admin/apps/${id}`);
});

test('uploads go to their own buckets', async (t) => {
  const r2 = await startFakeR2(['ads', 'assets', 'products', 'blog']);
  const withR2 = createApp({ db, config: { ...config, r2: loadConfig(r2.env).r2 } }).listen(0);
  t.after(() => { withR2.closeAllConnections(); withR2.close(); r2.close(); });
  await new Promise((resolve) => withR2.once('listening', resolve));

  async function send(path, bytes, name) {
    const body = new FormData();
    body.append('file', new Blob([bytes]), name);
    const res = await fetch(`http://localhost:${withR2.address().port}/api/admin${path}`, {
      method: 'POST', body, headers: { Cookie: cookie, 'X-Requested-With': 'vitenest' },
    });
    return { status: res.status, data: await res.json() };
  }
  const keyOf = ({ data }) => data.url.slice(r2.env.R2_ENDPOINT.length + 1);
  const png = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.alloc(20)]);
  const mp4 = Buffer.concat([Buffer.from('\0\0\0\x18ftypisom', 'latin1'), Buffer.alloc(20)]);

  assert.match(keyOf(await send('/placements/upload', mp4, 'a.mp4')), /^ads\/[\w-]+\.mp4$/);
  assert.match(keyOf(await send('/placements/upload', png, 'a.png')), /^ads\/[\w-]+\.png$/);
  assert.match(keyOf(await send('/upload/assets', png, 'a.png')), /^assets\/[\w-]+\.png$/);
  assert.match(keyOf(await send('/upload/products', png, 'a.png')), /^products\/media\/[\w-]+\.png$/);
  const clip = await send('/upload/products', mp4, 'a.mp4');
  assert.match(keyOf(clip), /^products\/media\/[\w-]+\.mp4$/);
  assert.match(keyOf(await send('/upload/blog', mp4, 'a.mp4')), /^blog\/[\w-]+\.mp4$/);
  assert.equal((await send('/upload/assets', mp4, 'a.mp4')).status, 400);
  assert.equal((await send('/upload/ads', png, 'a.png')).status, 400); // only through the ad manager
  assert.equal((await send('/upload/blog', '<script>alert(1)</script>', 'a.png')).status, 400);

  const apk = Buffer.alloc(3 * 1024 * 1024, 7);
  const file = await send('/upload/file', apk, 'My App 1.2.APK');
  assert.equal(file.status, 200);
  assert.match(keyOf(file), /^products\/files\/[\w-]+\/my-app-1-2\.apk$/);
  const stored = r2.objects.get(keyOf(file));
  assert.ok(stored.body.equals(apk));
  assert.equal(stored.disposition, 'attachment; filename="my-app-1-2.apk"');
  for (const name of ['page.html', 'image.svg', 'noending', 'a.constructor']) assert.equal((await send('/upload/file', 'x', name)).status, 400);

  // Files for download are not offered as pictures.
  const storage = createStorage({ r2: loadConfig(r2.env).r2 });
  assert.deepEqual((await storage.listMedia('products')).map((item) => item.key.split('/')[0]), ['media', 'media']);

  // A video in the gallery is never used as a picture.
  const picture = 'https://img.example.com/shot.png';
  const { data: shown } = await call('POST', '/api/admin/apps', { name: 'With Video', section: 'Website', link: 'https://v.example.com', images: [clip.data.url, picture] });
  assert.deepEqual(shown.images, [clip.data.url, picture]);
  const shownPage = (await call('GET', `/app/${shown.appSlug}`)).data;
  assert.ok(shownPage.includes(`property="og:image" content="${picture}"`));
  assert.ok(shownPage.includes(`"screenshot":["${picture}"]`));
  assert.ok(!(await call('GET', '/sitemap.xml')).data.includes(clip.data.url));
  await call('DELETE', `/api/admin/apps/${shown.id}`);

  // A product with only a file is finished, and can lose the file again.
  const { data: app } = await call('POST', '/api/admin/apps', { name: 'File Only', section: 'Android App', file: file.data });
  assert.equal(isComingSoon(app), false);
  assert.deepEqual(app.file, file.data);
  assert.ok((await call('GET', `/app/${app.appSlug}`)).data.includes(`<a href="${file.data.url}">Download</a>`));
  assert.equal(isComingSoon((await call('PUT', `/api/admin/apps/${app.id}`, { file: null })).data), true);
  assert.equal((await call('PUT', `/api/admin/apps/${app.id}`, { file: { url: 'javascript:alert(1)', name: 'x' } })).status, 400);
  await call('DELETE', `/api/admin/apps/${app.id}`);

  // Setup mistakes say what to do.
  const broken = (changes) => createStorage({ r2: loadConfig({ ...r2.env, ...changes }).r2 });
  const upload = { buffer: png, size: png.length };
  await assert.rejects(broken({ R2_BLOG_URL: '' }).saveMedia(upload, 'blog'), /R2_BLOG_URL is missing/);
  await assert.rejects(broken({ R2_BLOG_BUCKET: 'typo' }).saveMedia(upload, 'blog'), /no R2 bucket called "typo"/);
  const old = broken({ R2_BLOG_URL: '', R2_BUCKET_NAME: 'assets', R2_PUBLIC_URL: 'https://old.example.com/' });
  assert.match((await old.saveMedia(upload, 'blog')).url, /^https:\/\/old\.example\.com\/blog\/[\w-]+\.png$/);
});

test('product buttons fit what was added', () => {
  const words = { download: 'Download', playStore: 'Download from Play Store', appStore: 'App Store' };
  const labels = (app, schemaType = 'MobileApplication') => buttonsOf(app, { schemaType, button: 'Visit website' }, words).map((b) => b.label);
  const file = { url: 'https://f.example.com/a.apk', name: 'a.apk', size: 1 };
  const play = 'https://play.google.com/store/apps/details?id=x';
  assert.deepEqual(labels({ link: '', file }), ['Download']);
  assert.deepEqual(labels({ link: play, file: null }), ['Download from Play Store']);
  assert.deepEqual(labels({ link: play, file }), ['Download', 'Download from Play Store']);
  assert.deepEqual(labels({ link: 'https://example.com', file: null }, 'WebApplication'), ['Visit website']);
  assert.deepEqual(labels({ link: 'https://example.com/?u=play.google.com', file }, 'WebApplication'), ['Visit website', 'Download']);
});

test('page content: edit, reject unsafe input, show in the page, restore', async () => {
  const about = { title: 'About us', intro: '</script><b>Hi</b>', sections: [{ heading: 'One', text: 'Text' }] };
  assert.equal((await call('PUT', '/api/admin/content/about', about, { as: null })).status, 401);
  assert.equal((await call('PUT', '/api/admin/content/nope', about)).status, 404);
  assert.equal((await call('PUT', '/api/admin/content/constructor', about)).status, 404);
  assert.equal((await call('PUT', '/api/admin/content/about', { ...about, title: ' ' })).status, 400);
  assert.equal((await call('PUT', '/api/admin/content/about', { ...about, extra: 'x' })).data.extra, undefined);
  assert.equal((await call('GET', '/api/content', null, { as: null })).data.about.title, 'About us');

  const menus = { header: [{ label: 'Bad', link: 'javascript:alert(1)' }], buttonLabel: 'Go', buttonLink: '/request', footer: [] };
  assert.equal((await call('PUT', '/api/admin/content/menus', menus)).status, 400);
  assert.equal((await call('PUT', '/api/admin/content/menus', { ...menus, header: [{ label: 'Bad', link: '//evil.com' }] })).status, 400);
  assert.equal((await call('PUT', '/api/admin/content/layout', { sections: [{ id: 'ads' }, { id: 'ads' }] })).status, 400);

  const page = await call('GET', '/about', null, { as: null });
  assert.equal(page.status, 200);
  assert.match(page.data, /id="site-data">.*About us/);
  assert.doesNotMatch(page.data, /<b>Hi/);
  assert.match(page.data, /<title>About us \| ViteNest<\/title>/);

  assert.equal((await call('DELETE', '/api/admin/content/about')).status, 200);
  assert.equal((await call('GET', '/api/content')).data.about, undefined);
});

test('categories: only chosen ones are featured, and they can be renamed', async () => {
  const plain = await call('POST', '/api/admin/categories', { name: 'Games', section: 'Android App' });
  assert.equal(plain.data.isFeatured, false);
  const edited = await call('PUT', `/api/admin/categories/${plain.data.id}`, { name: 'Fun', isFeatured: true });
  assert.deepEqual([edited.data.name, edited.data.section, edited.data.isFeatured], ['Fun', 'Android App', true]);
  assert.equal((await call('PUT', '/api/admin/categories/nope', { name: 'x' })).status, 404);
});

test('contact messages are stored, bots are dropped', async () => {
  const message = { kind: 'contact', name: 'Visitor', email: 'visitor@example.com', body: 'Hello' };
  assert.equal((await call('POST', '/api/messages', message, { as: null })).status, 201);
  assert.equal((await call('POST', '/api/messages', { ...message, company: 'spam' }, { as: null })).status, 201);
  assert.equal((await call('POST', '/api/messages', { ...message, email: 'nope' }, { as: null })).status, 400);
  assert.equal((await call('GET', '/api/admin/messages?kind=contact')).data.length, 1);
  assert.equal((await call('GET', '/api/admin/messages?kind=request')).data.length, 0);
});

/** Waits for work the server does after it has answered. */
async function until(check) {
  for (let i = 0; i < 100; i++) {
    const result = await check();
    if (result) return result;
    await new Promise((resolve) => setTimeout(resolve, 30));
  }
  throw new Error('Waited too long');
}

const listen = (srv) => new Promise((resolve) => srv.listen(0, '127.0.0.1', () => resolve(srv.address().port)));

/** Just enough of a mail server to receive an email. */
function fakeMailServer(mails) {
  return net.createServer((socket) => {
    let data = null;
    socket.on('error', () => {});
    socket.write('220 test\r\n');
    socket.on('data', (chunk) => {
      for (const line of chunk.toString().split('\r\n').slice(0, -1)) {
        if (data !== null) {
          if (line === '.') { mails.push(data); data = null; socket.write('250 ok\r\n'); } else data += `${line}\n`;
        } else if (line.startsWith('EHLO')) socket.write('250-test\r\n250 AUTH PLAIN\r\n');
        else if (line.startsWith('AUTH')) socket.write(line.endsWith(Buffer.from('\0user\0smtp-secret').toString('base64')) ? '235 ok\r\n' : '535 wrong password\r\n');
        else if (line === 'DATA') { data = ''; socket.write('354 go\r\n'); } else if (line === 'QUIT') socket.end('221 bye\r\n');
        else socket.write('250 ok\r\n');
      }
    });
  });
}

test('product types: add, use, protect, delete', async () => {
  const type = { name: 'POS app', plural: 'POS apps', icon: 'Store', tone: 'pink', display: 'cards', schemaType: 'SoftwareApplication', button: 'Get it', intro: 'For shops.' };
  assert.equal((await call('POST', '/api/admin/types', { ...type, tone: 'yellow' })).status, 400);
  const added = await call('POST', '/api/admin/types', type);
  assert.equal(added.status, 201);
  assert.equal(added.data.slug, 'pos-apps');
  assert.ok((await call('GET', '/api/types', null, { as: null })).data.some((t) => t.slug === 'pos-apps'));

  const app = await call('POST', '/api/admin/apps', { name: 'Till', section: added.data.key, link: 'https://till.example.com' });
  assert.equal(app.status, 201);
  assert.equal((await call('DELETE', `/api/admin/types/${added.data.key}`)).status, 409);
  const page = await call('GET', '/tools/pos-apps', null, { as: null });
  assert.equal(page.status, 200);
  assert.match(page.data, /<h1>POS apps<\/h1>.*Till/);
  await call('DELETE', `/api/admin/apps/${app.data.id}`);
  assert.equal((await call('DELETE', `/api/admin/types/${added.data.key}`)).status, 200);
  assert.equal((await call('GET', '/tools/pos-apps', null, { as: null })).status, 404);
});

test('search engines get titles, schema, redirects and real 404s', async () => {
  const category = await call('POST', '/api/admin/categories', { name: 'Ranking', section: 'Website', description: 'Tools **for** ranking.' });
  assert.equal(category.data.slug, 'ranking');
  const product = {
    name: 'Rank "Me" </script>', section: 'Website', categoryId: category.data.id, link: 'https://rank.example.com', appSlug: 'rank-me',
    description: 'A tool that ranks.', content: '## How\n\nText <img src=x onerror=alert(1)>', features: ['Fast'], faqs: [{ question: 'Why?', answer: 'Because.' }],
    links: [{ label: 'Play Store', url: 'https://play.google.com/store/apps/details?id=x' }],
  };
  assert.equal((await call('POST', '/api/admin/apps', { ...product, links: [{ label: 'x', url: 'javascript:alert(1)' }] })).status, 400);
  const app = await call('POST', '/api/admin/apps', product);
  assert.equal(app.status, 201);
  const get = (path) => call('GET', path, null, { as: null });
  const schemaOf = (html) => JSON.parse(/<script type="application\/ld\+json" data-seo>(.*?)<\/script>/.exec(html)[1])['@graph'];

  const page = await get('/app/rank-me');
  assert.equal(page.status, 200);
  assert.match(page.data, /<link rel="canonical" href="https:\/\/vitenest\.com\/app\/rank-me"/);
  assert.doesNotMatch(page.data, /<img src=x/);
  const schema = schemaOf(page.data);
  assert.deepEqual(schema.map((item) => item['@type']), ['BreadcrumbList', 'WebApplication', 'FAQPage']);
  assert.equal(schema[1].offers.price, 0);
  assert.equal(schema[1].aggregateRating, undefined); // ratings are never made up

  // A planned product is not described as software people can get.
  const planned = await call('POST', '/api/admin/apps', { name: 'Planned One', section: 'Website' });
  assert.deepEqual(schemaOf((await get('/app/planned-one')).data).map((item) => item['@type']), ['BreadcrumbList']);

  assert.match((await get('/category/ranking')).data, /<h1>Ranking<\/h1>.*Tools <strong>for<\/strong> ranking/);
  const old = await get(`/tools?category=${category.data.id}`);
  assert.deepEqual([old.status, old.headers.get('location')], [301, '/category/ranking']);
  assert.equal((await get('/tools?section=Android+App')).headers.get('location'), '/tools/android-apps');
  assert.equal((await get('/about/')).headers.get('location'), '/about');
  for (const path of ['/nope', '/app/nope', '/category/nope', '/blog/nope']) assert.equal((await get(path)).status, 404, path);
  assert.match((await get('/tools?q=x')).data, /noindex/);
  assert.match((await get('/admin')).data, /noindex/);

  const sitemap = (await get('/sitemap.xml')).data;
  assert.match(sitemap, /\/app\/rank-me<\/loc><lastmod>/);
  assert.doesNotMatch(sitemap, /\/legal\/|\/blog</);
  await call('PUT', `/api/admin/apps/${app.data.id}`, { isNoindex: true });
  assert.doesNotMatch((await get('/sitemap.xml')).data, /rank-me/);
  assert.match((await get('/app/rank-me')).data, /content="noindex/);
  assert.match((await get('/llms.txt')).data, /^# ViteNest/);
  await call('DELETE', `/api/admin/apps/${planned.data.id}`);
});

test('every product has a privacy policy with its own name', async () => {
  const app = await call('POST', '/api/admin/apps', { name: 'Solo Notes', section: 'Android App' });
  const page = () => call('GET', '/legal/solo-notes/privacy', null, { as: null });
  const automatic = await page();
  assert.equal(automatic.status, 200);
  const text = /<main>(.*)<\/main>/s.exec(automatic.data)[1];
  assert.match(text, /Solo Notes/);
  assert.doesNotMatch(text, /ViteNest/);
  assert.match(automatic.data, /content="noindex/);

  await call('PUT', `/api/admin/apps/${app.data.id}`, { hasLegal: true, privacyPolicy: { title: 'Privacy', slug: 'privacy', headline: '', content: 'My own words.' } });
  assert.match((await page()).data, /My own words\./);
  // The document that was not written still comes from the website.
  assert.equal((await call('GET', '/legal/solo-notes/terms', null, { as: null })).status, 200);
});

test('blog: drafts and planned posts stay hidden, published ones are listed', async () => {
  const post = { title: 'Merge PDF files', content: '## Step one\n\nText with a [link](javascript:alert(1)).', isPublished: false };
  assert.equal((await call('POST', '/api/admin/posts', post, { as: null })).status, 401);
  const saved = await call('POST', '/api/admin/posts', post);
  assert.equal(saved.status, 201);
  const url = `/api/admin/posts/${saved.data.id}`;
  const view = () => call('GET', '/blog/merge-pdf-files', null, { as: null });
  assert.equal((await view()).status, 404);
  assert.equal((await call('GET', '/api/posts/merge-pdf-files', null, { as: null })).status, 404);

  await call('PUT', url, { ...saved.data, isPublished: true, publishedAt: new Date(Date.now() + 86_400_000).toISOString() });
  assert.equal((await view()).status, 404);
  assert.equal((await call('GET', '/api/posts', null, { as: null })).data.length, 0);

  await call('PUT', url, { ...saved.data, isPublished: true });
  const page = await view();
  assert.equal(page.status, 200);
  assert.match(page.data, /<h2 id="step-one">Step one<\/h2>/);
  assert.match(page.data, /"@type":"BlogPosting"/);
  assert.doesNotMatch(page.data, /href="javascript:/);
  assert.match((await call('GET', '/blog/rss.xml', null, { as: null })).data, /<title>Merge PDF files<\/title>/);
  assert.match((await call('GET', '/sitemap.xml', null, { as: null })).data, /\/blog\/merge-pdf-files/);
});

test('new products and posts reach the sitemap, the lists and IndexNow', async (t) => {
  const get = async (path) => (await call('GET', path, null, { as: null })).data;
  const dateOf = async (path) => new RegExp(`<loc>https://vitenest\\.com${path}</loc><lastmod>([^<]+)`).exec(await get('/sitemap.xml'))?.[1];
  const sent = [];
  let answer = 200;
  const engine = http.createServer(async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    sent.push(JSON.parse(body));
    res.writeHead(answer).end();
  }).listen(0);
  t.after(() => { engine.closeAllConnections(); engine.close(); });
  await new Promise((resolve) => engine.once('listening', resolve));
  const options = { db, listPages, config: { ...config, indexNowUrl: `http://localhost:${engine.address().port}/` } };
  const paths = () => sent.at(-1).urlList.map((url) => new URL(url).pathname);

  await sendChanges(options);
  assert.ok(paths().includes('/') && paths().includes('/about')); // the first time, everything
  assert.equal(await get(`/indexnow-${sent[0].key}.txt`), sent[0].key);
  assert.equal((await call('GET', `/indexnow-${'0'.repeat(32)}.txt`)).status, 404);
  assert.equal(await sendChanges(options), 0); // nothing changed

  const { data: app } = await call('POST', '/api/admin/apps', { name: 'Found Fast', section: 'Website', link: 'https://fast.example.com' });
  for (const path of ['/', '/tools', '/tools/websites', '/app/found-fast']) assert.equal(await dateOf(path), app.updatedAt, path);
  answer = 500;
  await assert.rejects(sendChanges(options), /500/);
  answer = 200;
  await sendChanges(options); // a failed message is sent again
  assert.deepEqual(paths().sort(), ['/', '/app/found-fast', '/tools', '/tools/websites']);

  const cover = 'https://img.example.com/a.png';
  const { data: post } = await call('POST', '/api/admin/posts', { title: 'Found Post', content: '![How it works](https://v.example.com/a.mp4)', coverImage: cover, isPublished: true });
  await sendChanges(options);
  assert.ok(paths().includes('/blog/found-post') && paths().includes('/blog'));
  assert.match(await get('/blog/found-post'), /"@type":"VideoObject","name":"How it works".*"thumbnailUrl":"https:\/\/img/);
  assert.match(await get('/blog/found-post'), /property="article:published_time"/);

  assert.match(await get('/app/found-fast'), /property="og:image" content="https:\/\/vitenest\.com\/share\.png"/);
  assert.match(await get('/'), /"logo":"https:\/\/vitenest\.com\/logo\.png"/);
  for (const file of ['/share.png', '/logo.png']) assert.equal((await call('GET', file)).headers.get('content-type'), 'image/png');
  assert.match(await get('/robots.txt'), /Sitemap: https:\/\/vitenest\.com\/sitemap\.xml/);

  await call('DELETE', `/api/admin/apps/${app.id}`);
  await call('DELETE', `/api/admin/posts/${post.id}`);
  assert.doesNotMatch(await get('/sitemap.xml'), /found-/);
});

test('markdown becomes blocks and never HTML', () => {
  const types = parse('# One\n\n### Three\ntext\n- a\n- b\n\n1. x\n\n> q\n\n![alt](/a.png)\n\n| A | B |\n| - | - |\n| 1 | 2 |\n\n```\n<b>\n```\n---').map((block) => block.type);
  assert.deepEqual(types, ['heading', 'heading', 'paragraph', 'list', 'list', 'quote', 'image', 'table', 'code', 'rule']);
  assert.equal(parse('# One')[0].level, 2); // the title is the only H1
  assert.deepEqual(parse('![x](javascript:alert(1))').filter((block) => block.type === 'image'), []);
});

test('settings: admins only, secrets stay on the server, alerts are sent', async (t) => {
  await call('POST', '/api/admin/users', { username: 'settings-editor', password: 'another-long-password', name: 'E', role: 'editor' });
  const editor = await login('settings-editor', 'another-long-password');
  assert.equal(editor.status, 200);
  assert.equal((await call('GET', '/api/admin/settings', null, { as: editor.cookie })).status, 403);

  const mails = [];
  const mailServer = fakeMailServer(mails);
  t.after(() => mailServer.close());
  const port = await listen(mailServer);
  const account = { name: 'Main', host: '127.0.0.1', port, security: 'none', username: 'user', password: 'smtp-secret', fromName: 'Site', fromEmail: 'site@example.com' };
  const added = await call('POST', '/api/admin/settings/smtp', account);
  assert.equal(added.status, 201);
  const stored = await db.query('SELECT password FROM smtp_accounts');
  assert.doesNotMatch(stored.rows[0].password, /smtp-secret/);
  assert.doesNotMatch(JSON.stringify((await call('GET', '/api/admin/settings')).data) + JSON.stringify(added.data), /smtp-secret|"password"/);

  // The saved password must not go to a server that was typed in later.
  const url = `/api/admin/settings/smtp/${added.data.id}`;
  assert.equal((await call('PUT', url, { ...account, password: '', host: 'evil.example.com' })).status, 400);
  assert.equal((await call('PUT', url, { ...account, password: '', name: 'Renamed' })).status, 200);
  assert.equal((await call('POST', `${url}/test`, { to: 'me@example.com' })).status, 200);
  assert.equal(mails.length, 1);

  const alerts = { smtpId: added.data.id, recipients: ['me@example.com', 'you@example.com'], kinds: { contact: true, request: true, newsletter: false } };
  assert.equal((await call('PUT', '/api/admin/settings/notifications', { ...alerts, recipients: [] })).status, 400);
  assert.equal((await call('PUT', '/api/admin/settings/notifications', alerts)).status, 200);
  assert.equal((await call('DELETE', url)).status, 409);

  const idea = { kind: 'request', subject: 'Alarm\r\nBcc: spam@example.com', body: 'Please build it' };
  assert.equal((await call('POST', '/api/messages', idea, { as: null })).status, 201);
  await until(() => mails.length === 2);
  assert.match(mails[1], /To: me@example.com, you@example.com/);
  assert.match(mails[1], /Please build it/);
  assert.doesNotMatch(mails[1].split('\n\n')[0], /^Bcc:/m); // visitors cannot add headers
  const inbox = () => call('GET', '/api/admin/messages?kind=request');
  await until(async () => (await inbox()).data[0].emailStatus === 'sent');

  // A broken mail server never loses the message.
  mailServer.close();
  assert.equal((await call('POST', '/api/messages', { ...idea, subject: 'Second' }, { as: null })).status, 201);
  await until(async () => (await inbox()).data.some((m) => m.subject === 'Second' && m.emailStatus.startsWith('failed')));
});

test('tag manager and reCAPTCHA', async (t) => {
  const google = { gtmId: 'gtm-abc1234', searchConsole: '<meta name="google-site-verification" content="abcdefghijklmnopqrstuvwxyz" />', captcha: 'off' };
  assert.equal((await call('PUT', '/api/admin/settings/google', { ...google, gtmId: "GTM-1');alert(1)//" })).status, 400);
  assert.equal((await call('PUT', '/api/admin/settings/google', { ...google, captcha: 'v3' })).status, 400);
  assert.equal((await call('PUT', '/api/admin/settings/google', google)).status, 200);
  const home = (await call('GET', '/', null, { as: null })).data;
  assert.match(home, /GTM-ABC1234/);
  assert.match(home, /google-site-verification" content="abcdefghijklmnopqrstuvwxyz"/);
  assert.doesNotMatch((await call('GET', '/admin')).data, /GTM-ABC1234/);

  let answer;
  const checker = http.createServer((req, res) => {
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', () => {
      assert.equal(new URLSearchParams(body).get('secret'), 'captcha-secret');
      res.end(JSON.stringify(answer));
    });
  });
  t.after(() => checker.close());
  config.captchaUrl = `http://127.0.0.1:${await listen(checker)}`;
  const keys = { captcha: 'v3', captchaSiteKey: 'a'.repeat(40), captchaSecret: 'captcha-secret' };
  assert.equal((await call('PUT', '/api/admin/settings/google', keys)).status, 200);
  const settings = await call('GET', '/api/admin/settings');
  assert.equal(settings.data.google.hasCaptchaSecret, true);
  assert.doesNotMatch(JSON.stringify(settings.data), /captcha-secret/);
  assert.doesNotMatch((await call('GET', '/', null, { as: null })).data, /captcha-secret|captchaSecret/);

  const send = (captcha) => call('POST', '/api/messages', { kind: 'newsletter', email: 'a@example.com', captcha }, { as: null });
  assert.equal((await send()).status, 400);
  answer = { success: true, score: 0.1 };
  assert.equal((await send('token')).status, 400);
  answer = { success: true, score: 0.9 };
  assert.equal((await send('token')).status, 201);
  await call('PUT', '/api/admin/settings/google', { captcha: 'off' });
});

test('ad manager end to end', async () => {
  const site = await call('POST', '/api/admin/placements/sites', {
    name: 'XYZ', kind: 'website', domain: 'https://www.XYZ.com/home',
  });
  assert.equal(site.status, 201);
  assert.equal(site.data.domain, 'xyz.com');
  const key = site.data.siteKey;

  const slot = await call('POST', `/api/admin/placements/sites/${site.data.id}/slots`, {
    name: 'Header banner', width: 728, height: 90, placement: 'selector', selector: 'header', position: 'after',
  });
  assert.equal(slot.data.slotKey, 'header-banner');

  const ad = {
    name: 'Banner', kind: 'image', mediaUrl: 'https://cdn.example.com/a.png',
    clickUrl: 'https://buyer.example.com/?a=1&b=2', slotIds: [slot.data.id],
  };
  const creative = await call('POST', '/api/admin/placements/creatives', ad);
  assert.equal(creative.status, 201);

  const from = (origin) => ({ as: null, headers: { Origin: origin } });
  const served = await call('GET', `/embed/${key}`, null, from('https://blog.xyz.com'));
  assert.equal(served.status, 200);
  assert.equal(served.headers.get('access-control-allow-origin'), 'https://blog.xyz.com');
  assert.equal(served.headers.get('cross-origin-resource-policy'), 'cross-origin');
  assert.equal(served.data.slots[0].width, 728);
  assert.equal(served.data.slots[0].ads[0].id, creative.data.id);

  // The key is locked to its domain.
  for (const origin of ['https://evil.com', 'https://notxyz.com', 'http://localhost:3000']) {
    assert.equal((await call('GET', `/embed/${key}`, null, from(origin))).status, 403);
  }

  // Views and clicks are counted; the redirect goes to the stored link.
  const seen = `/embed/${key}/seen?slot=header-banner&ad=${creative.data.id}`;
  assert.equal((await call('POST', seen, null, from('https://xyz.com'))).status, 204);
  await call('POST', seen, null, from('https://xyz.com'));
  await call('POST', seen, null, from('https://evil.com'));
  const click = await call('GET', `/embed/${key}/header-banner/go/${creative.data.id}`, null, { as: null });
  assert.equal(click.status, 302);
  assert.equal(click.headers.get('location'), ad.clickUrl);
  const overview = await call('GET', '/api/admin/placements');
  assert.deepEqual(
    [overview.data.creatives[0].views, overview.data.creatives[0].clicks], [2, 1],
  );

  // Ad pages are sandboxed and only frameable by the registered domain.
  const page = await call('GET', `/embed/${key}/header-banner`, null, { as: null });
  const csp = page.headers.get('content-security-policy');
  assert.match(csp, /^sandbox /);
  assert.doesNotMatch(csp, /allow-same-origin/);
  assert.match(csp, /https:\/\/xyz\.com/);
  assert.match(page.data, /cdn\.example\.com\/a\.png/);

  // Switching an ad off, or scheduling it for later, stops it being served.
  const url = `/api/admin/placements/creatives/${creative.data.id}`;
  for (const change of [{ isActive: false }, { startsAt: '2999-01-01' }, { endsAt: '2001-01-01' }]) {
    assert.equal((await call('PUT', url, { ...ad, ...change })).status, 200);
    const off = await call('GET', `/embed/${key}`, null, from('https://xyz.com'));
    assert.equal(off.data.slots[0].ads.length, 0);
  }

  // A new key disables the old one.
  await call('POST', `/api/admin/placements/sites/${site.data.id}/new-key`);
  assert.equal((await call('GET', `/embed/${key}`, null, from('https://xyz.com'))).status, 404);
});

test('a new website has ad places for PC, tablet and mobile', async () => {
  const { data: site } = await call('POST', '/api/admin/placements/sites', { name: 'Places', kind: 'website', domain: 'places.com' });
  const read = async () => (await call('GET', '/api/admin/placements')).data.sites.find((item) => item.id === site.id);
  const visitor = { as: null, headers: { Origin: 'https://places.com' } };
  const served = async (query = '') => (await call('GET', `/embed/${site.siteKey}${query}`, null, visitor)).data;
  const slotOf = (from, place, device) => from.slots.find((slot) => slot.place === place && slot.device === device);

  const start = await read();
  assert.equal(start.slots.length, AD_PLACES.length * 3);
  assert.equal((await served()).slots.length, 0); // empty places are not sent to visitors

  // Each device has its own ad. Saving again replaces it, and empty code removes it.
  const save = (slot, body) => call('PUT', `/api/admin/placements/slots/${slot.id}/ad`, { kind: 'code', width: 300, height: 250, ...body });
  const [pc, mobile] = [slotOf(start, 'top', 'desktop'), slotOf(start, 'top', 'mobile')];
  assert.equal((await save(pc, { code: '<b>old</b>' })).status, 200);
  assert.equal((await save(pc, { code: '<b>pc</b>', width: 970 })).status, 200);
  assert.equal((await save(mobile, { code: '<ins class="adsbygoogle"></ins>' })).status, 200);
  const { slots } = await served();
  const summary = slots.map((slot) => [slot.place, slot.device, slot.width, slot.ads.length, slot.ads[0].code, slot.ads[0].renderMode]);
  assert.deepEqual(summary.sort(), [
    ['top', 'desktop', 970, 1, '<b>pc</b>', 'iframe'],
    ['top', 'mobile', 300, 1, '<ins class="adsbygoogle"></ins>', 'direct'],
  ]);
  assert.equal((await call('GET', '/api/admin/placements')).data.creatives.some((ad) => ad.code === '<b>pc</b>'), false);
  await save(mobile, { code: ' ' });
  assert.equal((await served()).slots.length, 1);
  assert.equal((await save(slotOf(start, 'whole-page', 'mobile'), { kind: 'image', mediaUrl: 'https://a.com/a.png' })).status, 400);

  // Looking for places needs the token of an admin.
  const report = (token, places) => call('POST', `/embed/${site.siteKey}/found?token=${token}&places=${places}`, null, visitor);
  assert.equal((await report('', 'top')).status, 403);
  const { data: scan } = await call('POST', `/api/admin/placements/sites/${site.id}/scan`);
  const token = scan.url.match(/^https:\/\/places\.com\/#vitenest-scan=(\w+)$/)[1];
  assert.equal((await report('0'.repeat(32), 'top')).status, 403);
  assert.equal((await served(`?scan=${token}`)).slots.length, AD_PLACES.length * 3);
  assert.equal((await served('?scan=wrong')).scan, false);
  assert.equal((await report(token, 'top,my-box,<b>')).status, 200);
  await report(token, 'footer,my-box');
  const found = await read();
  assert.deepEqual(found.found, ['top', 'my-box', 'footer']);
  assert.deepEqual(found.slots.filter((slot) => slot.place === 'my-box').map((slot) => [slot.name, slot.device, slot.placement]).sort(),
    [['My box', 'desktop', 'manual'], ['My box', 'mobile', 'manual'], ['My box', 'tablet', 'manual']]);
  await db.query("UPDATE ad_sites SET scan_until = NOW() - INTERVAL '1 minute' WHERE id = $1", [site.id]);
  assert.equal((await report(token, 'top')).status, 403);

  // Own places get a free key and can be deleted. Starting again does not add anything twice.
  const added = await call('POST', `/api/admin/placements/sites/${site.id}/places`, { name: 'My box', placement: 'manual' });
  assert.equal(added.data.place, 'my-box-2');
  await call('DELETE', `/api/admin/placements/sites/${site.id}/places/my-box`);
  await migrate(db);
  assert.equal((await read()).slots.length, AD_PLACES.length * 3 + 3);
});

test('universal ads take over places and give them back', async () => {
  const add = async (name) => (await call('POST', '/api/admin/placements/sites', { name, kind: 'website', domain: `${name}.com` })).data;
  const [one, two, other] = [await add('uni-one'), await add('uni-two'), await add('uni-other')];
  const overview = async () => (await call('GET', '/api/admin/placements')).data;
  const served = async (site) => (await call('GET', `/embed/${site.siteKey}`, null, { as: null, headers: { Origin: `https://${site.domain}` } })).data.slots
    .map((slot) => [slot.key, slot.width, slot.ads[0].code || slot.ads[0].mediaUrl, slot.ads[0].renderMode]).sort();

  // Website one has its own ad in two places: 728 x 90 and 336 x 280.
  const slots = (await overview()).sites.find((site) => site.id === one.id).slots;
  for (const key of ['top-desktop', 'in-text-desktop']) {
    const slot = slots.find((item) => item.slotKey === key);
    await call('PUT', `/api/admin/placements/slots/${slot.id}/ad`, { kind: 'code', code: 'own', width: slot.width, height: slot.height });
  }
  const before = await served(one);
  assert.deepEqual(before, [['in-text-desktop', 336, 'own', 'iframe'], ['top-desktop', 728, 'own', 'iframe']]);

  const ad = {
    name: 'Summer', kind: 'image', mediaUrl: 'https://cdn.example.com/u.png', clickUrl: 'https://buyer.example.com/u',
    match: 'size', width: 728, height: 90, fillEmpty: false, siteIds: [one.id, two.id],
  };
  const path = '/api/admin/placements/universal';
  for (const wrong of [{ siteIds: [] }, { name: '' }, { mediaUrl: 'javascript:alert(1)' }, { match: 'places' }, { match: 'places', places: ['whole-page'], devices: ['mobile'] }]) {
    assert.equal((await call('POST', path, { ...ad, ...wrong })).status, 400);
  }
  const { data: created, status } = await call('POST', path, ad);
  assert.equal(status, 201);

  // Only places of this size that have an ad.
  assert.deepEqual(await served(one), [['in-text-desktop', 336, 'own', 'iframe'], ['top-desktop', 728, ad.mediaUrl, 'iframe']]);
  assert.deepEqual(await served(two), []);

  // Its views and clicks are its own.
  const visitor = { as: null, headers: { Origin: 'https://uni-one.com' } };
  await call('POST', `/embed/${one.siteKey}/seen?slot=top-desktop&ad=${created.id}`, null, visitor);
  const click = await call('GET', `/embed/${one.siteKey}/top-desktop/go/${created.id}`, null, { as: null });
  assert.equal(click.headers.get('location'), ad.clickUrl);
  assert.equal((await call('GET', `/embed/${other.siteKey}/top-desktop/go/${created.id}`, null, { as: null })).status, 404);
  const now = await overview();
  const listed = now.universal.find((item) => item.id === created.id);
  assert.deepEqual([listed.views, listed.clicks, listed.siteIds.length, listed.width], [1, 1, 2, 728]);
  assert.equal(now.sites.find((site) => site.id === one.id).slots.find((slot) => slot.slotKey === 'top-desktop').views, 0);
  assert.equal(now.creatives.some((item) => item.id === created.id), false);

  // Empty places of this size too. Websites that were not chosen never change.
  await call('PUT', `${path}/${created.id}`, { ...ad, fillEmpty: true });
  assert.equal((await served(two)).length, 8);
  assert.deepEqual(await served(other), []);

  // Chosen places get the size of the ad. Code for the whole page runs in the page.
  await call('PUT', `${path}/${created.id}`, {
    ...ad, kind: 'code', code: 'uni', match: 'places', places: ['sidebar', 'whole-page'], devices: ['mobile'], width: 500, height: 200,
  });
  assert.deepEqual(await served(two), [['sidebar-mobile', 500, 'uni', 'iframe'], ['whole-page-mobile', null, 'uni', 'direct']]);

  // Paused or deleted, each website shows its own ads again.
  await call('PUT', `${path}/${created.id}/running`, { isActive: false });
  assert.deepEqual(await served(one), before);
  await call('PUT', `${path}/${created.id}/running`, { isActive: true });
  assert.equal((await served(one)).length, 4);
  await call('DELETE', `/api/admin/placements/creatives/${created.id}`);
  assert.deepEqual(await served(one), before);
  assert.deepEqual(await served(two), []);
});

test('ad sizes are read from the code', () => {
  assert.deepEqual(sizeInCode("atOptions = { 'key' : 'x', 'format' : 'iframe', 'height' : 90, 'width' : 728, 'params' : {} };"), [728, 90]);
  assert.deepEqual(sizeInCode('<ins class="adsbygoogle" style="display:inline-block;width:300px;height:250px"></ins>'), [300, 250]);
  assert.deepEqual(sizeInCode('<ins class="adsbygoogle" data-ad-format="auto"></ins>'), [null, null]);
  assert.deepEqual(sizeInCode('<iframe width="320" height="50"></iframe>'), [320, 50]);
  assert.equal(sizeInCode('<img style="max-width:100%;height:auto">'), null);
  assert.equal(needsPage('whole-page', ''), true);
  assert.equal(needsPage('top', 'atOptions'), false);
});

test('changing ADMIN_PASSWORD signs out old sessions', async () => {
  await syncBuiltinAdmin(db, config);
  assert.equal((await call('GET', '/api/admin/me')).status, 200);
  await syncBuiltinAdmin(db, { ...config, adminPassword: 'a-brand-new-password' });
  assert.equal((await call('GET', '/api/admin/me')).status, 401);
  assert.equal((await login('admin', PASSWORD)).status, 401);
});

test('login is rate limited', async () => {
  let last;
  for (let i = 0; i < 11; i++) last = await login('admin', 'wrong');
  assert.equal(last.status, 429);
});

test('helpers', () => {
  assert.equal(detectType(Buffer.from('<svg onload="alert(1)"></svg>')), null);
  assert.equal(detectType(Buffer.from('\x89PNG\r\n\x1a\n0000', 'latin1')).ext, 'png');
  assert.equal(detectType(Buffer.from('\0\0\0\x20ftypisom0000', 'latin1')).ext, 'mp4');
  assert.equal(youtubeId('https://www.youtube.com/watch?v=dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(youtubeId('https://example.com/v.mp4'), undefined);
  assert.equal(hostAllowed({ kind: 'app' }, null), true);
  const ads = [{ id: 'a', weight: 1 }, { id: 'b', weight: 3 }];
  assert.equal(pickWeighted(ads, 0.2).id, 'a');
  assert.equal(pickWeighted(ads, 0.3).id, 'b');
});

test('the website and the admin panel are separate, small downloads', async () => {
  const get = (path) => call('GET', path, null, { as: null });
  const website = (await get('/')).data;
  const admin = (await get('/admin')).data;
  assert.match(website, /assets\/website-/);
  assert.doesNotMatch(website, /assets\/admin-/);
  assert.match(admin, /assets\/admin-/);
  assert.doesNotMatch(admin, /assets\/website-/);
  assert.equal((await get('/admin/index.html')).headers.get('location'), '/admin');

  // Pages carry the shapes of their icons, and files are sent compressed.
  const { site } = JSON.parse(/id="site-data">(.*?)<\/script>/.exec(website)[1]);
  assert.match(site.icons.Globe, /^<(path|circle)/);
  const script = /assets\/website-[^"]+\.js/.exec(website)[0];
  assert.ok((await get(`/${script}`)).headers.get('content-encoding'));
});
