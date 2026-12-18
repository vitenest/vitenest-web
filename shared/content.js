// Everything on the public website that can be edited under Page content in the admin panel.
// The website shows it, the server checks it and the editor builds its forms from it.
// The values here are the original text, used until an admin saves something else.

const line = (key, label, value, options) => ({ type: 'line', key, label, value, ...options });
const long = (key, label, value, options) => ({ type: 'long', key, label, value, ...options });
const link = (key, label, value, options) => ({ type: 'link', key, label, value, ...options });
const list = (key, label, item, fields, value, options) => ({ type: 'list', key, label, item, fields, value, ...options });

const FORMATTING = 'Leave an empty line between paragraphs. Start a line with "- " for a bullet. Links look like [this](/contact).';

/** How a page looks in search results and shared links. */
const searchFields = (title = '', description = '') => [
  line('metaTitle', 'Search title', title, { optional: true, hint: 'Shown as the link in Google. Empty uses the page title and the site name. Best under 60 characters.' }),
  long('metaDescription', 'Search description', description, { max: 500, hint: 'The text under the link in Google. Empty uses the introduction. Best at 120 to 160 characters.' }),
  { type: 'image', key: 'shareImage', label: 'Image for shared links', value: '', hint: 'Best at 1200 × 630 pixels.' },
  { type: 'switch', key: 'isNoindex', label: 'Hide from search engines', value: false },
];

const sections = (value) => list('sections', 'Sections', 'section', [
  line('heading', 'Heading', ''),
  long('text', 'Text', '', { hint: FORMATTING, rows: 5, max: 20_000 }),
], value.map(([heading, ...paragraphs]) => ({ heading, text: paragraphs.join('\n\n') })));

const pageHead = (title, intro) => [line('title', 'Title', title), long('intro', 'Introduction', intro)];

const CONTACT = 'Use the [contact form](/contact) or write to hello@vitenest.com.';

export const CONTENT = [
  // ── Whole website ────────────────────────────────────────
  {
    key: 'brand', area: 'Whole website', label: 'Name and footer', path: '/',
    fields: [
      line('nameStart', 'Name, first part', 'Vite', { max: 30 }),
      line('nameEnd', 'Name, second part', 'Nest', { max: 30, optional: true }),
      long('tagline', 'Description under the footer logo', 'ViteNest makes free websites, online tools and Android apps for everyday jobs, from PDFs and photos to notes and study. No account needed. Ads pay for the work, so everything stays free to use.', { optional: true }),
      line('copyright', 'Copyright text', 'ViteNest, a sub-brand of Vite International. All rights reserved.', { hint: '© and the current year are added for you.' }),
      line('creditText', 'Credit text', 'Developed by', { optional: true }),
      line('creditName', 'Credit name', 'Viterank', { optional: true, hint: 'Leave empty to hide the credit.' }),
      link('creditLink', 'Credit link', 'https://viterank.com', { optional: true }),
    ],
  },
  {
    key: 'menus', area: 'Whole website', label: 'Menus', path: '/',
    fields: [
      list('header', 'Top menu', 'link', [line('label', 'Text', ''), link('link', 'Link', '')], [
        { label: 'All tools', link: '/tools' },
        { label: 'Categories', link: '/categories' },
        { label: 'Blog', link: '/blog' },
        { label: 'About', link: '/about' },
        { label: 'Contact', link: '/contact' },
      ], { max: 6 }),
      line('buttonLabel', 'Button text', 'Request a tool', { max: 40 }),
      link('buttonLink', 'Button link', '/request'),
      list('footer', 'Footer links', 'link', [
        line('column', 'Column', '', { hint: 'Links with the same column name are shown together.' }),
        line('label', 'Text', ''),
        link('link', 'Link', ''),
      ], [
        ['Explore', 'All tools', '/tools'],
        ['Explore', 'Websites', '/tools/websites'],
        ['Explore', 'Android apps', '/tools/android-apps'],
        ['Explore', 'Categories', '/categories'],
        ['Company', 'About', '/about'],
        ['Company', 'Blog', '/blog'],
        ['Company', 'Contact', '/contact'],
        ['Company', 'Advertise', '/advertise'],
        ['Company', 'Request a tool', '/request'],
        ['Help and legal', 'Support', '/support'],
        ['Help and legal', 'Privacy Policy', '/privacy'],
        ['Help and legal', 'Terms of Service', '/terms'],
        ['Help and legal', 'Disclaimer', '/disclaimer'],
      ].map(([column, label, url]) => ({ column, label, link: url }))),
    ],
  },
  {
    key: 'words', area: 'Whole website', label: 'Buttons and labels', path: '/tools',
    fields: [
      line('idea', 'Label for a visitor’s idea', 'Your idea'),
      line('new', 'Label on the icon of a new product, for 7 days', 'New', { max: 12 }),
      line('comingSoon', 'Label for an unfinished tool', 'Coming soon'),
      line('wantFirst', 'Button on an unfinished tool', 'I want this first'),
      line('download', 'Button for a file you uploaded', 'Download'),
      line('playStore', 'Button for a Google Play link', 'Download from Play Store'),
      line('appStore', 'Button for an App Store link', 'Download from the App Store'),
      line('details', 'Button to a tool’s page', 'Details'),
      line('features', 'Heading for features on a tool’s page', 'What it does'),
      line('questions', 'Heading for questions on a tool’s page', 'Questions'),
      line('related', 'Heading for similar tools', 'You may also like'),
      line('requirements', 'Label for requirements', 'Runs on'),
      line('version', 'Label for the version', 'Version'),
      line('updated', 'Label for the date', 'Updated'),
    ],
  },
  {
    key: 'notFound', area: 'Whole website', label: 'Page not found', path: '/not-found',
    fields: [
      line('title', 'Title', 'Nothing here'),
      long('text', 'Text', 'This page does not exist or has moved.'),
      line('button', 'Button text', 'See all tools'),
    ],
  },

  // ── Home page ────────────────────────────────────────────
  {
    key: 'layout', area: 'Home page', label: 'Sections and order', path: '/',
    fields: [
      {
        type: 'order',
        key: 'sections',
        label: 'Sections below the top of the page',
        hint: 'Untick a section to hide it. Use the arrows to move it.',
        options: [
          ['categories', 'Categories'],
          ['websites', 'Websites'],
          ['android', 'Android apps'],
          ['more', 'Your other product types'],
          ['ads', 'How ads pay'],
          ['steps', 'How it works'],
          ['ideas', 'Ideas'],
          ['blog', 'Latest blog posts'],
          ['questions', 'Questions and newsletter'],
        ],
        value: ['categories', 'websites', 'android', 'more', 'ads', 'steps', 'ideas', 'blog', 'questions'].map((id) => ({ id, show: true })),
      },
    ],
  },
  {
    key: 'hero', area: 'Home page', label: 'Top of the page', path: '/',
    fields: [
      line('line1', 'Headline, first line', 'Free tools,', { max: 60 }),
      line('line2', 'Headline, second line', 'all in one nest.', { max: 60, optional: true }),
      long('text', 'Text', 'We make websites, online tools and Android apps that anyone can use.'),
      line('ready', 'Added once a tool is finished', 'Open one and start.', { optional: true }),
      line('soon', 'Added while everything is coming soon', 'See what is coming and tell us what you need.', { optional: true }),
      line('placeholder', 'Hint in the search box', 'What do you need to do?'),
      line('button', 'Search button', 'Search', { max: 40 }),
      ...searchFields('ViteNest | Free websites, tools and Android apps', 'Free websites, online tools and Android apps from ViteNest. No account needed.'),
    ],
  },
  {
    key: 'homeCategories', area: 'Home page', label: 'Categories', path: '/',
    note: 'Choose which categories appear here under Categories, with “Feature on the home page”.',
    fields: [
      line('title', 'Title', 'Start with the job'),
      long('text', 'Text', 'Choose what you are working on and see the tools made for it.'),
      line('all', 'Link to everything in a category', 'View all {type}', { hint: '{type} becomes "websites", "Android apps" and so on.' }),
      line('scroll', 'Button when there is more below', 'Scroll for more'),
      line('empty', 'Text for a category without tools', 'The first tools for this are on their way.'),
    ],
  },
  {
    key: 'homeWebsites', area: 'Home page', label: 'Websites', path: '/#websites',
    fields: [
      line('title', 'Title', 'Websites, ready in a tab'),
      long('text', 'Text', 'Nothing to install. Switch between them to see what each one does.'),
      line('soonTitle', 'Title while all are coming soon', 'Websites on the way'),
      line('all', 'Link to all websites', 'See all websites'),
      line('emptyTitle', 'Title when none are listed', 'The first websites are on their way'),
      long('emptyText', 'Text when none are listed', 'Tell us which one you would use, and it may be next.'),
      line('emptyButton', 'Button when none are listed', 'Request a website'),
    ],
  },
  {
    key: 'homeAndroid', area: 'Home page', label: 'Android apps', path: '/#android-apps',
    fields: [
      line('title', 'Title', 'Android apps, one tap away'),
      long('text', 'Text', 'Keep the tools you use every day on your home screen.'),
      line('soonTitle', 'Title while all are coming soon', 'Android apps on the way'),
      long('soonText', 'Text while all are coming soon', 'Tell us which one you want on your home screen first.'),
      line('all', 'Link to all apps', 'See all Android apps'),
      long('empty', 'Text when none are listed', 'The first apps are on their way. [Request one](/request)'),
    ],
  },
  {
    key: 'homeAds', area: 'Home page', label: 'How ads pay', path: '/',
    fields: [
      line('title', 'Title', 'Ads pay, so you don’t'),
      long('text', 'Text', 'Our websites and apps set aside a few spaces for ads. Those ads cover the cost of building and running every tool in the nest.\n\nHave something to promote? One request can reach one site, one app or several.', { hint: FORMATTING, rows: 5 }),
      line('linkLabel', 'Link text', 'See how advertising works', { optional: true }),
      link('link', 'Link', '/advertise', { optional: true }),
    ],
  },
  {
    key: 'homeSteps', area: 'Home page', label: 'How it works', path: '/',
    fields: [
      line('title', 'Title', 'From your idea to a free tool'),
      list('steps', 'Steps', 'step', [line('title', 'Title', ''), long('text', 'Text', '')], [
        { title: 'You ask', text: 'Tell us about a job that should be easier. One sentence is enough, and you do not need an account.' },
        { title: 'We build', text: 'We read every request and choose what to make next. Some become websites, others become Android apps.' },
        { title: 'Everyone uses it', text: 'The finished tool joins the nest, free for you and for anyone else with the same problem.' },
      ], { fixed: true, hint: 'The drawing beside the text has three stages, so there are always three steps.' }),
    ],
  },
  {
    key: 'homeIdeas', area: 'Home page', label: 'Ideas', path: '/#ideas',
    fields: [
      line('title', 'Title', 'What is missing from the nest?'),
      long('text', 'Text', 'Pick an idea to ask for it, or send us your own.'),
      line('button', 'Button text', 'Send your own'),
      {
        type: 'lines',
        key: 'ideas',
        label: 'Ideas',
        hint: 'One per line. They move across the page in two rows, so use at least 10.',
        value: [
          'PDF to Word', 'Build a resume', 'Remove a background', 'Loan calculator', 'Trim audio', 'Merge photos',
          'Make an invoice', 'Pick a color', 'Compress a video', 'Age calculator', 'Text from a photo', 'Split a bill',
          'Typing test', 'Track a habit',
        ],
      },
    ],
  },
  {
    key: 'homeBlog', area: 'Home page', label: 'Latest blog posts', path: '/',
    note: 'This section appears once a post is published.',
    fields: [line('title', 'Title', 'From the blog'), line('all', 'Link to all posts', 'All posts')],
  },
  {
    key: 'homeQuestions', area: 'Home page', label: 'Questions and newsletter', path: '/',
    fields: [
      line('title', 'Title', 'Questions'),
      list('questions', 'Questions', 'question', [line('question', 'Question', ''), long('answer', 'Answer', '')], [
        { question: 'Is everything really free?', answer: 'Yes. Ads on our websites and apps pay for them, so there is nothing to buy.' },
        { question: 'Do I need an account?', answer: 'No. ViteNest has no visitor accounts. Open a tool and use it.' },
        { question: 'Can you build a tool I need?', answer: 'Maybe! Send it through the [request form](/request). We read every request and pick what to build from them.' },
        { question: 'Where do I get the Android apps?', answer: 'Each app has its own page here with a button that takes you to the download.' },
      ]),
      line('mailTitle', 'Newsletter title', 'New tools by email'),
      long('mailText', 'Newsletter text', 'Leave your email and we will write when something new is out.'),
      line('mailButton', 'Newsletter button', 'Keep me posted'),
      line('mailDoneTitle', 'Title after signing up', 'You are on the list'),
      long('mailDoneText', 'Text after signing up', 'We will email you when a new tool is ready.'),
    ],
  },

  // ── Other pages ──────────────────────────────────────────
  {
    key: 'tools', area: 'Other pages', label: 'All tools', path: '/tools',
    fields: [
      ...pageHead('All tools and apps', 'Every free website, tool and Android app on ViteNest.'),
      line('placeholder', 'Hint in the search box', 'Search by name or description'),
      line('everything', 'Filter for everything', 'Everything'),
      line('allCategories', 'Filter for all categories', 'All categories'),
      line('sortFeatured', 'Sort button: normal order', 'Featured', { max: 20 }),
      line('sortNew', 'Sort button: newest first', 'New', { max: 20 }),
      line('sortTrending', 'Sort button: most visited this week', 'Trending', { max: 20 }),
      line('sortName', 'Sort button: by name', 'A to Z', { max: 20 }),
      line('emptyTitle', 'Title when nothing is found', 'Nothing matches'),
      long('emptyText', 'Text when nothing is found', 'Try a shorter search or a different category.'),
      ...searchFields(),
    ],
  },
  {
    key: 'categories', area: 'Other pages', label: 'Categories', path: '/categories',
    fields: [
      ...pageHead('Categories', 'Find a tool by what it does.'),
      ...searchFields(),
    ],
  },
  {
    key: 'blog', area: 'Other pages', label: 'Blog', path: '/blog',
    note: 'This is the page that lists all posts. Write the posts themselves under Blog.',
    fields: [
      ...pageHead('Blog', 'Tips, guides and news about our tools.'),
      line('empty', 'Text while there are no posts', 'The first post is on its way.'),
      line('products', 'Heading for tools below a post', 'Tools from this post'),
      ...searchFields(),
    ],
  },
  {
    key: 'about', area: 'Other pages', label: 'About', path: '/about',
    fields: [
      ...pageHead('About ViteNest', 'ViteNest is the home of our free websites, online tools and Android apps.'),
      sections([
        ['How it stays free', 'Ads on our websites and apps cover the cost of building and running them. We do not charge for the tools.'],
        ['How we choose what to build', 'Many ideas come from visitors. If something is missing, [request a tool](/request).'],
        ['Work with us', 'To promote your product on our websites and apps, see [advertising](/advertise). For anything else, [contact us](/contact).'],
      ]),
      ...searchFields(),
    ],
  },
  {
    key: 'contact', area: 'Other pages', label: 'Contact', path: '/contact',
    fields: [
      ...pageHead('Contact us', 'Questions, problems or advertising: write to us here or at hello@vitenest.com.'),
      line('sideTitle', 'Heading beside the form', 'There may be a faster way'),
      long('sideText', 'Text beside the form', '- Something is broken? [See quick fixes](/support)\n- Want a new tool? [Request it](/request)\n- Have a product to promote? [See ad options](/advertise)', { hint: FORMATTING, rows: 5 }),
      line('nameLabel', 'Name field', 'Name'),
      line('emailLabel', 'Email field', 'Email'),
      line('messageLabel', 'Message field', 'Message'),
      line('button', 'Button text', 'Send message'),
      line('doneTitle', 'Title after sending', 'Message sent'),
      long('doneText', 'Text after sending', 'Thank you. We will reply to the email address you gave.'),
      ...searchFields(),
    ],
  },
  {
    key: 'request', area: 'Other pages', label: 'Request a tool', path: '/request',
    fields: [
      ...pageHead('Request a tool', 'Tell us what you need. We read every request and choose what to build from them.'),
      line('sideTitle', 'Heading beside the form', 'What helps us build it'),
      long('sideText', 'Text beside the form', '- The job you want done, in one sentence\n- What you use today, and what annoys you about it\n- Whether you need it on a computer, a phone or both', { hint: FORMATTING, rows: 5 }),
      line('ideaLabel', 'Idea field', 'Tool name or idea'),
      line('ideaPlaceholder', 'Example in the idea field', 'PDF to Word converter'),
      line('detailLabel', 'Details field', 'What would it help you do?'),
      line('emailLabel', 'Email field', 'Email (optional)'),
      line('button', 'Button text', 'Send request'),
      line('doneTitle', 'Title after sending', 'Request received'),
      long('doneText', 'Text after sending', 'Thank you. If you left an email, we will write when it is built.'),
      ...searchFields(),
    ],
  },
  {
    key: 'advertise', area: 'Other pages', label: 'Advertise', path: '/advertise',
    fields: [
      ...pageHead('Advertise with us', 'Show your product on the free websites and Android apps in the ViteNest family.'),
      sections([
        ['What you can run', '- Image banners in standard sizes, such as 728×90, 300×250 and 320×50\n- Short video ads, muted by default\n- Ad tags from your own ad server'],
        ['Where it can show', 'Choose one website, one app or several. We can set start and end dates, and report views and clicks.'],
      ]),
      line('button', 'Button text', 'Ask about advertising', { optional: true }),
      link('buttonLink', 'Button link', '/contact', { optional: true }),
      ...searchFields(),
    ],
  },
  {
    key: 'support', area: 'Other pages', label: 'Support', path: '/support',
    fields: [
      ...pageHead('Support', 'Quick answers to the most common problems.'),
      sections([
        ['A tool is not working', 'Reload the page first. If that does not help, try another browser or turn off extensions for that page. Still stuck? [Tell us](/contact) which tool it is and what you see.'],
        ['I cannot install an Android app', 'Check that your phone has free space and a current Android version. If the app comes as an APK file, Android asks you to allow installs from your browser.'],
        ['An ad is inappropriate or broken', 'Send us the page address and a screenshot through the [contact form](/contact), and we will look into it.'],
        ['I have an idea for a tool', 'Great! Send it through the [request form](/request).'],
      ]),
      ...searchFields(),
    ],
  },

  // ── Legal pages ──────────────────────────────────────────
  // Starting text. Have it checked against the laws that apply to you before relying on it.
  {
    key: 'privacy', area: 'Legal pages', label: 'Privacy Policy', path: '/privacy',
    fields: [
      ...pageHead('Privacy Policy', 'What ViteNest collects, why, and what you can do about it.'),
      sections([
        ['What you send us', 'When you use the contact, request or newsletter form, we store what you type, including your name and email address if you give them. We use it to answer you and to tell you about new tools if you asked for that.'],
        ['What is collected automatically', 'Our servers may log technical details such as your IP address, browser type and the pages you open. This helps keep the site secure and working.', 'Your choice of light or dark mode is saved in your own browser.'],
        ['Advertising', 'Our websites and apps are paid for by ads. Ads may come from other companies, such as Google. These companies may use cookies or similar technology to choose ads and to measure them, including ads based on your visits to this and other websites.', 'You can turn off personalised ads from Google in your Google Ads Settings. We also count how often an ad is seen and clicked, and how often a tool is opened. Those counts do not identify you.'],
        ['Other websites', 'Listings on ViteNest lead to other websites and apps, which may have their own privacy policies. Please read those too.'],
        ['Your choices', `You can ask us to show you, correct or delete the personal data you sent us. ${CONTACT}`],
        ['Children', 'ViteNest is not aimed at children under 13, and we do not knowingly collect their data.'],
        ['Changes', 'If this policy changes, the new version will appear on this page.'],
      ]),
      ...searchFields(),
    ],
  },
  {
    key: 'terms', area: 'Legal pages', label: 'Terms of Service', path: '/terms',
    fields: [
      ...pageHead('Terms of Service', 'The rules for using ViteNest. By using the site, you agree to them.'),
      sections([
        ['Using the service', 'You may use our tools and apps for free, for personal or business purposes. Do not use them to break the law, to harm others, or to disrupt or overload the service.'],
        ['Ads', 'The service is free because it shows ads. We are not responsible for the products or websites that advertisers promote.'],
        ['Content and ownership', 'ViteNest and its content belong to us or to the people who licensed it to us. What you create with our tools is yours.'],
        ['No guarantee', 'We provide the service as it is. We work to keep it correct and available, but we cannot promise that it will always work or be free of errors.'],
        ['Limit of liability', 'As far as the law allows, we are not liable for losses that come from using the service or from not being able to use it.'],
        ['Changes', 'We may change the service or these terms. The current version is always on this page.'],
        ['Contact', CONTACT],
      ]),
      ...searchFields(),
    ],
  },
  {
    key: 'disclaimer', area: 'Legal pages', label: 'Disclaimer', path: '/disclaimer',
    fields: [
      ...pageHead('Disclaimer', 'Please read this before relying on our tools.'),
      sections([
        ['General information', 'Our tools and content are for general use. They are not legal, medical, financial or other professional advice. Check important results before you act on them.'],
        ['Links to other websites', 'Some pages link to websites and apps that we do not control. We are not responsible for what they contain.'],
        ['Advertising', 'We earn money from the ads shown on our websites and apps. An ad is not a recommendation from us.'],
        ['Contact', CONTACT],
      ]),
      ...searchFields(),
    ],
  },
];

export const GROUPS = Object.fromEntries(CONTENT.map((group) => [group.key, group]));

const DEFAULTS = Object.fromEntries(CONTENT.map((group) => [
  group.key, Object.fromEntries(group.fields.map((field) => [field.key, field.value])),
]));

/** A group's text: what was saved, filled up with the original where something is new. */
export const contentOf = (saved, key) => ({ ...DEFAULTS[key], ...saved?.[key] });

/** Only links that cannot run code: pages of this site, web addresses, email and phone. */
export const isSafeLink = (url) => /^(\/(?![/\\])|#|https?:\/\/|mailto:|tel:)/i.test(url);
