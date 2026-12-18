import { useEffect } from 'react';
import { headTags } from '../../shared/seo';
import { useSite } from '../common/context/useContent';

/** Keeps the title and search tags right while a visitor moves between pages. The server writes the first ones. */
export function useSeo(meta) {
  const site = useSite();
  const tags = meta && JSON.stringify(headTags(site, meta));
  useEffect(() => {
    if (!tags) return;
    document.title = meta.title;
    for (const node of document.head.querySelectorAll('[data-seo]')) node.remove();
    for (const [name, attributes, text] of JSON.parse(tags)) {
      const node = document.createElement(name);
      for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
      node.dataset.seo = '';
      if (text) node.textContent = text;
      document.head.append(node);
    }
  }, [tags, meta?.title]);
}
