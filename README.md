# ScholarScout

ScholarScout lists master's and PhD scholarships and lets you filter them by country, degree, field of study, funding and status. Each row links to the official page, where you apply.

## Run it locally

You need Node 22 or later and Docker Desktop.

```
npm install
npx supabase start     # local Postgres with the schema and 22 seed scholarships
npm run dev            # site at http://localhost:5173, reads .env.development
npm test               # unit tests for URL state, slugs, the admin helper and the crawler core
npm run e2e            # security checks for visitor, non-admin and admin, plus status, search and pagination
npm run build          # type check and production build, reads .env.production
```

`.env.development` points at the local database and `.env.production` at the cloud project. Both hold only the public URL and anon key. `.env.crawler` holds the crawler's secrets (see `.env.crawler.example`). None of them is committed.

## How it works

The site is a static React app. It reads from Supabase with the public anon key. Row-level security lets visitors read published scholarships, file reports and suggest scholarships. Only admins can read or change anything else.

| Table | Holds |
| --- | --- |
| `scholarships` | One row per scholarship, including broad `fields` and specific `majors` |
| `cycles` | One row per intake year, with open date, deadline, and whether the dates are `confirmed` or `estimated` |
| `sources` | Official pages the crawler watches, with a content hash and a health state |
| `pending_changes` | Crawler proposals waiting for an admin, with the quotes that support them |
| `reports` | "Report outdated info" submissions |
| `suggestions` | Links visitors suggest |
| `admins` | Users who may review and write |

The database works out each status from the cycles, in the `scholarship_status` view: open, opening soon, or expected. An expected scholarship has no live cycle, so the next one is projected a year after the last. Estimated dates carry an "estimate" label everywhere. A scholarship with no cycle says its dates are not known.

The site shows 20 scholarships per page. It calls `search_scholarships`, which filters, orders and returns one page together with the totals, and `scholarship_facets`, which returns the filter options. The browser never downloads the whole table and has no filtering or status logic of its own. On 5,000 test scholarships a page was about 12 kB (the whole table was 2.4 MB) and took under 100 ms in the database.

The page number, the filters and the comparison live in the URL, so you can share them. The saved list stays in localStorage, so no account is needed. Typing waits 250 ms before it searches.

Hosted Supabase projects do not grant table access to the API roles by default, so `20261127020000_grants.sql` does it explicitly.

## Keeping the data current

`scripts/crawl.mjs` uses Gemini and has three jobs. Each ends in the review queue, and nothing is published by the crawler.

**Check known pages** (weekly, `npm run crawl`). For each program page it hashes the main text. When the page changed, Gemini extracts the next deadline, open date and majors, each with a quote. The crawler drops anything whose quote is not on the page or does not state that day and month. It marks a scholarship verified when the page confirms an already confirmed deadline, and otherwise queues a proposal.

**Pages that need JavaScript.** A page that loads but holds under 1,500 characters is rendered in a real browser (`playwright-core`), and that version is used when it holds clearly more text. The source is then marked `fetch_mode = 'browser'`. The browser identifies itself as the crawler, and it is never used to get past a refusal: a 403, 412 or no response is left alone. Locally, set `BROWSER_CHANNEL=msedge` (or `chrome`) in `.env.crawler` to use an installed browser. The scheduled job installs Chromium itself.

**Month-only dates.** When a page gives only a month ("by December 2026", "Apr 2027 to Sep 2027"), the crawler keeps the month if its quote names that month and year and the month has not passed. It saves a note on the scholarship, shown next to the deadline, that says what the page states, that no day is given, and whether our estimate falls in the same month. The note never changes a date. A matching month also counts as a verification. A later day-level date replaces the note.

**Find scholarships on list pages** (`scripts/list-sources.json`). Gemini reads each official listing page and names the master's and PhD scholarships it links to. A candidate is kept only if its URL is a real link on the page, its name appears in the page, and it is not already known.

**Seed from the model's knowledge** (`--seed`). Gemini names well-known scholarships per country. The crawler fetches each official URL and asks Gemini to read that page. A candidate is kept only if the page names the scholarship and states a master's or PhD level, with a quote that is really on the page. In a trial over 8 countries, about 9 in 100 suggestions survived. Most failed because the URL returned 404 or 403.

Run by hand:

```
npm run crawl                                             # check known pages and list pages
node --env-file=.env.crawler scripts/crawl.mjs --lists    # list pages only
node --env-file=.env.crawler scripts/crawl.mjs --seed --countries "Germany,Japan"
```

Add `--dry` to change nothing and `--debug` to see why each candidate was dropped. The crawler tries `gemini-3.5-flash`, `gemini-3.8-flash` and `gemini-3.5-flash-lite` in order and skips a model that is retired or overloaded. Set `GEMINI_MODELS` to change the list.

A page that fails three times in a row is marked `blocked` or `dead` and shows up in the admin page. Some official sites, including several university sites, block bots, so a few sources need a manual check.

## Admin

Open `/?admin=1`, enter an admin email, and follow the emailed link. The page lists proposed changes, reports, suggestions and failed sources. Approving a proposed date writes a `confirmed` cycle with its quote. Approving a new scholarship publishes it and adds its page to the crawler's sources. Check each new scholarship's host country and funding first, because the crawler marks funding it could not confirm as partial with low confidence.

## Set up the cloud project

These steps need your accounts:

1. In Supabase, go to Authentication, URL Configuration. Set the Site URL to your site, and add `https://<your site>/?admin=1` to the redirect URLs.
2. In Authentication, Users, add your admin user. In the SQL editor run `insert into admins (user_id) values ('<that user id>');`.
3. In GitHub, add the secrets `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` and `GEMINI_API_KEY`. The service role key bypasses row-level security, so keep it out of the frontend and out of the repo.
4. Host the `dist/` folder on Netlify, Vercel or GitHub Pages, with `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` set at build time.

Run the workflow by hand from the Actions tab to try a first crawl, or to seed with `mode: seed`.

## Not built yet

- Specific majors. `majors` is filled only when the crawler finds them on a page, so the major keyword search mostly matches broad fields and descriptions.
- Dates for scholarships found by the seed job. They arrive with no cycle, so the crawler needs one pass over their own page to propose dates.

## Design

`PRODUCT.md` records who the site is for and what it promises. `DESIGN.md` records the visual system, a visa-form look with boxed DD/MM/YYYY date cells and status stamps.
