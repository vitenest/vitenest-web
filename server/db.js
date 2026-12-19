import crypto from 'node:crypto';
import fs from 'node:fs';
import pg from 'pg';
import { AD_DEVICES, AD_PLACES } from '../shared/places.js';
import { STARTING_TYPES } from '../shared/types.js';
import { slugify } from './validate.js';

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS categories (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    section TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
  )`,
  // Categories from before this setting stay on the home page.
  `ALTER TABLE categories ADD COLUMN IF NOT EXISTS is_featured BOOLEAN NOT NULL DEFAULT TRUE`,
  `CREATE TABLE IF NOT EXISTS site_content (
    key TEXT PRIMARY KEY,
    content JSONB NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS apps (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT DEFAULT '',
    section TEXT NOT NULL,
    category_id TEXT REFERENCES categories(id) ON DELETE SET NULL,
    is_featured BOOLEAN DEFAULT FALSE,
    link TEXT NOT NULL,
    icon TEXT DEFAULT 'FileText',
    app_slug TEXT UNIQUE,
    has_legal BOOLEAN DEFAULT FALSE,
    terms_of_service JSONB,
    privacy_policy JSONB,
    images JSONB DEFAULT '[]',
    created_at TIMESTAMPTZ DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS admin_users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    username TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('admin', 'editor')),
    is_builtin BOOLEAN NOT NULL DEFAULT FALSE,
    token_version INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY,
    kind TEXT NOT NULL CHECK (kind IN ('contact', 'request', 'newsletter')),
    name TEXT NOT NULL DEFAULT '',
    email TEXT NOT NULL DEFAULT '',
    subject TEXT NOT NULL DEFAULT '',
    body TEXT NOT NULL DEFAULT '',
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `ALTER TABLE messages ADD COLUMN IF NOT EXISTS email_status TEXT NOT NULL DEFAULT ''`,
  // Product types. apps.section and categories.section hold the key.
  `CREATE TABLE IF NOT EXISTS product_types (
    key TEXT PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    plural TEXT NOT NULL,
    icon TEXT NOT NULL DEFAULT 'Box',
    tone TEXT NOT NULL DEFAULT 'gray',
    display TEXT NOT NULL DEFAULT 'cards',
    schema_type TEXT NOT NULL DEFAULT 'SoftwareApplication',
    platform TEXT NOT NULL DEFAULT '',
    button TEXT NOT NULL DEFAULT 'Open',
    note TEXT NOT NULL DEFAULT '',
    intro TEXT NOT NULL DEFAULT '',
    meta_title TEXT NOT NULL DEFAULT '',
    meta_description TEXT NOT NULL DEFAULT '',
    share_image TEXT NOT NULL DEFAULT '',
    position INTEGER NOT NULL DEFAULT 0
  )`,
  ...['features', 'faqs', 'links'].map((name) => `ALTER TABLE apps ADD COLUMN IF NOT EXISTS ${name} JSONB NOT NULL DEFAULT '[]'`),
  ...['content', 'version', 'requirements'].map((name) => `ALTER TABLE apps ADD COLUMN IF NOT EXISTS ${name} TEXT NOT NULL DEFAULT ''`),
  ...['slug', 'description'].map((name) => `ALTER TABLE categories ADD COLUMN IF NOT EXISTS ${name} TEXT NOT NULL DEFAULT ''`),
  ...['apps', 'categories'].flatMap((table) => [
    ...['meta_title', 'meta_description', 'share_image'].map((name) => `ALTER TABLE ${table} ADD COLUMN IF NOT EXISTS ${name} TEXT NOT NULL DEFAULT ''`),
    `ALTER TABLE ${table} ADD COLUMN IF NOT EXISTS is_noindex BOOLEAN NOT NULL DEFAULT FALSE`,
    `ALTER TABLE ${table} ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`,
  ]),
  `CREATE TABLE IF NOT EXISTS posts (
    id TEXT PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    summary TEXT NOT NULL DEFAULT '',
    content TEXT NOT NULL DEFAULT '',
    cover_image TEXT NOT NULL DEFAULT '',
    cover_alt TEXT NOT NULL DEFAULT '',
    author TEXT NOT NULL DEFAULT '',
    topic TEXT NOT NULL DEFAULT '',
    product_ids JSONB NOT NULL DEFAULT '[]',
    faqs JSONB NOT NULL DEFAULT '[]',
    meta_title TEXT NOT NULL DEFAULT '',
    meta_description TEXT NOT NULL DEFAULT '',
    share_image TEXT NOT NULL DEFAULT '',
    is_noindex BOOLEAN NOT NULL DEFAULT FALSE,
    is_published BOOLEAN NOT NULL DEFAULT FALSE,
    published_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value JSONB NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS smtp_accounts (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    host TEXT NOT NULL,
    port INTEGER NOT NULL,
    security TEXT NOT NULL CHECK (security IN ('tls', 'starttls', 'none')),
    username TEXT NOT NULL DEFAULT '',
    password TEXT NOT NULL DEFAULT '',
    from_name TEXT NOT NULL DEFAULT '',
    from_email TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  // Ad manager: a site has slots (where + what size); ads are assigned to slots.
  `CREATE TABLE IF NOT EXISTS ad_sites (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('website', 'app')),
    domain TEXT NOT NULL DEFAULT '',
    site_key TEXT NOT NULL UNIQUE,
    allow_localhost BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS ad_slots (
    id TEXT PRIMARY KEY,
    site_id TEXT NOT NULL REFERENCES ad_sites(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    slot_key TEXT NOT NULL,
    width INTEGER,
    height INTEGER,
    placement TEXT NOT NULL CHECK (placement IN ('manual', 'selector', 'sticky_top', 'sticky_bottom')),
    selector TEXT NOT NULL DEFAULT '',
    position TEXT NOT NULL DEFAULT 'append' CHECK (position IN ('before', 'prepend', 'append', 'after')),
    device TEXT NOT NULL DEFAULT 'all' CHECK (device IN ('all', 'desktop', 'mobile')),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (site_id, slot_key)
  )`,
  `CREATE TABLE IF NOT EXISTS ad_creatives (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('code', 'image', 'video')),
    code TEXT NOT NULL DEFAULT '',
    render_mode TEXT NOT NULL DEFAULT 'iframe' CHECK (render_mode IN ('iframe', 'direct')),
    media_url TEXT NOT NULL DEFAULT '',
    click_url TEXT NOT NULL DEFAULT '',
    alt_text TEXT NOT NULL DEFAULT '',
    weight INTEGER NOT NULL DEFAULT 1,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    starts_at TIMESTAMPTZ,
    ends_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS ad_placements (
    ad_id TEXT NOT NULL REFERENCES ad_creatives(id) ON DELETE CASCADE,
    slot_id TEXT NOT NULL REFERENCES ad_slots(id) ON DELETE CASCADE,
    PRIMARY KEY (ad_id, slot_id)
  )`,
  `CREATE INDEX IF NOT EXISTS ad_placements_slot_idx ON ad_placements (slot_id)`,
  `CREATE TABLE IF NOT EXISTS ad_stats (
    ad_id TEXT NOT NULL REFERENCES ad_creatives(id) ON DELETE CASCADE,
    slot_id TEXT NOT NULL REFERENCES ad_slots(id) ON DELETE CASCADE,
    day DATE NOT NULL DEFAULT CURRENT_DATE,
    views INTEGER NOT NULL DEFAULT 0,
    clicks INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (ad_id, slot_id, day)
  )`,
  // Ad places: one slot per device, kept together by "place". Slots without a place are placed by hand.
  `ALTER TABLE ad_slots ADD COLUMN IF NOT EXISTS place TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE ad_slots
    DROP CONSTRAINT IF EXISTS ad_slots_placement_check,
    DROP CONSTRAINT IF EXISTS ad_slots_device_check,
    ADD CONSTRAINT ad_slots_placement_check CHECK (placement IN ('auto', 'manual', 'selector', 'sticky_top', 'sticky_bottom')),
    ADD CONSTRAINT ad_slots_device_check CHECK (device IN ('all', 'desktop', 'tablet', 'mobile'))`,
  // The ad that belongs to one slot of a place and goes away with it.
  `ALTER TABLE ad_creatives ADD COLUMN IF NOT EXISTS own_slot TEXT UNIQUE REFERENCES ad_slots(id) ON DELETE CASCADE`,
  // A universal ad takes over the slots that fit its target on the chosen websites. Nothing there is changed.
  `ALTER TABLE ad_creatives ADD COLUMN IF NOT EXISTS target JSONB`,
  `CREATE TABLE IF NOT EXISTS ad_universal_sites (
    ad_id TEXT NOT NULL REFERENCES ad_creatives(id) ON DELETE CASCADE,
    site_id TEXT NOT NULL REFERENCES ad_sites(id) ON DELETE CASCADE,
    PRIMARY KEY (ad_id, site_id)
  )`,
  `CREATE INDEX IF NOT EXISTS ad_universal_sites_site_idx ON ad_universal_sites (site_id)`,
  // Places found on the website, and the short-lived token that allows reporting them.
  `ALTER TABLE ad_sites ADD COLUMN IF NOT EXISTS found JSONB NOT NULL DEFAULT '[]'`,
  `ALTER TABLE ad_sites ADD COLUMN IF NOT EXISTS scan_token TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE ad_sites ADD COLUMN IF NOT EXISTS scan_until TIMESTAMPTZ`,
  // A file to download: { url, name, size }. Websites get a better button text along with it, once.
  `DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = 'apps' AND column_name = 'file') THEN
      ALTER TABLE apps ADD COLUMN file JSONB;
      UPDATE product_types SET button = 'Visit website' WHERE key = 'Website' AND button = 'Open website';
    END IF;
  END $$`,
  // When a product got its link. Until then it is only announced.
  `ALTER TABLE apps ADD COLUMN IF NOT EXISTS released_at TIMESTAMPTZ`,
  `UPDATE apps SET released_at = created_at WHERE released_at IS NULL AND link <> ''`,
  // Visits per day, without anything about the visitor. They decide what is trending.
  `CREATE TABLE IF NOT EXISTS app_stats (
    app_id TEXT NOT NULL REFERENCES apps(id) ON DELETE CASCADE,
    day DATE NOT NULL DEFAULT CURRENT_DATE,
    visits INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (app_id, day)
  )`,
];

export async function migrate(db) {
  for (const statement of SCHEMA) await db.query(statement);

  // The starting types are only added once, so deleted ones do not come back.
  const { rows: existing } = await db.query('SELECT 1 FROM product_types LIMIT 1');
  if (!existing.length) {
    for (const [position, type] of STARTING_TYPES.entries()) {
      await db.query(
        `INSERT INTO product_types (key, slug, name, plural, icon, tone, display, schema_type, platform, button, note, intro, position)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13) ON CONFLICT DO NOTHING`,
        [type.key, type.slug, type.name, type.plural, type.icon, type.tone, type.display, type.schemaType, type.platform, type.button, type.note, type.intro, position],
      );
    }
  }

  // Categories from before they had their own page need an address.
  const { rows: unnamed } = await db.query("SELECT id, name FROM categories WHERE slug = '' ORDER BY created_at");
  for (const { id, name } of unnamed) {
    await db.query('UPDATE categories SET slug = $2 WHERE id = $1', [id, await freeSlug(db, 'categories', slugify(name) || 'category', id)]);
  }

  await addStandardPlaces(db);
}

/** Adds a place to a website: one slot for each device. */
export async function addPlace(db, siteId, { key, name, placement = 'auto', selector = '', position = 'append', sizes = {} }) {
  for (const [device] of AD_DEVICES) {
    const [width, height] = sizes[device] ?? [null, null];
    await db.query(
      `INSERT INTO ad_slots (id, site_id, place, name, slot_key, width, height, placement, selector, position, device)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) ON CONFLICT DO NOTHING`,
      [crypto.randomUUID(), siteId, key, name, `${key}-${device}`, width, height, placement, selector, position, device],
    );
  }
}

/** Gives websites without any places the standard ones. */
export async function addStandardPlaces(db) {
  const { rows } = await db.query(
    "SELECT id FROM ad_sites w WHERE kind = 'website' AND NOT EXISTS (SELECT 1 FROM ad_slots s WHERE s.site_id = w.id AND s.place <> '')",
  );
  for (const { id } of rows) for (const place of AD_PLACES) await addPlace(db, id, place);
}

/** The wanted address ending, with a number behind it when another row already has it. */
export async function freeSlug(db, table, wanted, ownId) {
  const [column, id] = { apps: ['app_slug', 'id'], categories: ['slug', 'id'], posts: ['slug', 'id'], product_types: ['slug', 'key'] }[table];
  for (let n = 1; ; n++) {
    const candidate = n === 1 ? wanted : `${wanted}-${n}`;
    const { rows } = await db.query(`SELECT 1 FROM ${table} WHERE ${column} = $1 AND ${id} <> $2`, [candidate, ownId]);
    if (!rows.length) return candidate;
  }
}

function postgres(config) {
  const url = config.databaseUrl;
  const needsSsl = url.includes('sslmode=require') || (config.isProduction && !url.includes('localhost'));
  const pool = new pg.Pool({
    connectionString: url,
    // Most managed hosts use self-signed certificates, so the chain is not verified here.
    ssl: needsSsl ? { rejectUnauthorized: false } : false,
  });
  // Without a listener, a dropped idle connection would crash the process.
  pool.on('error', (err) => console.error('Database connection error:', err.message));

  return {
    query: (text, params) => pool.query(text, params),
    async tx(fn) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const result = await fn(client);
        await client.query('COMMIT');
        return result;
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    },
    close: () => pool.end(),
  };
}

/** In-process Postgres for development and tests. Pass no directory to keep it in memory. */
export async function embeddedPostgres(dataDir) {
  const { PGlite } = await import('@electric-sql/pglite');
  if (dataDir) fs.mkdirSync(dataDir, { recursive: true });
  const lite = await PGlite.create(dataDir);
  return {
    query: (text, params) => lite.query(text, params),
    tx: (fn) => lite.transaction(fn),
    close: () => lite.close(),
  };
}

export async function connect(config, dataDir) {
  if (config.databaseUrl) return postgres(config);
  if (config.isProduction) throw new Error('DATABASE_URL is required in production.');
  console.log(`DATABASE_URL is not set. Using a local development database in ${dataDir}`);
  return embeddedPostgres(dataDir);
}
