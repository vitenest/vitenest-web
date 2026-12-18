// Lets AI assistants in the browser use this site: https://developer.chrome.com/docs/ai/webmcp
// Still a trial in Chrome, so every browser without it simply skips this.
import { excerpt } from '../../shared/markdown';
import { isComingSoon, typeOf } from '../../shared/types';
import { api } from '../common/api';

const summary = (app, types) => ({
  name: app.name,
  type: typeOf(types, app.section).name,
  description: excerpt(app.description, 200),
  available: !isComingSoon(app),
  page: `${window.location.origin}/app/${app.appSlug}`,
});

const text = (input, key) => String(input?.[key] ?? '').trim();

/** Registers the tools and returns a function that removes them again. */
export function registerTools({ types, name, navigate }) {
  const context = document.modelContext ?? navigator.modelContext; // it moved between versions of Chrome
  if (!context?.registerTool) return undefined;
  const controller = new AbortController();

  const tools = [
    {
      name: 'search_tools',
      description: `Search the free websites, apps and software on ${name}. Without a query it lists everything.`,
      inputSchema: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'What the tool should do, for example "merge pdf"' },
          type: { type: 'string', enum: types.map((type) => type.name), description: 'Only this type of product' },
        },
      },
      annotations: { readOnlyHint: true },
      async execute(input) {
        const words = text(input, 'query').toLowerCase().split(/\s+/).filter(Boolean);
        const apps = (await api('/api/apps')).filter((app) => {
          const searched = `${app.name} ${app.description}`.toLowerCase();
          return words.every((word) => searched.includes(word))
            && (!input?.type || typeOf(types, app.section).name === input.type);
        });
        return JSON.stringify(apps.slice(0, 20).map((app) => summary(app, types)));
      },
    },
    {
      name: 'get_tool',
      description: 'Get the features, requirements, questions and link of one tool.',
      inputSchema: {
        type: 'object',
        properties: { page: { type: 'string', description: 'The page address from search_tools' } },
        required: ['page'],
      },
      annotations: { readOnlyHint: true },
      async execute(input) {
        const slug = text(input, 'page').split('/').filter(Boolean).pop() ?? '';
        const app = await api(`/api/apps/${encodeURIComponent(slug)}`);
        return JSON.stringify({
          ...summary(app, types), link: app.link, download: app.file?.url, features: app.features, requirements: app.requirements, questions: app.faqs,
        });
      },
    },
    {
      name: 'search_blog',
      description: `Search the guides and news on the blog of ${name}. Without a query it lists the newest.`,
      inputSchema: {
        type: 'object',
        properties: { query: { type: 'string', description: 'A topic, for example "pdf"' } },
      },
      annotations: { readOnlyHint: true },
      async execute(input) {
        const words = text(input, 'query').toLowerCase().split(/\s+/).filter(Boolean);
        const posts = (await api('/api/posts')).filter((post) => {
          const searched = `${post.title} ${post.summary} ${post.topic}`.toLowerCase();
          return words.every((word) => searched.includes(word));
        });
        return JSON.stringify(posts.slice(0, 20).map((post) => ({
          title: post.title, summary: post.summary, published: post.publishedAt, page: `${window.location.origin}/blog/${post.slug}`,
        })));
      },
    },
    {
      // The visitor reads and sends the request, not the assistant.
      name: 'prepare_tool_request',
      description: 'Open the request form with an idea for a new tool filled in. The user checks it and sends it.',
      inputSchema: {
        type: 'object',
        properties: { idea: { type: 'string', description: 'Short name of the wanted tool' } },
        required: ['idea'],
      },
      async execute(input) {
        navigate(`/request?idea=${encodeURIComponent(text(input, 'idea').slice(0, 200))}`);
        return 'The request form is open. Ask the user to check and send it.';
      },
    },
  ];

  for (const tool of tools) {
    Promise.resolve(context.registerTool(tool, { signal: controller.signal })).catch(() => {});
  }
  return () => controller.abort();
}
