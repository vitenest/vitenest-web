import { createContext, useContext } from 'react';
import { contentOf } from '../../../shared/content';
import { typeOf } from '../../../shared/types';

/** { site, update }: names, types and texts of the website. See loadSite in server/page.js. */
export const ContentContext = createContext(null);

export const useSite = () => useContext(ContentContext).site;

/** One group of texts from shared/content.js, including an admin's changes. */
export const useContent = (key) => contentOf(useSite().content, key);

/** Finds the product type of a product or category. */
export function useTypeOf() {
  const { types } = useSite();
  return (item) => typeOf(types, item.section);
}
