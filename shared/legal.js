import { contentOf } from './content.js';

/** Both legal documents of a product, with the website page each one starts from. */
const DOCUMENTS = [['privacyPolicy', 'privacy'], ['termsOfService', 'terms']];

/** The website's own policy as one text, with the website's name replaced by the product's. */
export function adaptedPolicy(savedContent, page, productName) {
  const { nameStart, nameEnd } = contentOf(savedContent, 'brand');
  const { title, intro, sections } = contentOf(savedContent, page);
  const rename = (text) => text.replaceAll(nameStart + nameEnd, productName);
  return {
    title,
    slug: page,
    headline: rename(intro),
    content: sections.map(({ heading, text }) => `## ${rename(heading)}\n\n${rename(text)}`).join('\n\n'),
  };
}

/** A product's documents: its own text where there is one, else the website's policy with its name. */
export function legalDocs(savedContent, app) {
  return DOCUMENTS.map(([key, page]) => {
    const own = app.hasLegal && app[key]?.content ? app[key] : null;
    return own ?? adaptedPolicy(savedContent, page, app.name);
  });
}
