---
version: 1
slug: "src-app-tsx"
primary_target: "src/App.tsx"
related_targets: []
---

# Search page (src/App.tsx)

Mode: Operate. Replacement world (the prototype's blue-gradient card grid is the anti-reference). Code-led build.

## Job and audience
Final-year undergrads and master's students planning study abroad. They filter, scan, compare and shortlist scholarships, then leave for the official page to apply. Trust is the product: every row shows source, last-verified state, and whether dates are confirmed, estimated or projected.

## Scope
Search, five filters (host country, degree, field of study multi-select with counts, funding, status), major keyword search, dense table, in-place detail row, save to shortlist (localStorage), compare 2 to 4 (side by side), filters in the URL, report outdated info. Not in this pass: admin, suggestions, crawler. Major data is broad categories only (`fields`); a `majors` column exists for later crawler data.

## States
Loading skeleton rows, error with retry, empty with clear filters, scholarship with no cycle ("Dates not yet known"), 20 to 150 rows.

## Constraints
WCAG AA both themes, keyboard focus visible, reduced motion respected, semantic table, standard web controls, estimated dates always labelled, no fake official marks, no invented claims.

## Direction contract

THESIS: A scholarship search that reads like a visa application you have filled before: labelled fields, one ink, boxed date cells. It refuses the card grid with a blue apply button.

OWN-WORLD: Pale green security-paper ground with a faint guilloche line pattern, carbon ink, form-orange field labels, ultramarine status stamps; dark theme is deep green-black paper with the same inks lightened. Narrow caps labels, typewriter-style entered values, plain sans for names and prose. Boxed DD/MM/YYYY cells for every date, rubber-stamp status marks, hairline form rules. Recognisable with all content removed by the boxed cells, the orange field labels and the guilloche ground.

STORY: A student sees at a glance what is open, when it closes and what it covers, and trusts the dates because estimates are labelled. They filter by country, degree, field and funding, save a few, compare them side by side, and click through to the official page to apply.

FIRST VIEWPORT: Top bar with product name and search. Left rail of labelled filter fields (host country, degree, field of study, funding, status). Main area: running head naming the deadlines in view and the result count with the field-match summary, then the table header and the first rows. Each row: reference number, programme and provider, host and degree, fields of study (up to three plus a count), funding, deadline in boxed cells with a confirmed/estimated line, status stamp, save control. Primary action is the row's Apply on official site link inside the expanded detail, and a visible Details control on every row.

FORM: Visa Form Desk, assigned by the roll, candidate 7 of my grounded list. seed:d2fc1b73fd1d47f1. Raises: running head from the lexicon (named span in view), fixed-position status marks from the timetable slide rack.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
