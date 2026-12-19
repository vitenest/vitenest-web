# ViteNest

The ViteNest website, its admin panel, and an ad manager that controls the ads on all connected websites and apps.

## Run it on your computer

You need Node.js 22 or newer.

```
npm install
npm run dev:server
npm run dev
```

Run the last two in separate terminals and open http://localhost:5173 (admin panel: http://localhost:5173/admin). Without a `.env` file, the server uses a
local database in `.data` and prints a development login. Copy `.env.example` to `.env` to set your own values.

| Command | What it does |
| --- | --- |
| `npm test` | Server tests, with an in-memory database |
| `npm run lint` | Code checks |
| `npm run build` | Builds the website into `dist` |
| `npm run demo` | Runs the built website with sample tools, on http://localhost:3100 |
| `npm start` | Runs the server with the built website |

## Put it online

The `Dockerfile` builds and starts everything. The container listens on port 3000. Without Docker, use `npm ci` and
`npm start`.

Set these on your host. `.env.example` lists all settings.

- `NODE_ENV=production`
- `DATABASE_URL`: PostgreSQL address. Add `?sslmode=disable` for a database without SSL on the same server. New tables are created at startup; existing ones are kept.
- `JWT_SECRET`: long random text. It also protects the saved email and reCAPTCHA passwords, so after changing it you
  have to enter those again in the settings.
- `SITE_URL`: your address, used in the sitemap and in links for search engines
- `ADMIN_USERNAME` and `ADMIN_PASSWORD`: without a password, the built-in admin login is off
- `R2_*`: Cloudflare R2, for uploads. Create four buckets, give each a public address and enter both here:
  `ads`, `assets` (the website's own images), `products` (`media/` for images and videos, `files/` for downloads) and `blog`.
  A bucket without an address is off, and its upload button says which setting is missing.

## Search engines

The server writes the title, description, structured data and text of every page into the HTML (`server/page.js`), and
`shared/seo.js` decides what they say. It also serves `/sitemap.xml`, `/robots.txt`, `/blog/rss.xml` and `/llms.txt`.
The sitemap is read from the database on every visit, so new products and posts are in it at once. In production, new and
changed pages are also sent to Bing through IndexNow every 10 minutes (`server/indexnow.js`).
Admins can change the search texts of every page, product type, category, product and post. Ratings are left out of the
structured data on purpose: Google only allows them for real reviews.

## Ad manager

1. **Add website**: add xyz.com and paste the line of code you get on that website once. Its ad places are there at once:
   top, in the text, after the content, sidebar, above the footer, bottom bar and whole page (`shared/places.js`).
2. **Find ad places** opens the website and shows where each place is. Tags like `<div data-vitenest-slot="my-place"></div>`
   on the website are added as places too.
3. **Manage ads**: paste ad code, or add an image or video, per place and separately for PC (from 1024 pixels wide),
   tablet (from 768) and mobile.
4. **Universal ads**: one ad for all the websites you choose, in every place of its size or in places you pick.
   While it runs it replaces their own ads, which are kept and come back when it is paused or deleted.

Mobile apps use slots instead: **Add slot** sets a size, and **Add ad** fills one or more slots.

Good to know:

- Changes reach visitors in about a minute.
- A website key works only on its own domain and subdomains.
- Ad code runs on the connected website with full access to the page, so only paste code from networks you trust.
- Each slot also has its own page, `/embed/SITE_KEY/SLOT_KEY`, for app WebViews. It is sandboxed, and some ad
  networks may not work there.
- Views and clicks are estimates. Use the ad network's own report for payments.

## Where things are

| Folder | Contents |
| --- | --- |
| `server/` | API, sign-in, database and uploads |
| `server/embed-loader.js` | The script that connected websites load |
| `src/website/` | The public website, its own app (`src/index.html`) |
| `src/admin/` | The admin panel, its own app at `/admin`; the ad manager is in `monetization/` |
| `src/common/` | What both use: logo, icons, colors and API calls |
| `shared/types.js` | The product types a new site starts with; more are added in the admin panel |
| `shared/legal.js` | Makes each product's privacy policy and terms from the website's own |
| `shared/content.js` | Every editable text and its original wording; the admin panel's Page content editor is built from it |
