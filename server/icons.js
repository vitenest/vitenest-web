import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { icons } from 'lucide-react';

const shapes = new Map();

function shapeOf(name) {
  if (!shapes.has(name)) {
    const svg = renderToStaticMarkup(createElement(icons[name]));
    shapes.set(name, svg.slice(svg.indexOf('>') + 1, svg.lastIndexOf('</svg>')));
  }
  return shapes.get(name);
}

/** The shapes of the icons in use, so visitors do not download the whole library: { Zap: '<path …>' } */
export async function usedIcons(db) {
  const { rows } = await db.query('SELECT icon FROM apps UNION SELECT icon FROM product_types');
  const names = rows.map((row) => row.icon).filter((name) => Object.hasOwn(icons, name));
  return Object.fromEntries(names.map((name) => [name, shapeOf(name)]));
}
