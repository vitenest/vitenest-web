// Color has one meaning everywhere: blue is a website, green is an Android app,
// and yellow is an idea that does not exist yet.
export const isWebsite = (item) => item.section === 'Website';

/** Listings without a link are planned, not finished. */
export const isComingSoon = (app) => !app.link;

/** Switches an element and its icons to the Android color. Websites are the default. */
export const kindClass = (item) => (isWebsite(item) ? '' : 'is-android');
