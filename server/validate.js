export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export const bad = (message) => new HttpError(400, message);

export function text(value, label, { max = 200, required = false } = {}) {
  if (value === undefined || value === null) value = '';
  if (typeof value !== 'string') throw bad(`${label} must be text`);
  const trimmed = value.trim();
  if (required && !trimmed) throw bad(`${label} is required`);
  if (trimmed.length > max) throw bad(`${label} must be ${max} characters or fewer`);
  return trimmed;
}

/** Only http(s) links, so nobody can store a javascript: URL that runs when clicked. */
export function httpUrl(value, label, { required = false } = {}) {
  const raw = text(value, label, { max: 2000, required });
  if (!raw) return '';
  let url;
  try {
    url = new URL(raw);
  } catch {
    throw bad(`${label} must be a full link starting with https://`);
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw bad(`${label} must start with https:// or http://`);
  }
  return raw;
}

export function oneOf(value, options, label) {
  if (!options.includes(value)) throw bad(`${label} must be one of: ${options.join(', ')}`);
  return value;
}

export function integer(value, label, { min, max, fallback }) {
  if (value === undefined || value === null || value === '') return fallback;
  const number = Number(value);
  if (!Number.isInteger(number) || number < min || number > max) {
    throw bad(`${label} must be a whole number from ${min} to ${max}`);
  }
  return number;
}

export function dateOrNull(value, label) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw bad(`${label} is not a valid date`);
  return date.toISOString();
}

export function email(value, { required = false } = {}) {
  const raw = text(value, 'Email', { max: 254, required });
  if (raw && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw)) throw bad('Enter a valid email address');
  return raw;
}

export function slugify(value) {
  return String(value).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);
}

/** Turns "https://www.Example.com/page" into "example.com". */
export function domainName(value) {
  const raw = text(value, 'Domain', { max: 300, required: true }).toLowerCase();
  let host;
  try {
    host = new URL(/^https?:\/\//.test(raw) ? raw : `https://${raw}`).hostname;
  } catch {
    throw bad('Enter a domain such as example.com');
  }
  host = host.replace(/^www\./, '');
  if (!/^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{1,62}$/.test(host)) {
    throw bad('Enter a domain such as example.com');
  }
  return host;
}

/** An image link. Listings from before R2 have paths on this site. */
export function imageUrl(value, label, options) {
  if (typeof value === 'string' && /^\/(?![/\\])/.test(value.trim())) return text(value, label, { max: 2000 });
  return httpUrl(value, label, options);
}
