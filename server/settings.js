import crypto from 'node:crypto';

/** Encrypts passwords kept in the database, so a copy of the database alone does not reveal them. */
export function createVault(config) {
  const key = crypto.scryptSync(config.jwtSecret, 'vitenest-settings', 32);
  return {
    lock(text) {
      if (!text) return '';
      const iv = crypto.randomBytes(12);
      const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
      const data = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
      return [iv, cipher.getAuthTag(), data].map((part) => part.toString('base64url')).join('.');
    },
    /** Returns null when JWT_SECRET has changed since the text was locked. */
    unlock(locked) {
      if (!locked) return '';
      try {
        const [iv, tag, data] = locked.split('.').map((part) => Buffer.from(part, 'base64url'));
        const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
        decipher.setAuthTag(tag);
        return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
      } catch {
        return null;
      }
    },
  };
}

const DEFAULTS = {
  google: { gtmId: '', searchConsole: '', webmcpToken: '', captcha: 'off', captchaSiteKey: '', captchaSecret: '' },
  organization: { name: '', logo: '', shareImage: '', profiles: [] },
  notifications: { smtpId: '', recipients: [], kinds: { contact: true, request: true, newsletter: true } },
};

export async function getSettings(db) {
  const { rows } = await db.query('SELECT key, value FROM settings');
  const saved = Object.fromEntries(rows.map((row) => [row.key, row.value]));
  return Object.fromEntries(Object.entries(DEFAULTS).map(([key, value]) => [key, { ...value, ...saved[key] }]));
}

export const saveSetting = (db, key, value) => db.query(
  'INSERT INTO settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value',
  [key, JSON.stringify(value)],
);
