/**
 * The ad places every connected website has from the start. Each one has its own ad for PC, tablet and mobile.
 * server/embed-loader.js finds the right spot for them on the page.
 */
export const AD_DEVICES = [['desktop', 'PC'], ['tablet', 'Tablet'], ['mobile', 'Mobile']];

export const AD_PLACES = [
  { key: 'top', name: 'Top of the page', hint: 'Under the header and menu.', sizes: { desktop: [728, 90], tablet: [728, 90], mobile: [320, 100] } },
  { key: 'in-text', name: 'In the text', hint: 'Halfway through an article or a longer text.', sizes: { desktop: [336, 280], tablet: [300, 250], mobile: [300, 250] } },
  { key: 'after-content', name: 'After the content', hint: 'Where the article or the main part ends.', sizes: { desktop: [728, 90], tablet: [728, 90], mobile: [300, 250] } },
  { key: 'sidebar', name: 'Sidebar', hint: 'In the side column, on pages that have one.', sizes: { desktop: [300, 250], tablet: [300, 250], mobile: [300, 250] } },
  { key: 'footer', name: 'Above the footer', hint: 'Between the page and its footer.', sizes: { desktop: [728, 90], tablet: [728, 90], mobile: [320, 100] } },
  { key: 'bottom-bar', name: 'Bottom bar', hint: 'Stays at the bottom of the screen. Visitors can close it.', placement: 'sticky_bottom', sizes: { desktop: [728, 90], tablet: [728, 90], mobile: [320, 50] } },
  { key: 'whole-page', name: 'Whole page', hint: 'For popunder, social bar and AdSense auto ads code, which needs no fixed spot.', sizes: {} },
];

/** These codes do not work inside a frame. All others are safer in one. */
export const needsPage = (place, code) => place === 'whole-page' || /adsbygoogle|googletag/i.test(code);

/**
 * Whether a universal ad with this target takes over a slot.
 * "size" takes the slots of exactly that size, "places" the chosen places on the chosen devices.
 */
export function coversSlot(target, slot, hasAd) {
  if (!slot.isActive) return false;
  if (target.match === 'places') return target.places.includes(slot.place) && target.devices.includes(slot.device);
  const same = (a, b) => (Number(a) || null) === (Number(b) || null);
  return slot.place !== 'whole-page' && same(slot.width, target.width) && same(slot.height, target.height) && (hasAd || target.fillEmpty);
}

/** The size written in the code of an ad network: [width, height], or null when it does not say. */
export function sizeInCode(code) {
  if (/data-ad-format=["']?(auto|fluid)/i.test(code)) return [null, null];
  const read = (name) => Number(code.match(new RegExp(`(?:^|[^-\\w])${name}['"]?\\s*[:=]\\s*['"]?(\\d{2,4})(?![\\d%])`, 'i'))?.[1]);
  const size = [read('width'), read('height')];
  return size.every((side) => side > 0 && side <= 4000) ? size : null;
}
