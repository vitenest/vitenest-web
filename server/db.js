import fs from 'node:fs';
import pg from 'pg';

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS categories (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    section TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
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
];

export async function migrate(db) {
  for (const statement of SCHEMA) await db.query(statement);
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
