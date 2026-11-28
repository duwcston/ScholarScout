# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Vite + React + TypeScript (static front end). Supabase (Postgres, row-level security, auth for admins only) as the backend. A scheduled crawler runs in GitHub Actions and writes to Supabase with the service-role key.

## Users

Final-year undergraduates and master's students, many studying or living abroad, planning master's or PhD study overseas. They compare many programs across countries before deciding which to apply for, and today do it by searching each university and government site one at a time. A secondary role is the admin (the owner), who reviews crawler output.

## Product Purpose

One place to search and filter open and upcoming master's and PhD scholarships worldwide by country, major, degree level, funding and status. Each entry carries the key facts (coverage, eligibility, nationalities, duration, dates) and a button to the official page to read more and apply. Success is a user reaching a credible shortlist in minutes, then applying on the official site.

## Positioning

Information stays current without manual upkeep: a crawler watches official source pages, an LLM extracts structured data, and a human approves risky changes. Every entry shows its source and when it was last verified, and yearly cycles let upcoming scholarships show an honest "expected to open around..." before the new page is up.

## Operating Context

Data lives in Supabase: `sources` (pages watched), `scholarships`, `cycles` (one per intake year, confirmed or estimated), `pending_changes` (review queue), `reports` (user reports of outdated info). Status (open, upcoming, closed, expected) is computed from cycle dates. Official pages sometimes block bots or need JavaScript, so some sources need manual verification.

## Capabilities and Constraints

- Search, filters (country, major, degree, funding, status), sort, detail view, outbound apply link.
- Public browsing and "Report outdated info" need no account. Accounts exist only for admins.
- Community can suggest new scholarships or sources; suggestions are reviewed by an admin before publishing.
- Estimated dates are always labelled as estimates. Never present an unconfirmed deadline as confirmed.
- English only for now; i18n deferred.
- Undecided: hosting target, domain, and the product's public name beyond the working title ScholarScout.

## Brand Commitments

Working name: ScholarScout. No logo or voice guidelines yet.

## Evidence on Hand

22 seed scholarships in `src/data/scholarships.json` (dates are estimates based on typical cycles; some from third-party sources). No testimonials, user counts or partnerships exist; none may be invented.

## Product Principles

1. Trust over completeness: show source and last-verified date on every entry, label estimates, always link to the official page.
2. Speed to a shortlist: filters narrow to a handful in seconds with minimal reading.
3. No account wall: browsing, filtering and reporting work anonymously.
4. Community-assisted freshness: users can report outdated info and suggest additions, with an admin as the gate.
5. A wrong deadline costs a user their application, so key fields are reviewed before publishing.

## Accessibility & Inclusion

Global, multi-nationality audience reading English as a second language: plain wording, clear date formats that avoid day/month ambiguity, and readable contrast in light and dark. No other specific standard was set; treat WCAG AA as the working baseline.
