/**
 * Admin side of the ad manager. Paths say "placements" and "creatives" rather
 * than "ads" because ad blockers block URLs containing /ads/, which would break
 * the admin panel for anyone using one.
 */
import crypto from 'node:crypto';
import { Router } from 'express';
import { receiveMedia } from '../storage.js';
import { HttpError, bad, dateOrNull, domainName, httpUrl, integer, oneOf, slugify, text } from '../validate.js';

const newSiteKey = () => `vn_${crypto.randomBytes(12).toString('hex')}`;

const toSite = (row) => ({
  id: row.id,
  name: row.name,
  kind: row.kind,
  domain: row.domain,
  siteKey: row.site_key,
  allowLocalhost: row.allow_localhost,
  isActive: row.is_active,
  createdAt: row.created_at,
});

const toSlot = (row) => ({
  id: row.id,
  siteId: row.site_id,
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
    const [sites, slots, creatives, placements, stats] = await Promise.all([
      db.query('SELECT * FROM ad_sites ORDER BY created_at'),
      db.query('SELECT * FROM ad_slots ORDER BY created_at'),
      db.query('SELECT * FROM ad_creatives ORDER BY created_at DESC'),
      db.query('SELECT ad_id, slot_id FROM ad_placements'),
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
          .map((slot) => ({ ...toSlot(slot), ...totals('slot_id', slot.id) })),
      })),
      creatives: creatives.rows.map((ad) => ({
        ...toCreative(ad),
        slotIds: placements.rows.filter((p) => p.ad_id === ad.id).map((p) => p.slot_id),
        ...totals('ad_id', ad.id),
      })),
    });
  });

  router.post('/sites', async (req, res) => {
    const site = { id: crypto.randomUUID(), site_key: newSiteKey(), ...readSite(req.body) };
    res.status(201).json(toSite(await insert(db, 'ad_sites', site)));
  });

  router.put('/sites/:id', async (req, res) => {
    res.json(toSite(await update(db, 'ad_sites', req.params.id, readSite(req.body))));
  });

  router.post('/sites/:id/new-key', async (req, res) => {
    res.json(toSite(await update(db, 'ad_sites', req.params.id, { site_key: newSiteKey() })));
  });

  router.delete('/sites/:id', async (req, res) => {
    await db.query('DELETE FROM ad_sites WHERE id = $1', [req.params.id]);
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

  router.post('/upload', receiveMedia, async (req, res) => {
    res.json(await storage.save(req.file, { folder: 'media', allowVideo: true }));
  });

  return router;
}
