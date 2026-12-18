export const SIZES = [
  ['728x90', 'Leaderboard'],
  ['970x250', 'Billboard'],
  ['300x250', 'Medium rectangle'],
  ['336x280', 'Large rectangle'],
  ['300x600', 'Half page'],
  ['160x600', 'Wide skyscraper'],
  ['320x50', 'Mobile banner'],
  ['320x100', 'Large mobile banner'],
];

export const sizeLabel = (slot) =>
  slot.width || slot.height ? `${slot.width ?? 'auto'} × ${slot.height ?? 'auto'}` : 'Fits the space';

export const DEVICES = { all: 'All devices', desktop: 'Computers only', mobile: 'Phones only' };

const POSITIONS = { before: 'Before', prepend: 'At the start of', append: 'At the end of', after: 'After' };

export function placementLabel(slot) {
  if (slot.placement === 'selector') return `${POSITIONS[slot.position]} ${slot.selector}`;
  return { manual: 'Where you paste its tag', sticky_top: 'Stuck to the top', sticky_bottom: 'Stuck to the bottom' }[slot.placement];
}
