import { useCallback, useEffect, useState } from 'react';

/** What the server put into this page: { site, preload }. Missing on the development server. */
export const embedded = JSON.parse(document.getElementById('site-data')?.textContent ?? 'null');

// Answers the page came with, by address, so it shows without waiting.
let preload = embedded?.preload ?? {};

/** Calls the ViteNest API. Throws an Error with a message that can be shown to the user. */
export async function api(path, { method = 'GET', body } = {}) {
  const isForm = body instanceof FormData;
  if (method !== 'GET') preload = {}; // they may be out of date now
  let res;
  try {
    res = await fetch(path, {
      method,
      headers: {
        // The server refuses admin changes without this header (CSRF protection).
        'X-Requested-With': 'vitenest',
        ...(body && !isForm ? { 'Content-Type': 'application/json' } : {}),
      },
      body: isForm || !body ? body : JSON.stringify(body),
    });
  } catch {
    throw new Error('Cannot reach the server. Check your connection and try again.');
  }
  const data = await res.json().catch(() => null);
  if (res.ok) return data;
  if (res.status === 401 && path !== '/api/admin/login' && path.startsWith('/api/admin')) {
    window.location.assign('/admin/login');
  }
  throw new Error(data?.error || 'Something went wrong. Please try again.');
}

export function uploadFile(path, file) {
  const body = new FormData();
  body.append('file', file);
  return api(path, { method: 'POST', body });
}

const visited = new Set();

/** Tells the server that a product was opened, at most once per page load. Decides what is trending. */
export function countVisit(slug) {
  if (visited.has(slug)) return;
  visited.add(slug);
  fetch(`/api/apps/${encodeURIComponent(slug)}/visit`, { method: 'POST', keepalive: true }).catch(() => {});
}

/** Loads a GET endpoint. reload() refreshes while the old data stays on screen. */
export function useApi(path) {
  const [state, setState] = useState({ path, data: preload[path] ?? null, error: '' });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let isCurrent = true;
    const request = version === 0 && preload[path] ? Promise.resolve(preload[path]) : api(path);
    request.then(
      (data) => isCurrent && setState({ path, data, error: '' }),
      (err) => isCurrent && setState({ path, data: null, error: err.message }),
    );
    return () => { isCurrent = false; };
  }, [path, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const { data, error } = state.path === path ? state : { data: preload[path] ?? null, error: '' };
  return { data, error, isLoading: !data && !error, reload };
}
