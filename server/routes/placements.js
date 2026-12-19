/**
 * Admin side of the ad manager. Paths say "placements" and "creatives" rather
 * than "ads" because ad blockers block URLs containing /ads/, which would break
 * the admin panel for anyone using one.
 */
import crypto from 'node:crypto';
import { Router } from 'express';
import { AD_DEVICES, AD_PLACES, needsPage } from '../../shared/places.js';
import { addPlace, addStandardPlaces } from '../db.js';
import { receiveMedia } from '../storage.js';
import { HttpError, bad, dateOrNull, domainName, httpUrl, integer, oneOf, slugify, text } from '../validate.js';

const SCAN_MINUTES = 30;
const newSiteKey = () => `vn_${crypto.randomBytes(12).toString('hex')}`;

const toSite = (row) => ({
  id: row.id,
  name: row.name,
  kind: row.kind,
  domain: row.domain,
  siteKey: row.site_key,
  allowLocalhost: row.allow_localhost,
  isActive: row.is_active,
  found: row.found, // keys of the places seen on the website
  createdAt: row.created_at,
});

const toSlot = (row) => ({
  id: row.id,
  siteId: row.site_id,
  place: row.place,
  name: row.name,
  slotKey: row.slot_key,
  width: row.width,
  height: row.height,
  placement: row.placement,
  selector: row.selector,
  position: row.position,
  device: row.device,
  isActive: row.is_active,
});

const toCreative = (row) => ({
  id: row.id,
  name: row.name,
  kind: row.kind,
  code: row.code,
  renderMode: row.render_mode,
  mediaUrl: row.media_url,
  clickUrl: row.click_url,
  altText: row.alt_text,
  weight: row.weight,
  isActive: row.is_active,
  startsAt: row.starts_at,
  endsAt: row.ends_at,
  createdAt: row.created_at,
});

function readSite(body) {
  const kind = oneOf(body.kind, ['website', 'app'], 'Type');
  return {
    name: text(body.name, 'Name', { required: true, max: 120 }),
    kind,
    domain: kind === 'website' ? domainName(body.domain) : text(body.domain, 'Package name'),
    allow_localhost: Boolean(body.allowLocalhost),
    is_active: body.isActive !== false,
  };
}

function readSlot(body) {
  const placement = oneOf(body.placement, ['manual', 'selector', 'sticky_top', 'sticky_bottom'], 'Placement');
  return {
    name: text(body.name, 'Slot name', { required: true, max: 80 }),
    width: integer(body.width, 'Width', { min: 1, max: 4000, fallback: null }),
    height: integer(body.height, 'Height', { min: 1, max: 4000, fallback: null }),
    placement,
    selector: text(body.selector, 'CSS selector', { max: 300, required: placement === 'selector' }),
    position: oneOf(body.position || 'append', ['before', 'prepend', 'append', 'after'], 'Position'),
    device: oneOf(body.device || 'all', ['all', 'desktop', 'mobile'], 'Device'),
    is_active: body.isActive !== false,
  };
}

function readCreative(body) {
  const kind = oneOf(body.kind, ['code', 'image', 'video'], 'Ad type');
  const startsAt = dateOrNull(body.startsAt, 'Start date');
  const endsAt = dateOrNull(body.endsAt, 'End date');
  if (startsAt && endsAt && endsAt <= startsAt) throw bad('End date must be after the start date');
  const isCode = kind === 'code';
  return {
    name: text(body.name, 'Ad name', { required: true, max: 120 }),
    kind,
    code: isCode ? text(body.code, 'Ad code', { required: true, max: 50_000 }) : '',
    render_mode: oneOf(body.renderMode || 'iframe', ['iframe', 'direct'], 'Load method'),
    media_url: isCode ? '' : httpUrl(body.mediaUrl, kind === 'image' ? 'Image' : 'Video', { required: true }),
    click_url: isCode ? '' : httpUrl(body.clickUrl, 'Click link'),
    alt_text: text(body.altText, 'Description'),
    weight: integer(body.weight, 'Weight', { min: 1, max: 100, fallback: 1 }),
    is_active: body.isActive !== false,
    starts_at: startsAt,
    ends_at: endsAt,
  };
}

const chosenFrom = (allowed, value) => allowed.filter((key) => Array.isArray(value) && value.includes(key));

/** The ad of a universal campaign with its target: which slots it takes over. */
function readUniversal(body) {
  const creative = readCreative({ ...body, renderMode: 'iframe', weight: 1, startsAt: null, endsAt: null });
  const match = oneOf(body.match, ['size', 'places'], 'Where it shows');
  const places = match === 'places' ? chosenFrom(AD_PLACES.map(({ key }) => key), body.places) : [];
  const devices = match === 'places' ? chosenFrom(AD_DEVICES.map(([key]) => key), body.devices) : [];
  if (match === 'places' && !places.length) throw bad('Choose at least one place');
  if (match === 'places' && !devices.length) throw bad('Choose at least one device');
  if (places.includes('whole-page') && creative.kind !== 'code') throw bad('The place “Whole page” only takes ad code');
  const target = {
    match, places, devices,
    width: integer(body.width, 'Width', { min: 1, max: 4000, fallback: null }),
    height: integer(body.height, 'Height', { min: 1, max: 4000, fallback: null }),
    fillEmpty: body.fillEmpty !== false,
  };
  return { ...creative, target: JSON.stringify(target) };
}

async function assignSites(tx, adId, siteIds) {
  if (!Array.isArray(siteIds) || !siteIds.length || siteIds.some((id) => typeof id !== 'string')) throw bad('Choose at least one website');
  await tx.query('DELETE FROM ad_universal_sites WHERE ad_id = $1', [adId]);
  for (const siteId of new Set(siteIds)) {
    await tx.query('INSERT INTO ad_universal_sites (ad_id, site_id) SELECT $1, id FROM ad_sites WHERE id = $2', [adId, siteId]);
  }
}

async function insert(db, table, values) {
  const columns = Object.keys(values);
  const { rows } = await db.query(
    `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING *`,
    Object.values(values),
  );
  return rows[0];
}

async function update(db, table, id, values) {
  const { rows } = await db.query(
    `UPDATE ${table} SET ${Object.keys(values).map((c, i) => `${c} = $${i + 2}`).join(', ')} WHERE id = $1 RETURNING *`,
    [id, ...Object.values(values)],
  );
  if (!rows[0]) throw new HttpError(404, 'Not found. It may have been deleted.');
  return rows[0];
}

async function assignSlots(tx, adId, slotIds) {
  if (!Array.isArray(slotIds) || slotIds.some((id) => typeof id !== 'string')) throw bad('Choose where the ad shows');
  await tx.query('DELETE FROM ad_placements WHERE ad_id = $1', [adId]);
  for (const slotId of new Set(slotIds)) {
    await tx.query(
      'INSERT INTO ad_placements (ad_id, slot_id) SELECT $1, id FROM ad_slots WHERE id = $2',
      [adId, slotId],
    );
  }
}

export function adminPlacements(db, storage) {
  const router = Router();

  // Everything the ad manager screen needs, with totals for the last 30 days.
  router.get('/', async (req, res) => {
    const [sites, slots, creatives, placements, universalSites, stats] = await Promise.all([
      db.query('SELECT * FROM ad_sites ORDER BY created_at'),
      db.query('SELECT * FROM ad_slots ORDER BY created_at'),
      db.query('SELECT * FROM ad_creatives ORDER BY created_at DESC'),
      db.query('SELECT ad_id, slot_id FROM ad_placements'),
      db.query('SELECT ad_id, site_id FROM ad_universal_sites'),
      db.query(
        `SELECT ad_id, slot_id, SUM(views)::int AS views, SUM(clicks)::int AS clicks
         FROM ad_stats WHERE day > CURRENT_DATE - 30 GROUP BY ad_id, slot_id`,
      ),
    ]);
    const totals = (column, id) => {
      const total = { views: 0, clicks: 0 };
      for (const row of stats.rows) {
        if (row[column] !== id) continue;
        total.views += row.views;
        total.clicks += row.clicks;
      }
      return total;
    };
    res.json({
      sites: sites.rows.map((site) => ({
        ...toSite(site),
        slots: slots.rows
          .filter((slot) => slot.site_id === site.id)
          .map((slot) => {
            const own = creatives.rows.find((ad) => ad.own_slot === slot.id);
            // The numbers of a universal ad in this slot do not belong to the slot's own ad.
            return { ...toSlot(slot), ad: own ? toCreative(own) : null, ...(own ? totals('ad_id', own.id) : totals('slot_id', slot.id)) };
          }),
      })),
      creatives: creatives.rows.filter((ad) => !ad.own_slot && !ad.target).map((ad) => ({
        ...toCreative(ad),
        slotIds: placements.rows.filter((p) => p.ad_id === ad.id).map((p) => p.slot_id),
        ...totals('ad_id', ad.id),
      })),
      universal: creatives.rows.filter((ad) => ad.target).map((ad) => ({
        ...toCreative(ad),
        ...ad.target,
        siteIds: universalSites.rows.filter((row) => row.ad_id === ad.id).map((row) => row.site_id),
        ...totals('ad_id', ad.id),
      })),
    });
  });

  router.post('/sites', async (req, res) => {
    const site = { id: crypto.randomUUID(), site_key: newSiteKey(), ...readSite(req.body) };
    const row = await insert(db, 'ad_sites', site);
    await addStandardPlaces(db);
    res.status(201).json(toSite(row));
  });

  router.put('/sites/:id', async (req, res) => {
    const row = await update(db, 'ad_sites', req.params.id, readSite(req.body));
    await addStandardPlaces(db); // an app may have become a website
    res.json(toSite(row));
  });

  router.post('/sites/:id/new-key', async (req, res) => {
    res.json(toSite(await update(db, 'ad_sites', req.params.id, { site_key: newSiteKey() })));
  });

  router.delete('/sites/:id', async (req, res) => {
    await db.query('DELETE FROM ad_sites WHERE id = $1', [req.params.id]);
    res.json({ success: true });
  });

  // Opens the website with a token. The script there then reports which places the page has.
  router.post('/sites/:id/scan', async (req, res) => {
    const token = crypto.randomBytes(16).toString('hex');
    const { rows } = await db.query(
      `UPDATE ad_sites SET scan_token = $2, scan_until = NOW() + INTERVAL '${SCAN_MINUTES} minutes', found = '[]'
       WHERE id = $1 AND kind = 'website' RETURNING *`,
      [req.params.id, token],
    );
    if (!rows[0]) throw new HttpError(404, 'Website not found');
    if (!rows[0].is_active) throw bad('Turn on “Show ads” for this website first');
    res.json({ url: `https://${rows[0].domain}/#vitenest-scan=${token}` });
  });

  router.post('/sites/:id/places', async (req, res) => {
    const name = text(req.body.name, 'Name', { required: true, max: 80 });
    const placement = oneOf(req.body.placement, ['manual', 'selector'], 'Where it shows');
    const selector = text(req.body.selector, 'Page element', { max: 300, required: placement === 'selector' });
    const position = oneOf(req.body.position || 'after', ['before', 'prepend', 'append', 'after'], 'Position');
    const site = await db.query("SELECT 1 FROM ad_sites WHERE id = $1 AND kind = 'website'", [req.params.id]);
    if (!site.rows[0]) throw new HttpError(404, 'Website not found');

    const { rows } = await db.query('SELECT place, slot_key FROM ad_slots WHERE site_id = $1', [req.params.id]);
    const taken = new Set(rows.flatMap((row) => [row.place, row.slot_key]));
    const base = slugify(name) || 'place';
    let key = base;
    for (let n = 2; taken.has(key) || taken.has(`${key}-desktop`); n++) key = `${base}-${n}`;
    await db.tx((tx) => addPlace(tx, req.params.id, { key, name, placement, selector, position }));
    res.status(201).json({ place: key });
  });

  router.delete('/sites/:id/places/:place', async (req, res) => {
    await db.query("DELETE FROM ad_slots WHERE site_id = $1 AND place = $2 AND place <> ''", [req.params.id, req.params.place]);
    res.json({ success: true });
  });

  // The ad of one place on one device. Without code or media the place becomes empty.
  router.put('/slots/:id/ad', async (req, res) => {
    const { rows: [slot] } = await db.query("SELECT * FROM ad_slots WHERE id = $1 AND place <> ''", [req.params.id]);
    if (!slot) throw new HttpError(404, 'This ad place no longer exists');
    const { body } = req;
    const size = {
      width: integer(body.width, 'Width', { min: 1, max: 4000, fallback: null }),
      height: integer(body.height, 'Height', { min: 1, max: 4000, fallback: null }),
    };
    if (slot.place === 'whole-page' && body.kind !== 'code') throw bad('This place only takes ad code');
    const content = body.kind === 'code' ? body.code : body.mediaUrl;
    const isEmpty = typeof content !== 'string' || !content.trim();
    const ad = isEmpty ? null : {
      ...readCreative({
        ...body,
        name: `${slot.name}, ${slot.device}`,
        renderMode: needsPage(slot.place, body.code ?? '') ? 'direct' : 'iframe',
        weight: 1, startsAt: null, endsAt: null,
      }),
      own_slot: slot.id,
    };

    await db.tx(async (tx) => {
      await update(tx, 'ad_slots', slot.id, size);
      const { rows: [old] } = await tx.query('SELECT id FROM ad_creatives WHERE own_slot = $1', [slot.id]);
      if (!ad) return tx.query('DELETE FROM ad_creatives WHERE own_slot = $1', [slot.id]);
      if (old) return update(tx, 'ad_creatives', old.id, ad);
      const created = await insert(tx, 'ad_creatives', { id: crypto.randomUUID(), ...ad });
      return assignSlots(tx, created.id, [slot.id]);
    });
    res.json({ success: true });
  });

  router.post('/sites/:id/slots', async (req, res) => {
    const slot = readSlot(req.body);
    const site = await db.query('SELECT 1 FROM ad_sites WHERE id = $1', [req.params.id]);
    if (!site.rows[0]) throw new HttpError(404, 'Website not found');

    const taken = await db.query('SELECT slot_key FROM ad_slots WHERE site_id = $1', [req.params.id]);
    const keys = new Set(taken.rows.map((row) => row.slot_key));
    const base = slugify(slot.name) || 'slot';
    let slotKey = base;
    for (let n = 2; keys.has(slotKey); n++) slotKey = `${base}-${n}`;

    const row = await insert(db, 'ad_slots', {
      id: crypto.randomUUID(), site_id: req.params.id, slot_key: slotKey, ...slot,
    });
    res.status(201).json(toSlot(row));
  });

  // The slot key never changes, because it is already pasted into the website.
  router.put('/slots/:id', async (req, res) => {
    res.json(toSlot(await update(db, 'ad_slots', req.params.id, readSlot(req.body))));
  });

  router.delete('/slots/:id', async (req, res) => {
    await db.query('DELETE FROM ad_slots WHERE id = $1', [req.params.id]);
    res.json({ success: true });
  });

  router.post('/creatives', async (req, res) => {
    const creative = { id: crypto.randomUUID(), ...readCreative(req.body) };
    const row = await db.tx(async (tx) => {
      const created = await insert(tx, 'ad_creatives', creative);
      await assignSlots(tx, created.id, req.body.slotIds ?? []);
      return created;
    });
    res.status(201).json(toCreative(row));
  });

  router.put('/creatives/:id', async (req, res) => {
    const creative = readCreative(req.body);
    const row = await db.tx(async (tx) => {
      const updated = await update(tx, 'ad_creatives', req.params.id, creative);
      if (req.body.slotIds !== undefined) await assignSlots(tx, updated.id, req.body.slotIds);
      return updated;
    });
    res.json(toCreative(row));
  });

  router.delete('/creatives/:id', async (req, res) => {
    await db.query('DELETE FROM ad_creatives WHERE id = $1', [req.params.id]);
    res.json({ success: true });
  });

  // Universal ads. They are deleted like other creatives, and the websites show their own ads again.
  router.post('/universal', async (req, res) => {
    const ad = readUniversal(req.body);
    const row = await db.tx(async (tx) => {
      const created = await insert(tx, 'ad_creatives', { id: crypto.randomUUID(), ...ad });
      await assignSites(tx, created.id, req.body.siteIds);
      return created;
    });
    res.status(201).json(toCreative(row));
  });

  const requireUniversal = async (id) => {
    const { rows } = await db.query('SELECT 1 FROM ad_creatives WHERE id = $1 AND target IS NOT NULL', [id]);
    if (!rows[0]) throw new HttpError(404, 'This universal ad no longer exists');
  };

  router.put('/universal/:id', async (req, res) => {
    const ad = readUniversal(req.body);
    await requireUniversal(req.params.id);
    const row = await db.tx(async (tx) => {
      await assignSites(tx, req.params.id, req.body.siteIds);
      return update(tx, 'ad_creatives', req.params.id, ad);
    });
    res.json(toCreative(row));
  });

  router.put('/universal/:id/running', async (req, res) => {
    await requireUniversal(req.params.id);
    res.json(toCreative(await update(db, 'ad_creatives', req.params.id, { is_active: req.body.isActive === true })));
  });

  router.post('/upload', receiveMedia, async (req, res) => {
    res.json(await storage.saveMedia(req.file, 'ads'));
  });

  return router;
}
