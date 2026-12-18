# ViteNest

The ViteNest website, its admin panel, and an ad manager that controls the ads on all connected websites and apps.

## Run it on your computer

You need Node.js 22 or newer.

```
npm install
npm run dev:server
npm run dev
```

Run the last two in separate terminals and open http://localhost:5173. Without a `.env` file, the server uses a
local database in `.data` and prints a development login. Copy `.env.example` to `.env` to set your own values.

| Command | What it does |
| --- | --- |
| `npm test` | Server tests, with an in-memory database |
| `npm run lint` | Code checks |
| `npm run build` | Builds the website into `dist` |
| `npm run demo` | Runs the built website with sample tools, on http://localhost:3100 |
| `npm start` | Runs the server with the built website |

## Put it online

Set these on your host. `.env.example` lists all settings.

- `NODE_ENV=production`
- `DATABASE_URL`: PostgreSQL address. New tables are created at startup; existing ones are kept.
- `JWT_SECRET`: long random text
- `ADMIN_USERNAME` and `ADMIN_PASSWORD`: without a password, the built-in admin login is off
- `R2_*`: Cloudflare R2, for uploads

## Ad manager

1. **Connect site**: add xyz.com and paste the line of code you get on that website once.
2. **Add slot**: choose a size and where it shows.
3. **Add ad**: use network code, an image or a video, and tick the slots it should fill.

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
| `src/pages/` | Public pages |
| `src/pages/admin/` | Admin panel; the ad manager is in `monetization/` |
| `src/data/legal.js` | Privacy, terms and disclaimer text |
