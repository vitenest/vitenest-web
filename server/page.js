import fs from 'node:fs/promises';
import path from 'node:path';
import { contentOf } from '../shared/content.js';
import { legalDocs } from '../shared/legal.js';
import { excerpt, parse } from '../shared/markdown.js';
import {
  categoryMeta, headTags, homeMeta, postMeta, productLegalMeta, productMeta, siteName, textMeta, typeMeta,
} from '../shared/seo.js';
import { buttonsOf, byImportance, isComingSoon, picturesOf, typeOf } from '../shared/types.js';
import { usedIcons } from './icons.js';
import { getPost, listPosts } from './routes/blog.js';
import { getApp, listApps, listCategories, listTypes } from './routes/catalog.js';
import { savedContent } from './routes/content.js';
import { getSettings } from './settings.js';

const TEXT_PAGES = ['about', 'contact', 'support', 'advertise', 'request', 'privacy', 'terms', 'disclaimer'];

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (text) => String(text ?? '').replace(/[&<>"']/g, (char) => ESCAPES[char]);
/** JSON inside a script tag: "<" is the only character that could end the tag. */
const json = (value) => JSON.stringify(value).replaceAll('<', '\\u003c');

// ── Markdown as HTML ─────────────────────────────────────────────────────────

const inline = (nodes) => nodes.map((node) => {
  if (typeof node === 'string') return esc(node);
  if (node.type === 'code') return `<code>${esc(node.text)}</code>`;
  if (node.type === 'link') return `<a href="${esc(node.href)}">${inline(node.children)}</a>`;
  return `<${node.type}>${inline(node.children)}</${node.type}>`;
}).join('');

const row = (cells, tag) => `<tr>${cells.map((cell) => `<${tag}>${inline(cell)}</${tag}>`).join('')}</tr>`;

const BLOCKS = {
  heading: (b) => `<h${b.level} id="${esc(b.id)}">${inline(b.children)}</h${b.level}>`,
  paragraph: (b) => `<p>${b.lines.map(inline).join('<br>')}</p>`,
  list: (b) => `<${b.ordered ? 'ol' : 'ul'}>${b.items.map((item) => `<li>${inline(item)}</li>`).join('')}</${b.ordered ? 'ol' : 'ul'}>`,
  quote: (b) => `<blockquote>${b.lines.map((line) => `<p>${inline(line)}</p>`).join('')}</blockquote>`,
  code: (b) => `<pre><code>${esc(b.text)}</code></pre>`,
  image: (b) => `<img src="${esc(b.src)}" alt="${esc(b.alt)}">`,
  video: (b) => `<video src="${esc(b.src)}" aria-label="${esc(b.alt)}" controls preload="metadata"></video>`,
  rule: () => '<hr>',
  table: (b) => `<table>${b.head ? `<thead>${row(b.head, 'th')}</thead>` : ''}<tbody>${b.rows.map((r) => row(r, 'td')).join('')}</tbody></table>`,
};

const markdown = (text) => parse(text).map((block) => BLOCKS[block.type](block)).join('');

// ── Page text for readers that do not run JavaScript. The app replaces it. ──

const head = (title, intro) => `<h1>${esc(title)}</h1>${intro ? `<p>${esc(intro)}</p>` : ''}`;
const links = (items) => `<ul>${items.map(([label, href, note]) => `<li><a href="${esc(href)}">${esc(label)}</a>${note ? `: ${esc(note)}` : ''}</li>`).join('')}</ul>`;
const products = (apps) => links(apps.map((app) => [app.name, `/app/${app.appSlug}`, app.description]));
const questions = (faqs) => faqs.map(({ question, answer }) => `<h3>${esc(question)}</h3>${markdown(answer)}`).join('');

function shell(site, main) {
  const menus = contentOf(site.content, 'menus');
  const items = (list) => links(list.map((item) => [item.label, item.link]));
  return `<div class="shell container page"><nav>${items(menus.header)}</nav><main>${main}</main><footer>${items(menus.footer)}</footer></div>`;
}

// ── Routes ───────────────────────────────────────────────────────────────────

/** What a page needs: { status, meta, main, preload } or { redirect }. */
async function resolve(db, site, url) {
  const { pathname, searchParams } = url;
  const [first, second, third, ...rest] = pathname.split('/').slice(1).map((part) => {
    try { return decodeURIComponent(part); } catch { return ''; }
  });
  const { content, types } = site;
  const missing = { status: 404, meta: { ...textMeta(site, 'notFound', pathname, { noindex: true }), schema: [] }, main: head(contentOf(content, 'notFound').title, contentOf(content, 'notFound').text), preload: {} };
  if (rest.length) return missing;

  const [apps, categories] = await Promise.all([listApps(db), listCategories(db)]);
  apps.sort(byImportance);
  const lists = { '/api/apps': apps, '/api/categories': categories };
  const listed = apps.filter((app) => !app.isNoindex);

  if (!first) {
    const posts = await listPosts(db);
    const hero = contentOf(content, 'hero');
    const faq = contentOf(content, 'homeQuestions');
    const main = head(`${hero.line1} ${hero.line2}`, hero.text)
      + types.map((type) => [type, apps.filter((app) => app.section === type.key)]).filter(([, group]) => group.length)
        .map(([type, group]) => `<h2><a href="/tools/${esc(type.slug)}">${esc(type.plural)}</a></h2>${products(group)}`).join('')
      + `<h2>${esc(contentOf(content, 'categories').title)}</h2>${links(categories.map((c) => [c.name, `/category/${c.slug}`]))}`
      + (posts.length ? `<h2>${esc(contentOf(content, 'homeBlog').title)}</h2>${links(posts.slice(0, 3).map((p) => [p.title, `/blog/${p.slug}`]))}` : '')
      + `<h2>${esc(faq.title)}</h2>${questions(faq.questions)}`;
    return { meta: homeMeta(site, listed), main, preload: { ...lists, '/api/posts': posts } };
  }

  if (first === 'tools' && !third) {
    // Addresses from before types and categories had their own pages.
    const oldType = types.find((type) => type.key === searchParams.get('section'));
    const oldCategory = categories.find((category) => category.id === searchParams.get('category'));
    if (oldCategory) return { redirect: `/category/${oldCategory.slug}` };
    if (oldType) return { redirect: `/tools/${oldType.slug}` };
    const noindex = searchParams.has('q');
    if (!second) {
      const page = contentOf(content, 'tools');
      return { meta: textMeta(site, 'tools', '/tools', { noindex, items: listed.map((app) => [app.name, `/app/${app.appSlug}`]) }), main: head(page.title, page.intro) + products(apps), preload: lists };
    }
    const type = types.find((t) => t.slug === second);
    if (!type) return missing;
    const group = apps.filter((app) => app.section === type.key);
    return { meta: typeMeta(site, type, group, { noindex: noindex || !group.length }), main: head(type.plural, type.intro) + products(group), preload: lists };
  }

  if (first === 'category' && second && !third) {
    const category = categories.find((c) => c.slug === second);
    if (!category) return missing;
    const group = apps.filter((app) => app.categoryId === category.id);
    return {
      // An empty page has nothing to rank with, so it waits until it has products.
      meta: categoryMeta(site, category, group, { noindex: searchParams.has('q') || !group.length }),
      main: head(category.name) + markdown(category.description) + products(group),
      preload: lists,
    };
  }

  if (first === 'app' && second && !third) {
    const app = await getApp(db, second);
    if (!app) return missing;
    const category = categories.find((c) => c.id === app.categoryId);
    const words = contentOf(content, 'words');
    const main = head(app.name, app.description)
      + `<p>${isComingSoon(app) ? esc(words.comingSoon) : buttonsOf(app, typeOf(types, app.section), words).map(({ href, label }) => `<a href="${esc(href)}">${esc(label)}</a>`).join(' ')}</p>`
      + (app.features.length ? `<h2>${esc(words.features)}</h2><ul>${app.features.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>` : '')
      + markdown(app.content)
      + (app.faqs.length ? `<h2>${esc(words.questions)}</h2>${questions(app.faqs)}` : '')
      + products(apps.filter((other) => other.id !== app.id && other.categoryId === app.categoryId).slice(0, 3));
    return { meta: productMeta(site, app, category), main, preload: { ...lists, [`/api/apps/${encodeURIComponent(second)}`]: app } };
  }

  if (first === 'legal' && second && third) {
    const app = await getApp(db, second);
    const doc = app && legalDocs(content, app).find((d) => d.slug === third);
    if (!doc) return missing;
    return { meta: productLegalMeta(site, app, doc), main: head(doc.title, doc.headline) + markdown(doc.content), preload: { [`/api/apps/${encodeURIComponent(second)}`]: app } };
  }

  if (first === 'blog' && !third) {
    if (!second) {
      const posts = await listPosts(db);
      const page = contentOf(content, 'blog');
      return {
        meta: textMeta(site, 'blog', '/blog', { noindex: !posts.length, items: posts.map((p) => [p.title, `/blog/${p.slug}`]) }),
        main: head(page.title, page.intro) + links(posts.map((p) => [p.title, `/blog/${p.slug}`, p.summary])),
        preload: { '/api/posts': posts },
      };
    }
    const post = await getPost(db, second);
    if (!post) return missing;
    return {
      meta: postMeta(site, post),
      main: head(post.title, post.summary) + markdown(post.content) + questions(post.faqs) + products(apps.filter((app) => post.productIds.includes(app.id))),
      preload: { ...lists, [`/api/posts/${encodeURIComponent(second)}`]: post },
    };
  }

  if (first === 'categories' && !second) {
    const page = contentOf(content, 'categories');
    const items = categories.map((c) => [c.name, `/category/${c.slug}`]);
    return { meta: textMeta(site, 'categories', '/categories', { items }), main: head(page.title, page.intro) + links(items), preload: lists };
  }

  if (TEXT_PAGES.includes(first) && !second) {
    const page = contentOf(content, first);
    const body = page.sections ? page.sections.map((s) => `<h2>${esc(s.heading)}</h2>${markdown(s.text)}`).join('') : markdown(page.sideText);
    return { meta: textMeta(site, first, `/${first}`), main: head(page.title, page.intro) + body, preload: {} };
  }
  return missing;
}

// ── Output ───────────────────────────────────────────────────────────────────

const tagManager = (id) => [
  `<script>(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s);j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${id}');</script>`,
  `<noscript><iframe src="https://www.googletagmanager.com/ns.html?id=${id}" height="0" width="0" style="display:none;visibility:hidden"></iframe></noscript>`,
];

export async function loadSite(db, config) {
  const [content, types, settings, icons] = await Promise.all([savedContent(db), listTypes(db), getSettings(db), usedIcons(db)]);
  const { google, organization } = settings;
  return {
    google,
    site: {
      origin: config.siteUrl,
      content,
      types,
      icons,
      organization,
      captcha: { mode: google.captcha, siteKey: google.captcha === 'off' ? '' : google.captchaSiteKey },
    },
  };
}

const newest = (...dates) => {
  const times = dates.flat().filter(Boolean).map((date) => new Date(date).getTime());
  return times.length ? new Date(Math.max(...times)) : null;
};

/**
 * Every page that search engines should know, as { url, date, images }. Read from the database each
 * time, so new products and posts are in the sitemap at once. A list is as new as its newest item.
 */
export async function listPages(db, config) {
  const [{ site }, apps, categories, posts] = await Promise.all([loadSite(db, config), listApps(db), listCategories(db), listPosts(db)]);
  const visible = (key) => !contentOf(site.content, key).isNoindex;
  const appsIn = (key, id) => apps.filter((app) => app[key] === id);
  const datesOf = (items) => items.map((item) => item.updatedAt);
  // A planned post is changed for the last time before visitors can see it.
  const postDate = (post) => newest(post.updatedAt, post.publishedAt);
  const pages = [
    visible('hero') && ['/', newest(datesOf(apps), posts.map(postDate))],
    visible('tools') && ['/tools', newest(datesOf(apps))],
    ...site.types.map((type) => [type, appsIn('section', type.key)]).filter(([, group]) => group.length)
      .map(([type, group]) => [`/tools/${type.slug}`, newest(datesOf(group))]),
    visible('categories') && ['/categories', newest(datesOf(categories))],
    ...categories.map((category) => [category, appsIn('categoryId', category.id)]).filter(([category, group]) => !category.isNoindex && group.length)
      .map(([category, group]) => [`/category/${category.slug}`, newest(category.updatedAt, datesOf(group))]),
    ...apps.filter((app) => !app.isNoindex).map((app) => [`/app/${app.appSlug}`, newest(app.updatedAt), picturesOf(app)]),
    posts.length > 0 && visible('blog') && ['/blog', newest(posts.map(postDate))],
    ...posts.filter((post) => !post.isNoindex).map((post) => [`/blog/${post.slug}`, postDate(post), [post.coverImage]]),
    ...TEXT_PAGES.filter(visible).map((key) => [`/${key}`]),
  ].filter(Boolean);
  const absolute = (link) => (link.startsWith('/') ? config.siteUrl + link : link);
  return pages.map(([path, date = null, images = []]) => ({ url: absolute(path), date, images: images.filter(Boolean).map(absolute) }));
}

export function createPages({ db, config, dist }) {
  const template = (file) => fs.readFile(path.join(dist, file), 'utf8');
  const fill = (html, marker, text) => html.replace(marker, () => text);

  return {
    async admin(req, res) {
      const { site } = await loadSite(db, config);
      const html = fill(await template('admin/index.html'), '</head>', `<script type="application/json" id="site-data">${json({ site, preload: {} })}</script></head>`);
      res.set('Cache-Control', 'no-store').type('html').send(html);
    },

    async public(req, res) {
      const url = new URL(req.originalUrl.replace(/^\/+/, '/'), 'http://site');
      if (url.pathname !== '/' && url.pathname.endsWith('/')) return res.redirect(301, url.pathname.replace(/\/+$/, '') + url.search);
      const oldTool = /^\/tool\/([^/]+)$/.exec(url.pathname);
      if (oldTool) return res.redirect(301, `/app/${oldTool[1]}`);

      const { site, google } = await loadSite(db, config);
      const page = await resolve(db, site, url);
      if (page.redirect) return res.redirect(301, page.redirect);

      const tags = headTags(site, page.meta).map(([name, attributes, text]) => {
        const list = Object.entries(attributes).map(([key, value]) => ` ${key}="${esc(value)}"`).join('');
        return `<${name}${list} data-seo>${name === 'script' ? `${text.replaceAll('<', '\\u003c')}</script>` : ''}`;
      });
      const [gtmHead, gtmBody] = google.gtmId ? tagManager(google.gtmId) : ['', ''];
      let html = await template('index.html');
      html = fill(html, /<title>.*?<\/title>/, `<title>${esc(page.meta.title)}</title>`);
      html = fill(html, '</head>', [
        ...tags,
        google.searchConsole && `<meta name="google-site-verification" content="${esc(google.searchConsole)}">`,
        google.webmcpToken && `<meta http-equiv="origin-trial" content="${esc(google.webmcpToken)}">`,
        '<link rel="alternate" type="application/rss+xml" title="Blog" href="/blog/rss.xml">',
        `<script type="application/json" id="site-data">${json({ site, preload: page.preload })}</script>`,
        gtmHead,
        '</head>',
      ].filter(Boolean).join('\n'));
      html = fill(html, '<div id="root"></div>', `${gtmBody}<div id="root">${shell(site, page.main)}</div>`);
      res.status(page.status ?? 200).set('Cache-Control', 'no-cache').type('html').send(html);
    },

    async sitemap(req, res) {
      const pages = await listPages(db, config);
      res.type('application/xml').set('Cache-Control', 'no-cache').send(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${pages.map(({ url, date, images }) => `<url><loc>${esc(url)}</loc>${date ? `<lastmod>${date.toISOString()}</lastmod>` : ''}${images.map((image) => `<image:image><image:loc>${esc(image)}</image:loc></image:image>`).join('')}</url>`).join('\n')}
</urlset>`);
    },

    async rss(req, res) {
      const [{ site }, posts] = await Promise.all([loadSite(db, config), listPosts(db)]);
      const blog = contentOf(site.content, 'blog');
      res.type('application/rss+xml').send(`<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel><title>${esc(`${blog.title} | ${siteName(site)}`)}</title><link>${config.siteUrl}/blog</link><description>${esc(blog.intro)}</description>
${posts.slice(0, 30).map((post) => `<item><title>${esc(post.title)}</title><link>${config.siteUrl}/blog/${post.slug}</link><guid>${config.siteUrl}/blog/${post.slug}</guid><pubDate>${new Date(post.publishedAt).toUTCString()}</pubDate><description>${esc(post.summary)}</description></item>`).join('\n')}
</channel></rss>`);
    },

    /** A short guide to the site for AI assistants: https://llmstxt.org */
    async llms(req, res) {
      const [{ site }, apps, posts] = await Promise.all([loadSite(db, config), listApps(db), listPosts(db)]);
      const item = (name, link, note) => `- [${name}](${config.siteUrl}${link})${note ? `: ${excerpt(note, 200)}` : ''}`;
      const groups = site.types.map((type) => [type.plural, apps.filter((app) => app.section === type.key && !app.isNoindex)
        .map((app) => item(app.name, `/app/${app.appSlug}`, `${isComingSoon(app) ? 'Coming soon. ' : ''}${app.description}`))]);
      groups.push(['Blog', posts.filter((post) => !post.isNoindex).map((post) => item(post.title, `/blog/${post.slug}`, post.summary))]);
      groups.push(['More', TEXT_PAGES.map((key) => item(contentOf(site.content, key).title, `/${key}`))]);
      res.type('text/plain').send(`# ${siteName(site)}\n\n> ${excerpt(contentOf(site.content, 'hero').text, 300)}\n\n${groups
        .filter(([, items]) => items.length).map(([name, items]) => `## ${name}\n\n${items.join('\n')}`).join('\n\n')}\n`);
    },
  };
}
