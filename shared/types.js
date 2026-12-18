// Product types: websites, Android apps and whatever an admin adds later.

/** Colors a type can have. Yellow is missing on purpose: it always means "an idea". */
export const TONES = ['blue', 'green', 'purple', 'teal', 'red', 'pink', 'gray'];

/** How a type's section on the home page looks. */
export const DISPLAYS = [['browser', 'Browser window'], ['phone', 'Phone screen'], ['cards', 'Cards']];

/** Types of software that search engines know, from schema.org. */
export const SCHEMA_TYPES = [
  ['WebApplication', 'Website or web app'],
  ['MobileApplication', 'Mobile app'],
  ['SoftwareApplication', 'Other software'],
];

export const STARTING_TYPES = [
  {
    key: 'Website', slug: 'websites', name: 'Website', plural: 'Websites', icon: 'Globe', tone: 'blue', display: 'browser',
    schemaType: 'WebApplication', platform: 'Any', button: 'Visit website', note: 'Opens in your browser',
    intro: 'Free websites and online tools that open in your browser, with nothing to install.',
  },
  {
    key: 'Android App', slug: 'android-apps', name: 'Android app', plural: 'Android apps', icon: 'Smartphone', tone: 'green', display: 'phone',
    schemaType: 'MobileApplication', platform: 'Android', button: 'Get the app', note: 'For your Android phone',
    intro: 'Free Android apps for everyday jobs.',
  },
  {
    key: 'iOS App', slug: 'ios-apps', name: 'iOS app', plural: 'iOS apps', icon: 'Apple', tone: 'purple', display: 'phone',
    schemaType: 'MobileApplication', platform: 'iOS', button: 'Get the app', note: 'For your iPhone or iPad',
    intro: 'Free apps for iPhone and iPad.',
  },
  {
    key: 'Windows Software', slug: 'windows-software', name: 'Windows software', plural: 'Windows software', icon: 'Monitor', tone: 'teal', display: 'cards',
    schemaType: 'SoftwareApplication', platform: 'Windows', button: 'Download', note: 'For your Windows computer',
    intro: 'Free software for Windows computers.',
  },
];

const UNKNOWN = { key: '', slug: '', name: 'Tool', plural: 'Tools', icon: 'Box', tone: 'gray', display: 'cards', schemaType: 'SoftwareApplication', platform: '', button: 'Open', note: '', intro: '' };

export const typeOf = (types, section) => types.find((type) => type.key === section) ?? UNKNOWN;

/** Listings without a link or a file are planned, not finished. */
export const isComingSoon = (app) => !app.link && !app.file;

const STORES = { 'play.google.com': 'playStore', 'apps.apple.com': 'appStore', 'itunes.apple.com': 'appStore' };

function storeOf(link) {
  try {
    return STORES[new URL(link).hostname];
  } catch {
    return undefined;
  }
}

/** The main buttons of a product. A download shows only with a file, and links to a store say so. */
export function buttonsOf(app, type, words) {
  const store = storeOf(app.link);
  const file = app.file && { kind: 'file', label: words.download, href: app.file.url, note: fileSize(app.file.size) };
  const link = app.link && { kind: store ?? 'link', label: store ? words[store] : type.button, href: app.link };
  return (type.schemaType === 'WebApplication' ? [link, file] : [file, link]).filter(Boolean);
}

/** Product galleries hold images and videos. The ending of the link tells them apart. */
export const isVideo = (url) => /\.(mp4|webm)$/i.test(url);

/** The images of a product, for places that cannot show a video. */
export const picturesOf = (app) => app.images.filter((url) => !isVideo(url));

export function fileSize(bytes) {
  if (!bytes) return '';
  const mb = bytes / 1024 / 1024;
  return mb < 1 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${mb.toFixed(mb < 10 ? 1 : 0)} MB`;
}

/** "Websites" inside a sentence is "websites", but names such as "iOS apps" stay as they are. */
export const inSentence = (name) => (name.includes(' ') ? name : name.toLowerCase());

const NEW_FOR = 7 * 24 * 60 * 60 * 1000;

/** A product is new for 7 days after it was added with a link or file, or got one. */
export const isNew = (app) => !isComingSoon(app) && Date.now() - new Date(app.releasedAt) < NEW_FOR;

/** Finished tools first, then featured ones. */
export const byImportance = (a, b) => isComingSoon(a) - isComingSoon(b) || b.isFeatured - a.isFeatured;

const dateOf = (app) => new Date(app.releasedAt ?? app.createdAt);
const placeOf = (app) => app.trendRank ?? Number.MAX_SAFE_INTEGER;

/** The ways visitors can sort a list. The first one is the normal order. */
export const SORTS = {
  featured: byImportance,
  new: (a, b) => isComingSoon(a) - isComingSoon(b) || dateOf(b) - dateOf(a),
  trending: (a, b) => placeOf(a) - placeOf(b) || byImportance(a, b),
  name: (a, b) => a.name.localeCompare(b.name),
};
