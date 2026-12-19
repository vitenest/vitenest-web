/**
 * Public side of the ad manager: what other websites and apps load.
 *
 *   GET  /embed.js                       the script websites paste in
 *   GET  /embed/:siteKey                 slots and ads as JSON (script and native apps)
 *   GET  /embed/:siteKey/:slotKey        one slot as a page (iframe or app WebView)
 *   GET  /embed/:siteKey/:slotKey/go/:ad counts a click, then opens the advertiser's link
 *   POST /embed/:siteKey/seen            counts a view
 *   POST /embed/:siteKey/found           which ad places a page has, while an admin looks for them
 */
import path from 'node:path';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { addPlace } from '../db.js';
import { HttpError } from '../validate.js';

const LOADER = path.join(import.meta.dirname, '..', 'embed-loader.js');
const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]'];

const MAX_FOUND_PLACES = 20; // own places added from tags on the website

const ACTIVE_AD = `a.is_active
  AND (a.starts_at IS NULL OR a.starts_at <= NOW())
  AND (a.ends_at IS NULL OR a.ends_at > NOW())`;

function hostOf(req) {
  const source = req.get('Origin') || req.get('Referer');
  if (!source || source === 'null') return null;
  try {
    return new URL(source).hostname;
  } catch {
    return null;
  }
}

/** Websites may only use their key on their own domain (and its subdomains). */
export function hostAllowed(site, host) {
  if (site.kind === 'app') return true;
  if (!host) return false;
  if (LOCAL_HOSTS.includes(host)) return site.allow_localhost;
  return host === site.domain || host.endsWith(`.${site.domain}`);
}

/** Only true for the half hour after an admin clicked "Find ad places". */
const isScan = (site, token) => Boolean(site.scan_token) && token === site.scan_token && new Date(site.scan_until) > new Date();

export function pickWeighted(ads, random = Math.random()) {
  let point = random * ads.reduce((sum, ad) => sum + ad.weight, 0);
  for (const ad of ads) {
    point -= ad.weight;
    if (point < 0) return ad;
  }
  return ads[0];
}

const escapeHtml = (value) =>
  value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function youtubeId(url) {
  return url.match(/^https?:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/)?.[1];
}

function adHtml(ad, clickPath) {
  if (ad.kind === 'code') return ad.code;
  const src = escapeHtml(ad.media_url);
  const alt = escapeHtml(ad.alt_text);
  const youtube = ad.kind === 'video' && youtubeId(ad.media_url);
  let media = `<img src="${src}" alt="${alt}">`;
  if (youtube) {
    media = `<iframe src="https://www.youtube-nocookie.com/embed/${youtube}?autoplay=1&amp;mute=1&amp;playsinline=1" title="${alt || 'Video ad'}" allow="autoplay; encrypted-media; fullscreen"></iframe>`;
  } else if (ad.kind === 'video') {
    media = `<video src="${src}" aria-label="${alt || 'Video ad'}" muted autoplay loop playsinline></video>`;
  }
  return ad.click_url && !youtube
    ? `<a href="${escapeHtml(clickPath)}" target="_blank" rel="noopener sponsored nofollow">${media}</a>`
    : media;
}

export function embedRoutes(db) {
  const router = Router();

  async function activeSite(key) {
    const { rows } = await db.query('SELECT * FROM ad_sites WHERE site_key = $1 AND is_active', [key]);
    if (!rows[0]) throw new HttpError(404, 'Unknown or paused site key');
    return rows[0];
  }

  /** Counts only if the ad really is assigned to that slot on that site. */
  function count(column, siteKey, slotKey, adId) {
    return db.query(
      `INSERT INTO ad_stats (ad_id, slot_id, ${column})
       SELECT p.ad_id, p.slot_id, 1
       FROM ad_placements p
       JOIN ad_slots s ON s.id = p.slot_id
       JOIN ad_sites w ON w.id = s.site_id
       WHERE w.site_key = $1 AND s.slot_key = $2 AND p.ad_id = $3 AND w.is_active
       ON CONFLICT (ad_id, slot_id, day) DO UPDATE SET ${column} = ad_stats.${column} + 1`,
      [siteKey, slotKey, adId],
    );
  }

  router.get('/embed.js', (req, res) => {
    res.set({
      'Cache-Control': 'public, max-age=300',
      'Cross-Origin-Resource-Policy': 'cross-origin',
      'Access-Control-Allow-Origin': '*',
    });
    res.sendFile(LOADER, { cacheControl: false });
  });

  router.get('/embed/:siteKey', async (req, res) => {
    const site = await activeSite(req.params.siteKey);
    res.vary('Origin');
    const origin = req.get('Origin');
    if (!hostAllowed(site, hostOf(req))) {
      // Readable by the browser, so the loader can say why nothing shows.
      if (origin) res.set('Access-Control-Allow-Origin', origin);
      throw new HttpError(403, `This key only works on ${site.domain}`);
    }
    if (origin) res.set('Access-Control-Allow-Origin', origin);
    res.set({ 'Cache-Control': 'private, max-age=60', 'Cross-Origin-Resource-Policy': 'cross-origin' });

    const [slots, ads] = await Promise.all([
      db.query('SELECT * FROM ad_slots WHERE site_id = $1 AND is_active ORDER BY created_at', [site.id]),
      db.query(
        `SELECT a.*, p.slot_id FROM ad_creatives a
         JOIN ad_placements p ON p.ad_id = a.id
         JOIN ad_slots s ON s.id = p.slot_id
         WHERE s.site_id = $1 AND ${ACTIVE_AD}`,
        [site.id],
      ),
    ]);
    const scan = isScan(site, req.query.scan);
    const filled = new Set(ads.rows.map((ad) => ad.slot_id));
    res.json({
      scan,
      slots: slots.rows.filter((slot) => scan || !slot.place || filled.has(slot.id)).map((slot) => ({
        key: slot.slot_key,
        place: slot.place,
        name: scan ? slot.name : undefined,
        width: slot.width,
        height: slot.height,
        placement: slot.placement,
        selector: slot.selector,
        position: slot.position,
        device: slot.device,
        ads: ads.rows.filter((ad) => ad.slot_id === slot.id).map((ad) => ({
          id: ad.id,
          kind: ad.kind,
          weight: ad.weight,
          code: ad.code,
          renderMode: ad.render_mode,
          mediaUrl: ad.media_url,
          youtubeId: (ad.kind === 'video' && youtubeId(ad.media_url)) || undefined,
          hasLink: Boolean(ad.click_url),
          alt: ad.alt_text,
        })),
      })),
    });
  });

  const seenLimiter = rateLimit({ windowMs: 60_000, limit: 120 });
  router.post('/embed/:siteKey/seen', seenLimiter, async (req, res) => {
    const { slot, ad } = req.query;
    const site = await activeSite(req.params.siteKey);
    if (hostAllowed(site, hostOf(req)) && typeof slot === 'string' && typeof ad === 'string') {
      await count('views', site.site_key, slot, ad);
    }
    res.set({ 'Access-Control-Allow-Origin': '*', 'Cross-Origin-Resource-Policy': 'cross-origin' }).status(204).end();
  });

  router.post('/embed/:siteKey/found', seenLimiter, async (req, res) => {
    res.set({ 'Access-Control-Allow-Origin': '*', 'Cross-Origin-Resource-Policy': 'cross-origin' });
    const site = await activeSite(req.params.siteKey);
    if (!isScan(site, req.query.token)) throw new HttpError(403, 'Click “Find ad places” in the ad manager again');
    const names = String(req.query.places ?? '').split(',').filter((name) => /^[\w-]{1,60}$/.test(name)).slice(0, 50);

    // A tag on the website that is not known yet becomes a new place.
    const { rows } = await db.query('SELECT place, slot_key, placement FROM ad_slots WHERE site_id = $1', [site.id]);
    const known = new Set(rows.flatMap((row) => [row.place, row.slot_key]));
    let room = MAX_FOUND_PLACES - new Set(rows.filter((row) => row.place && row.placement === 'manual').map((row) => row.place)).size;
    for (const key of names) {
      if (known.has(key) || room-- <= 0) continue;
      const name = key.replace(/[-_]+/g, ' ').trim() || key;
      await addPlace(db, site.id, { key, name: name[0].toUpperCase() + name.slice(1), placement: 'manual' });
    }
    await db.query('UPDATE ad_sites SET found = $2 WHERE id = $1', [site.id, JSON.stringify([...new Set([...site.found, ...names])])]);
    res.json({ success: true });
  });

  const clickLimiter = rateLimit({ windowMs: 60_000, limit: 60 });
  router.get('/embed/:siteKey/:slotKey/go/:adId', clickLimiter, async (req, res) => {
    const { siteKey, slotKey, adId } = req.params;
    // The destination comes from the database, never from the request, so this is not an open redirect.
    const { rows } = await db.query(
      `SELECT a.click_url FROM ad_creatives a
       JOIN ad_placements p ON p.ad_id = a.id
       JOIN ad_slots s ON s.id = p.slot_id
       JOIN ad_sites w ON w.id = s.site_id
       WHERE w.site_key = $1 AND s.slot_key = $2 AND a.id = $3 AND a.click_url <> ''`,
      [siteKey, slotKey, adId],
    );
    if (!rows[0]) throw new HttpError(404, 'This ad is no longer available');
    await count('clicks', siteKey, slotKey, adId);
    res.set('Cache-Control', 'no-store').redirect(302, rows[0].click_url);
  });

  router.get('/embed/:siteKey/:slotKey', async (req, res) => {
    const site = await activeSite(req.params.siteKey);
    const { rows } = await db.query(
      `SELECT a.* FROM ad_creatives a
       JOIN ad_placements p ON p.ad_id = a.id
       JOIN ad_slots s ON s.id = p.slot_id
       WHERE s.site_id = $1 AND s.slot_key = $2 AND s.is_active AND ${ACTIVE_AD}`,
      [site.id, req.params.slotKey],
    );
    const ad = rows.length ? pickWeighted(rows) : null;
    if (ad) await count('views', site.site_key, req.params.slotKey, ad.id);

    const local = site.allow_localhost ? ' http://localhost:* http://127.0.0.1:*' : '';
    const ancestors = site.kind === 'app'
      ? '*'
      : `'self' https://${site.domain} https://*.${site.domain} http://${site.domain} http://*.${site.domain}${local}`;
    res.removeHeader('X-Frame-Options');
    res.set({
      // "sandbox" without allow-same-origin gives ad code its own empty origin,
      // so it can never reach ViteNest cookies or the admin API.
      'Content-Security-Policy': `sandbox allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox allow-top-navigation-by-user-activation; frame-ancestors ${ancestors}`,
      'Cross-Origin-Resource-Policy': 'cross-origin',
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex',
    });
    const clickPath = ad ? `/embed/${site.site_key}/${req.params.slotKey}/go/${ad.id}` : '';
    res.type('html').send(`<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>html,body{margin:0;height:100%;overflow:hidden}body{display:flex;align-items:center;justify-content:center}
body>a{display:contents}img,video{display:block;max-width:100%;max-height:100%}iframe{border:0;max-width:100%}
iframe[src*="youtube-nocookie"]{width:100%;height:100%}</style></head>
<body>${ad ? adHtml(ad, clickPath) : ''}</body></html>`);
  });

  return router;
}
