// What search engines and link previews get to see. The server writes it into every page, and
// the browser updates it when a visitor moves to another page, both from the functions below.
// `site` is { origin, content, types, organization }.
import { contentOf } from './content.js';
import { excerpt, parse } from './markdown.js';
import { fileSize, inSentence, isComingSoon, picturesOf, typeOf } from './types.js';

export function siteName(site) {
  const { nameStart, nameEnd } = contentOf(site.content, 'brand');
  return nameStart + nameEnd;
}

const absolute = (site, url) => (url?.startsWith('/') ? site.origin + url : url);
const iso = (date) => (date ? new Date(date).toISOString() : undefined);

function publisher(site) {
  const { name, logo, profiles } = site.organization;
  return {
    '@type': 'Organization',
    '@id': `${site.origin}/#organization`,
    name: name || siteName(site),
    url: `${site.origin}/`,
    logo: absolute(site, logo || '/logo.png'),
    ...(profiles.length > 0 && { sameAs: profiles }),
  };
}

const breadcrumbs = (site, trail) => ({
  '@type': 'BreadcrumbList',
  itemListElement: [['Home', '/'], ...trail].map(([name, path], index) => ({
    '@type': 'ListItem', position: index + 1, name, item: site.origin + path,
  })),
});

const faqPage = (faqs) => faqs?.length > 0 && {
  '@type': 'FAQPage',
  mainEntity: faqs.map(({ question, answer }) => ({
    '@type': 'Question', name: question, acceptedAnswer: { '@type': 'Answer', text: excerpt(answer, 5000) },
  })),
};

const itemList = (site, items) => ({
  '@type': 'ItemList',
  itemListElement: items.map(([name, path], index) => ({ '@type': 'ListItem', position: index + 1, name, url: site.origin + path })),
});

const collection = (site, path, name, description, items) => ({
  '@type': 'CollectionPage', name, description, url: site.origin + path, mainEntity: itemList(site, items),
});

const productItems = (apps) => apps.map((app) => [app.name, `/app/${app.appSlug}`]);

/** Own search texts win over the ones made from the page. */
function meta(site, { title, description, path, image, seo = {}, kind = 'website', dates, schema = [] }) {
  return {
    title: seo.metaTitle || (title === siteName(site) ? title : `${title} | ${siteName(site)}`),
    description: seo.metaDescription || excerpt(description),
    path,
    image: absolute(site, seo.shareImage || image || site.organization.shareImage || '/share.png'),
    kind,
    dates,
    noindex: Boolean(seo.isNoindex),
    schema: schema.filter(Boolean),
  };
}

export function homeMeta(site, apps) {
  const hero = contentOf(site.content, 'hero');
  const layout = contentOf(site.content, 'layout').sections;
  return meta(site, {
    title: siteName(site),
    description: hero.text,
    path: '/',
    seo: hero,
    schema: [
      publisher(site),
      { '@type': 'WebSite', '@id': `${site.origin}/#website`, name: siteName(site), url: `${site.origin}/`, publisher: { '@id': `${site.origin}/#organization` } },
      apps?.length > 0 && itemList(site, productItems(apps)),
      layout.some((section) => section.id === 'questions' && section.show) && faqPage(contentOf(site.content, 'homeQuestions').questions),
    ],
  });
}

/** A page whose text is one group of shared/content.js. */
export function textMeta(site, key, path, { items, noindex } = {}) {
  const page = contentOf(site.content, key);
  return meta(site, {
    title: page.title,
    description: page.intro || page.sections?.[0]?.text || '',
    path,
    seo: { ...page, isNoindex: noindex || page.isNoindex },
    schema: [breadcrumbs(site, [[page.title, path]]), items && collection(site, path, page.title, page.intro, items)],
  });
}

export function typeMeta(site, type, apps, options = {}) {
  const path = `/tools/${type.slug}`;
  return meta(site, {
    title: type.plural,
    description: type.intro,
    path,
    seo: { ...type, isNoindex: options.noindex },
    schema: [breadcrumbs(site, [[type.plural, path]]), collection(site, path, type.plural, type.intro, productItems(apps))],
  });
}

export function categoryMeta(site, category, apps, options = {}) {
  const type = typeOf(site.types, category.section);
  const path = `/category/${category.slug}`;
  const description = category.description || `Free ${inSentence(type.plural)} for ${category.name.toLowerCase()}.`;
  return meta(site, {
    title: category.name,
    description,
    path,
    seo: { ...category, isNoindex: category.isNoindex || options.noindex },
    schema: [
      breadcrumbs(site, [[type.plural, `/tools/${type.slug}`], [category.name, path]]),
      collection(site, path, category.name, excerpt(description), productItems(apps)),
    ],
  });
}

export function productMeta(site, app, category) {
  const pictures = picturesOf(app);
  const type = typeOf(site.types, app.section);
  const path = `/app/${app.appSlug}`;
  const description = app.metaDescription || excerpt(app.description || app.content || `${app.name}: free ${inSentence(type.name)}.`);
  return meta(site, {
    title: category ? `${app.name} - ${category.name}` : app.name,
    description,
    path,
    image: pictures[0],
    seo: app,
    schema: [
      breadcrumbs(site, [
        [type.plural, `/tools/${type.slug}`],
        ...(category ? [[category.name, `/category/${category.slug}`]] : []),
        [app.name, path],
      ]),
      // Only finished products can be described as software people can get.
      !isComingSoon(app) && {
        '@type': type.schemaType,
        name: app.name,
        description,
        url: site.origin + path,
        applicationCategory: 'UtilitiesApplication',
        ...(type.platform && { operatingSystem: type.platform }),
        ...(type.schemaType === 'WebApplication' ? { browserRequirements: 'Requires JavaScript', ...(app.link && { sameAs: app.link }) } : { downloadUrl: app.file?.url ?? app.link }),
        ...(app.file?.size > 0 && { fileSize: fileSize(app.file.size) }),
        ...(app.version && { softwareVersion: app.version }),
        ...(app.requirements && { softwareRequirements: app.requirements }),
        ...(app.features?.length > 0 && { featureList: app.features }),
        ...(pictures.length > 0 && { image: absolute(site, pictures[0]), screenshot: pictures.map((url) => absolute(site, url)) }),
        datePublished: iso(app.createdAt),
        dateModified: iso(app.updatedAt),
        offers: { '@type': 'Offer', price: 0, priceCurrency: 'USD' },
        publisher: publisher(site),
      },
      faqPage(app.faqs),
    ],
  });
}

export function productLegalMeta(site, app, doc) {
  return meta(site, {
    title: `${doc.title} - ${app.name}`,
    description: doc.headline || doc.title,
    path: `/legal/${app.appSlug}/${doc.slug}`,
    // Nearly the same text for every product, so it stays out of search results.
    seo: { isNoindex: true },
  });
}

export function postMeta(site, post) {
  const path = `/blog/${post.slug}`;
  const blog = contentOf(site.content, 'blog');
  const description = post.metaDescription || post.summary || excerpt(post.content);
  const image = absolute(site, post.shareImage || post.coverImage || '/share.png');
  const changed = post.updatedAt > post.publishedAt ? post.updatedAt : post.publishedAt;
  // Search engines only show a video that has a picture and a description.
  const videos = post.coverImage ? parse(post.content).filter((block) => block.type === 'video' && block.alt) : [];
  return meta(site, {
    title: post.title,
    description,
    path,
    image: post.coverImage,
    seo: post,
    kind: 'article',
    dates: [iso(post.publishedAt), iso(changed)],
    schema: [
      breadcrumbs(site, [[blog.title, '/blog'], [post.title, path]]),
      {
        '@type': 'BlogPosting',
        headline: post.title,
        description,
        image,
        datePublished: iso(post.publishedAt),
        dateModified: iso(changed),
        author: post.author ? { '@type': 'Person', name: post.author } : publisher(site),
        publisher: publisher(site),
        mainEntityOfPage: site.origin + path,
        ...(post.topic && { articleSection: post.topic }),
      },
      ...videos.map((video) => ({
        '@type': 'VideoObject',
        name: video.alt,
        description: video.alt,
        contentUrl: absolute(site, video.src),
        thumbnailUrl: absolute(site, post.coverImage),
        uploadDate: iso(post.publishedAt),
      })),
      faqPage(post.faqs),
    ],
  });
}

/** The same information as tags: [name, attributes, text]. */
export function headTags(site, page) {
  const url = site.origin + page.path;
  const tag = (key, name, content) => content && ['meta', { [key]: name, content }];
  return [
    tag('name', 'description', page.description),
    tag('name', 'robots', page.noindex ? 'noindex, follow' : 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1'),
    !page.noindex && ['link', { rel: 'canonical', href: url }],
    tag('property', 'og:type', page.kind),
    tag('property', 'og:site_name', siteName(site)),
    tag('property', 'og:title', page.title),
    tag('property', 'og:description', page.description),
    tag('property', 'og:url', url),
    tag('property', 'og:image', page.image),
    tag('property', 'og:image:alt', page.title),
    tag('property', 'article:published_time', page.dates?.[0]),
    tag('property', 'article:modified_time', page.dates?.[1]),
    tag('name', 'twitter:card', 'summary_large_image'),
    page.schema.length > 0 && ['script', { type: 'application/ld+json' }, JSON.stringify({ '@context': 'https://schema.org', '@graph': page.schema })],
  ].filter(Boolean);
}
