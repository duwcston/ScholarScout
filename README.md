# ScholarScout

Search master's and PhD scholarships by country, degree, field, funding and status. Each row links to the official page, where you apply.

## Run locally

Needs Node 22+ and Docker Desktop.

```
npm install
npx supabase start     # local Postgres with schema and 22 seed scholarships
npm run dev            # http://localhost:5173 (reads .env.development)
npm test               # unit tests
npm run e2e            # security, status, search and pagination checks
npm run build          # type check and production build (reads .env.production)
```

`.env.development` and `.env.production` hold only the public Supabase URL and anon key. `.env.crawler` holds the crawler's secrets (see `.env.crawler.example`). None are committed.

## How it works

A static React app reads from Supabase with the public anon key. Row-level security lets visitors read published scholarships and file reports or suggestions. Only admins can read or change anything else.

- **Status** (open, opening soon, expected) is computed in the database from each scholarship's intake cycles. Estimated dates are labeled "estimate".
- **Search** runs in the database (`search_scholarships`, `scholarship_facets`), 20 results per page. The browser has no filtering or status logic.
- **State**: page, filters and comparison live in the URL. The saved list lives in localStorage.

## Keeping data current

`scripts/crawl.mjs` uses Gemini to propose changes. Nothing is published until an admin approves it.

```
npm run crawl                                             # check known pages and list pages
node --env-file=.env.crawler scripts/crawl.mjs --lists    # list pages only
node --env-file=.env.crawler scripts/crawl.mjs --seed --countries "Germany,Japan"
```

- **Known pages** (weekly): hash each page, and when it changes, extract the deadline, open date and majors. Anything without a supporting quote on the page is dropped.
- **List pages** (`scripts/list-sources.json`): find new scholarships linked from official listing pages.
- **Seed** (`--seed`): Gemini suggests well-known scholarships, and each is kept only if its official page confirms it.
- JavaScript-only pages are rendered in a browser. Set `BROWSER_CHANNEL=msedge` or `chrome` locally.
- Pages that fail three times are marked `blocked` or `dead` and show in the admin page. Some sites block bots and need a manual check.

Add `--dry` to change nothing and `--debug` to see why candidates were dropped. Set `GEMINI_MODELS` to change the model list.

## Admin

Open `/?admin=1`, sign in with an admin email link, then review proposed changes, reports, suggestions and failed sources. Check each new scholarship's country and funding before approving.

## Deploy

1. Supabase: set the Site URL and add `https://<your site>/?admin=1` to the redirect URLs.
2. Add your admin user, then run `insert into admins (user_id) values ('<user id>');`.
3. GitHub secrets: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`. Never expose the service role key.
4. Host `dist/` with `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` set at build time.

## Not built yet

- Specific majors are filled only when the crawler finds them.
- Seeded scholarships have no dates until the crawler reads their own page.

See `PRODUCT.md` for audience and promises, and `DESIGN.md` for the visual system.
