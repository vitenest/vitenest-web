import { useCallback, useEffect, useState } from 'react';

/** Calls the ViteNest API. Throws an Error with a message that can be shown to the user. */
export async function api(path, { method = 'GET', body } = {}) {
  const isForm = body instanceof FormData;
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

/** Loads a GET endpoint. reload() refreshes while the old data stays on screen. */
export function useApi(path) {
  const [state, setState] = useState({ path: null, data: null, error: '' });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let isCurrent = true;
    api(path).then(
      (data) => isCurrent && setState({ path, data, error: '' }),
      (err) => isCurrent && setState({ path, data: null, error: err.message }),
    );
    return () => { isCurrent = false; };
  }, [path, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const { data, error } = state.path === path ? state : { data: null, error: '' };
  return { data, error, isLoading: !data && !error, reload };
}
