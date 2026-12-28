# KFO Wissenswerk

Internal training website (German and English), run on Cloudflare Workers with D1 and Workers AI.

**Keep this repository private.** It contains internal practice content.

## Structure
- `public/` – website, editor script and fonts
- `src/worker.js` – API for saving and translating pages
- `wrangler.toml` – Cloudflare configuration

## Setup
    npm install
    npx wrangler d1 create kfo-wissenswerk   # first time only
    npx wrangler secret put ADMIN_PASSWORD   # at least 12 characters
    npx wrangler deploy

If the database already exists, skip `d1 create`. Add its `database_id` under `[[d1_databases]]` in `wrangler.toml`.

Never commit the admin password. For local testing, put it in `.dev.vars` (ignored by Git) and run `npx wrangler dev`.
