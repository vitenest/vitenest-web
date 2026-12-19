import { AD_PLACES } from '../../../shared/places';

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

export const DEVICES = { all: 'All devices', desktop: 'PC only', tablet: 'Tablet only', mobile: 'Mobile only' };

const POSITIONS = { before: 'Before', prepend: 'At the start of', append: 'At the end of', after: 'After' };

export function placementLabel(slot) {
  if (slot.placement === 'selector') return `${POSITIONS[slot.position]} ${slot.selector}`;
  return { manual: 'Where you paste its tag', sticky_top: 'Stuck to the top', sticky_bottom: 'Stuck to the bottom' }[slot.placement];
}

export const KINDS = [['code', 'Ad code'], ['image', 'Image'], ['video', 'Video']];
export const ACCEPT = { image: 'image/jpeg,image/png,image/gif,image/webp,image/avif', video: 'video/mp4,video/webm' };

export const hasContent = (ad) => Boolean((ad.kind === 'code' ? ad.code : ad.mediaUrl).trim());

/** Whether a slot shows an ad of its own now. "creatives" are the ads made for slots. */
export const hasRunningAd = (slot, creatives) =>
  Boolean(slot.ad?.isActive) || creatives.some((ad) => ad.isActive && ad.slotIds.includes(slot.id));

const CONTENT = ['kind', 'code', 'mediaUrl', 'clickUrl', 'altText', 'width', 'height', 'isActive'];

/** What one device takes over from the ad of another. */
export const copyOf = (ad) => Object.fromEntries(CONTENT.map((key) => [key, ad[key]]));
export const isSameAd = (a, b) => CONTENT.every((key) => (a[key] ?? '') === (b[key] ?? ''));

/** The ad places of a website in page order, each with its slots for PC, tablet and mobile. */
export function placesOf(site) {
  const keys = [...new Set(site.slots.map((slot) => slot.place).filter(Boolean))];
  const order = (key) => (AD_PLACES.findIndex((place) => place.key === key) + 1) || AD_PLACES.length + 1;
  return keys.sort((a, b) => order(a) - order(b)).map((key) => {
    const slots = site.slots.filter((slot) => slot.place === key);
    const { name, placement, selector } = slots[0];
    return { key, name, placement, selector, slots, standard: AD_PLACES.find((place) => place.key === key) };
  });
}
