import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import jwt from 'jsonwebtoken';
import { createApp } from '../server/app.js';
import { syncBuiltinAdmin } from '../server/auth.js';
import { loadConfig } from '../server/config.js';
import { connect, embeddedPostgres, migrate } from '../server/db.js';
import { detectType } from '../server/storage.js';
import { addStarterTools } from '../server/starter.js';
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

test('contact messages are stored, bots are dropped', async () => {
  const message = { kind: 'contact', name: 'Visitor', email: 'visitor@example.com', body: 'Hello' };
  assert.equal((await call('POST', '/api/messages', message, { as: null })).status, 201);
  assert.equal((await call('POST', '/api/messages', { ...message, company: 'spam' }, { as: null })).status, 201);
  assert.equal((await call('POST', '/api/messages', { ...message, email: 'nope' }, { as: null })).status, 400);
  assert.equal((await call('GET', '/api/admin/messages')).data.length, 1);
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
