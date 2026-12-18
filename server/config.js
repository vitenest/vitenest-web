import crypto from 'node:crypto';

export const BUCKETS = ['ads', 'assets', 'products', 'blog'];

/** "ads.example.com/" becomes "https://ads.example.com", because browsers need the full address. */
function webAddress(value) {
  const url = (value || '').trim().replace(/\/+$/, '');
  return !url || /^https?:\/\//i.test(url) ? url : `https://${url}`;
}

const readBucket = (env, area) => ({
  name: env[`R2_${area.toUpperCase()}_BUCKET`] || area,
  url: webAddress(env[`R2_${area.toUpperCase()}_URL`]),
});

/**
 * Reads settings from the environment. Nothing here falls back to a guessable
 * secret: a missing JWT_SECRET becomes a random one, and a missing
 * ADMIN_PASSWORD either disables the built-in login (production) or becomes a
 * random one that is printed at startup (development).
 */
export function loadConfig(env = process.env) {
  const isProduction = env.NODE_ENV === 'production';
  const warnings = [];

  let jwtSecret = env.JWT_SECRET;
  if (!jwtSecret || jwtSecret === 'changeme-set-in-env') {
    jwtSecret = crypto.randomBytes(48).toString('hex');
    warnings.push('JWT_SECRET is not set. Using a random one, so everyone is signed out whenever the server restarts.');
  }

  let adminPassword = env.ADMIN_PASSWORD || '';
  let generatedPassword = false;
  if (!adminPassword) {
    if (isProduction) {
      warnings.push('ADMIN_PASSWORD is not set. The built-in admin login is disabled until you set it.');
    } else {
      adminPassword = crypto.randomBytes(9).toString('base64url');
      generatedPassword = true;
    }
  } else if (adminPassword.length < 10) {
    warnings.push('ADMIN_PASSWORD is weak. Use at least 10 characters that are hard to guess.');
  }

  return {
    isProduction,
    warnings,
    port: Number(env.PORT) || 3000,
    // Number of reverse proxies in front of the app (1 for most hosts, 2 with Cloudflare on top).
    trustProxy: env.TRUST_PROXY !== undefined ? Number(env.TRUST_PROXY) || 0 : isProduction ? 1 : 0,
    jwtSecret,
    adminUsername: env.ADMIN_USERNAME || 'admin',
    adminPassword,
    generatedPassword,
    databaseUrl: env.DATABASE_URL || '',
    captchaUrl: 'https://www.google.com/recaptcha/api/siteverify',
    siteUrl: webAddress(env.SITE_URL) || 'https://vitenest.com',
    // Only a live website tells search engines about its pages. INDEXNOW=off stops it.
    indexNow: isProduction && env.INDEXNOW !== 'off',
    indexNowUrl: 'https://api.indexnow.org/indexnow',
    r2: {
      endpoint: env.R2_ENDPOINT || (env.R2_ACCOUNT_ID ? `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com` : ''),
      accessKeyId: env.R2_ACCESS_KEY_ID || '',
      secretAccessKey: env.R2_SECRET_ACCESS_KEY || '',
      buckets: Object.fromEntries(BUCKETS.map((area) => [area, readBucket(env, area)])),
      // The one bucket from before each kind of upload had its own.
      old: { name: env.R2_BUCKET_NAME || '', url: webAddress(env.R2_PUBLIC_URL) },
    },
  };
}
