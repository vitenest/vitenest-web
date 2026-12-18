// Tells Bing and the other search engines of https://www.indexnow.org about new and changed pages.
// Assistants that search with Bing find them sooner this way. Google does not take part: it reads the sitemap.
import crypto from 'node:crypto';
import { saveSetting } from './settings.js';

const EVERY = 10 * 60 * 1000;
const MAX_PAGES = 10_000; // of one message

export const INDEXNOW_FILE = /^\/indexnow-[a-f0-9]{32}\.txt$/;

async function readState(db) {
  const { rows } = await db.query("SELECT value FROM settings WHERE key = 'indexnow'");
  return rows[0]?.value ?? { key: crypto.randomBytes(16).toString('hex'), sentUntil: null };
}

/** The public key that proves the messages come from this website, or null before the first one. */
export async function indexNowKey(db) {
  const { rows } = await db.query("SELECT value FROM settings WHERE key = 'indexnow'");
  return rows[0]?.value.key ?? null;
}

/** Sends the pages that changed since the last time. The first time that is every page. */
export async function sendChanges({ db, config, listPages }) {
  const state = await readState(db);
  const since = state.sentUntil && new Date(state.sentUntil);
  const now = new Date();
  const changed = (await listPages(db, config)).filter(({ date }) => !since || (date && date > since));
  if (!changed.length) return 0;
  await saveSetting(db, 'indexnow', state); // the search engine reads the key while it answers
  const res = await fetch(config.indexNowUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({
      host: new URL(config.siteUrl).host,
      key: state.key,
      keyLocation: `${config.siteUrl}/indexnow-${state.key}.txt`,
      urlList: changed.slice(0, MAX_PAGES).map(({ url }) => url),
    }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`IndexNow answered ${res.status}`);
  await saveSetting(db, 'indexnow', { ...state, sentUntil: now.toISOString() });
  return changed.length;
}

export function startIndexNow(options) {
  const run = () => sendChanges(options).catch((err) => console.warn('IndexNow:', err.message));
  setTimeout(run, 60_000).unref(); // once the new version of the site can be reached
  setInterval(run, EVERY).unref();
}
