import { useCallback, useEffect, useState } from 'react';
import { STARTING_TYPES } from '../../shared/types';
import { api, embedded } from '../lib/api';
import { ContentContext } from './useContent';

const ORIGINAL = {
  origin: window.location.origin,
  content: {},
  types: STARTING_TYPES,
  organization: { name: '', logo: '', shareImage: '', profiles: [] },
  captcha: { mode: 'off', siteKey: '' },
};

export function ContentProvider({ children }) {
  const [site, setSite] = useState(embedded?.site ?? ORIGINAL);
  const update = useCallback((changes) => setSite((current) => ({ ...current, ...changes })), []);

  useEffect(() => {
    // The server puts this into the page. The development server does not.
    if (!embedded) api('/api/site').then(setSite, () => {}); // the original texts still work
  }, []);

  return <ContentContext.Provider value={{ site, update }}>{children}</ContentContext.Provider>;
}
