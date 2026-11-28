# ScholarScout

Search master's and PhD scholarships by country, degree, field, funding and status. Each row links to the official page, where you apply.

## Run locally

Needs Node 22+ and Docker Desktop.

```
npm install
npx supabase start     # local Postgres with the schema and the seed scholarships
npm run dev            # http://localhost:5173 (reads .env.development)
npm test               # unit tests
npm run e2e            # security, status, search and pagination checks
npm run build          # type check and production build (reads .env.production)
```

`.env.development` and `.env.production` hold only the public Supabase URL and anon key. `.env.crawler` holds the crawler's secrets (see `.env.crawler.example`). None are committed.

## How it works

A static React app reads from Supabase with the public anon key. Row-level security lets visitors read published scholarships and file reports or suggestions. Only admins can read or change anything else.

- **Status** (open, opening soon, expected) is computed in the database from each scholarship's intake cycles. Estimated dates are labeled "estimate".
- **Search** runs in the database (`search_scholarships`, `scholarship_facets`), 20 results per page, sorted by soonest deadline, recently checked or name. The browser has no filtering, sorting or status logic.
- **Dates are drawn by how sure we are.** Solid boxes mean the official page states the day. Dashed boxes are estimates projected from last year's cycle. Empty day boxes mean the page gives only the month, so no day is shown. A scholarship with no dates says "No dates published yet" and links to its official page.
- **When a deadline passes**, the row changes on the next page load, without waiting for the weekly crawl, because status is worked out per request. It moves to "Expected", shows "Closed 20 Nov 2026. Next date projected", and the next date is an estimate projected forward by whole years until it is in the future. It becomes confirmed only when the crawler reads the new date from the official page and an admin approves it.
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
- **Registry** (`--registry`): `scripts/source-registry.json` lists official pages to add. A `page` entry is read and queued when it is new. A `database` entry (a listing page) is added to the list sources, so the normal run finds scholarships linked from it. Entries must be official sources with a working programme page, not a homepage.
- **Aggregators are never used.** Sites such as scholars4dev, ScholarshipPortal, Mastersportal and Educations.com collect other people's listings and sell student leads. The crawler refuses any candidate whose link points to them (`AGGREGATOR_HOSTS` in `scripts/crawl-core.mjs`), because every scholarship must link to its official page. ScholarshipPortal also blocks automated readers with a bot challenge, which the crawler does not bypass. Use these sites by hand to find names, then add the official page to the registry.
- Not read yet: PDF announcements (needs PDF text extraction) and searchable databases that show results only after a form submit (the DAAD database).
- JavaScript-only pages are rendered in a browser. Set `BROWSER_CHANNEL=msedge` or `chrome` locally.
- Pages that fail three times are marked `blocked` or `dead` and show in the admin page. Some sites block bots and need a manual check.

Add `--dry` to change nothing and `--debug` to see why candidates were dropped. Set `GEMINI_MODELS` to change the model list.

## Admin

Open `/?admin=1`, sign in with an admin email link, then review proposed changes, reports, suggestions and failed sources. Check each new scholarship's country and funding before approving.

- **Proposed changes**: press **Edit first** to correct anything the crawler got wrong (name, provider, country, degree, fields, funding, description and link for a new scholarship; intake year, dates and majors for a date change). **Save and publish** applies your edit. **Save changes, review later** keeps it in the queue. The crawler's original values and the list of fields you changed are kept on the proposal for audit. A date you edit is recorded as set by an admin.
- **Reports of wrong or outdated info**: press **Edit and republish** to open the live scholarship with its yearly cycles, change what the report points at, and save. Saving republishes it, marks it verified (you can untick that) and resolves the report. You can also take it offline while you check, remove a wrong cycle, or resolve other open reports about the same scholarship at once. **Dismiss** asks you to confirm first and is only for reports where the listing is already correct.

## Workflows

Two workflows run in GitHub Actions. Their names start with the area, so the list groups them, and each run's title says what started it.

| Workflow | Runs | Run titles look like |
|---|---|---|
| **Deploy: site to GitHub Pages** | On every push to `main`, or by hand. Tests, builds and publishes the site. Never touches the database. | `Deploy: push to main`, `Deploy: manual run by <user>` |
| **Crawler: scholarship sources** | Every Monday 03:00 UTC, or by hand with a mode (`check`, `seed`, `registry`) and an optional dry run. Queues findings for admin review. Never publishes. | `Crawler: weekly check`, `Crawler: registry run (dry run, writes nothing) by <user>` |

## Deploy

1. Supabase: set the Site URL and add `https://<your site>/?admin=1` to the redirect URLs.
2. Add your admin user, then run `insert into admins (user_id) values ('<user id>');`.
3. GitHub secrets: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`. Never expose the service role key.
4. Host `dist/` with `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` set at build time.

## What the data does not have yet

These are data gaps, not missing features. The site shows each one plainly instead of guessing.

- **Specific majors** are filled only when the crawler finds them on a scholarship's official page, with a quote. Until then the detail row says "Not listed yet", and the field of study (a broad category) is what filters use.
- **Seeded scholarships have no dates** until the crawler reads their own page and an admin approves the result. Many official pages state only a month, or no deadline at all, and some block bots. The crawler never fills those from memory. Check the failed sources in the admin page, and verify blocked sites by hand.

See `PRODUCT.md` for audience and promises, and `DESIGN.md` for the visual system.
