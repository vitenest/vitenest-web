import crypto from 'node:crypto';
import { promisify } from 'node:util';
import jwt from 'jsonwebtoken';
import { HttpError } from './validate.js';

const scrypt = promisify(crypto.scrypt);
const COOKIE = 'vn_admin';
const SESSION_HOURS = 8;

export async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const key = await scrypt(password, salt, 64);
  return `scrypt$${salt.toString('hex')}$${key.toString('hex')}`;
}

async function verifyPassword(password, stored) {
  const [, saltHex, keyHex] = stored.split('$');
  const expected = Buffer.from(keyHex, 'hex');
  const actual = await scrypt(password, Buffer.from(saltHex, 'hex'), expected.length);
  return crypto.timingSafeEqual(actual, expected);
}

/** Keeps the built-in admin in step with ADMIN_USERNAME / ADMIN_PASSWORD. */
export async function syncBuiltinAdmin(db, config) {
  if (!config.adminPassword) {
    await db.query('DELETE FROM admin_users WHERE is_builtin');
    return;
  }
  await db.query('DELETE FROM admin_users WHERE is_builtin AND username <> $1', [config.adminUsername]);
  const { rows } = await db.query('SELECT * FROM admin_users WHERE username = $1', [config.adminUsername]);
  const current = rows[0];
  if (current?.is_builtin && (await verifyPassword(config.adminPassword, current.password_hash))) return;

  // Bumping token_version signs out sessions opened with the old password.
  await db.query(
    `INSERT INTO admin_users (id, name, username, password_hash, role, is_builtin)
     VALUES ($1, 'Administrator', $2, $3, 'admin', TRUE)
     ON CONFLICT (username) DO UPDATE SET
       password_hash = EXCLUDED.password_hash, role = 'admin', is_builtin = TRUE,
       token_version = admin_users.token_version + 1`,
    [crypto.randomUUID(), config.adminUsername, await hashPassword(config.adminPassword)],
  );
}

function readCookie(req) {
  for (const part of (req.headers.cookie || '').split(';')) {
    const [name, ...rest] = part.trim().split('=');
    if (name === COOKIE) return rest.join('=');
  }
  return '';
}

export const publicUser = (row) => ({
  id: row.id,
  name: row.name,
  username: row.username,
  role: row.role,
  isBuiltin: row.is_builtin,
  createdAt: row.created_at,
});

export function createAuth(db, config) {
  const cookieOptions = {
    httpOnly: true,
    sameSite: 'strict',
    secure: config.isProduction,
    path: '/api/admin',
  };
  // Compared against when the username is unknown, so both cases take equally long.
  const dummyHash = hashPassword(crypto.randomUUID());

  return {
    async login(req, res) {
      const { username, password } = req.body;
      if (typeof username !== 'string' || typeof password !== 'string' || !username || !password) {
        throw new HttpError(400, 'Username and password are required');
      }
      const { rows } = await db.query('SELECT * FROM admin_users WHERE username = $1', [username]);
      const user = rows[0];
      const matches = await verifyPassword(password.slice(0, 1000), user?.password_hash ?? (await dummyHash));
      if (!user || !matches) throw new HttpError(401, 'Wrong username or password');

      const token = jwt.sign({ sub: user.id, v: user.token_version }, config.jwtSecret, {
        algorithm: 'HS256',
        expiresIn: `${SESSION_HOURS}h`,
      });
      res.cookie(COOKIE, token, { ...cookieOptions, maxAge: SESSION_HOURS * 3600 * 1000 });
      res.json(publicUser(user));
    },

    logout(req, res) {
      res.clearCookie(COOKIE, cookieOptions);
      res.json({ success: true });
    },

    /** The user is re-read on each request, so deleting someone locks them out at once. */
    async requireAuth(req, res, next) {
      let claims;
      try {
        claims = jwt.verify(readCookie(req), config.jwtSecret, { algorithms: ['HS256'] });
      } catch {
        throw new HttpError(401, 'Please sign in');
      }
      const { rows } = await db.query('SELECT * FROM admin_users WHERE id = $1', [claims.sub]);
      if (!rows[0] || rows[0].token_version !== claims.v) throw new HttpError(401, 'Please sign in');
      req.user = rows[0];
      next();
    },

    requireAdmin(req, res, next) {
      if (req.user.role !== 'admin') throw new HttpError(403, 'Only administrators can do this');
      next();
    },

    /** Other websites cannot add this header without a CORS preflight, which we never grant. */
    requireSameSite(req, res, next) {
      if (!['GET', 'HEAD'].includes(req.method) && req.get('X-Requested-With') !== 'vitenest') {
        throw new HttpError(403, 'Request blocked');
      }
      next();
    },
  };
}
