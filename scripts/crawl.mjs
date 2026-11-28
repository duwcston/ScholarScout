// Crawler. Two jobs, both ending in a human review queue (pending_changes). Nothing is published here.
//
//  1. Program sources (one scholarship per page): when the page changed, ask Gemini for the next
//     deadline, open date and majors, each with a quote. Keep only what the page supports.
//  2. List sources (pages that link to many scholarships): ask Gemini which master's and PhD
//     scholarships the page lists. Keep only candidates whose link is really on the page.
//
//   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY  required
//   GEMINI_API_KEY                           optional; without it pages are only fetched and hashed
//   node --env-file=.env.crawler scripts/crawl.mjs [--dry] [--only <slug>] [--lists] [--programs] [--force]
import { createClient } from "@supabase/supabase-js";
import { readFile } from "node:fs/promises";
import {
  isKnown, FIELD_CATEGORIES, compareWithStored, harvestLinks, hashOf, mainText, nextHealth, monthNoteText, proposalKey, validateCandidates, validateExtraction, validateMonthNote, validatePageCandidate,
} from "./crawl-core.mjs";

const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, GEMINI_API_KEY } = process.env;
// Tried in order. A model that is retired (404) or overloaded (503) is skipped for the next one.
// Pages that are empty until JavaScript runs are rendered in a real browser (playwright-core).
// BROWSER_CHANNEL picks an installed browser ("msedge", "chrome"); unset uses Playwright's own Chromium.
const BROWSER_CHANNEL = process.env.BROWSER_CHANNEL;
const THIN_PAGE = 1500; // characters; a plain-fetch page shorter than this is probably a script shell
const UA = "ScholarScoutBot/1.0 (scholarship data freshness check)";
const MODELS = (process.env.GEMINI_MODELS ?? "gemini-3.5-flash,gemini-3.8-flash,gemini-3.5-flash-lite").split(",");
let activeModel = MODELS[0];
const GEMINI_BASE = process.env.GEMINI_BASE_URL ?? "https://generativelanguage.googleapis.com";
const args = process.argv.slice(2);
const flag = (f) => args.includes(f);
const dry = flag("--dry");
const debug = flag("--debug"); // print what the model suggested and why each candidate was dropped
const seed = flag("--seed"); // ask the model for well-known scholarships per country, then verify each on its own page
const registry = flag("--registry"); // read each official page listed in scripts/source-registry.json and queue the ones that are new
const countriesArg = flag("--countries") ? args[args.indexOf("--countries") + 1].split(",") : null;
const force = flag("--force"); // re-run extraction even when the page hash is unchanged
const only = flag("--only") ? args[args.indexOf("--only") + 1] : null;
const doPrograms = !flag("--lists") && !registry;
const doLists = !flag("--programs") && !only;

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.");
  process.exit(1);
}
const db = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const today = new Date().toISOString().slice(0, 10);
const report = [];
const note = (s) => report.push(s);
// One line per scholarship for the verification report printed at the end.
const OUTCOMES = ["verified", "proposed", "month confirmed", "month noted", "proposal waiting", "no date on page", "page unreachable", "error"];
const results = new Map();
const result = (name, outcome, detail = "") => {
  const prev = results.get(name);
  if (!prev || OUTCOMES.indexOf(outcome) < OUTCOMES.indexOf(prev.outcome)) results.set(name, { name, outcome, detail });
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function must(promise) {
  const { data, error } = await promise;
  if (error) throw new Error(error.message);
  return data;
}

// ---------------------------------------------------------------------------------------------
// Fetching and the model

let browserPromise = null;
async function getBrowser() {
  browserPromise ??= import("playwright-core")
    .then(({ chromium }) => chromium.launch({ headless: true, ...(BROWSER_CHANNEL ? { channel: BROWSER_CHANNEL } : {}) }))
    .catch((e) => {
      note(`browser unavailable, JavaScript pages stay unread: ${e.message.split("\n")[0]}`);
      return null;
    });
  return browserPromise;
}
async function closeBrowser() {
  await (await browserPromise)?.close();
}

/** The page after its scripts have run. It identifies itself as the crawler and respects nothing it was refused. */
async function renderHtml(url) {
  const browser = await getBrowser();
  if (!browser) return null;
  const context = await browser.newContext({ userAgent: UA });
  const tab = await context.newPage();
  try {
    await tab.goto(url, { waitUntil: "domcontentloaded", timeout: 30_000 });
    await tab.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
    await tab.waitForTimeout(1_000);
    return { html: await tab.content(), url: tab.url() };
  } catch {
    return null;
  } finally {
    await context.close();
  }
}

/**
 * Plain fetch first. A page that loads (200) but is nearly empty, or a source already marked "browser",
 * is rendered with a real browser, and that version is used only when it holds clearly more text.
 * A refusal (403, 412, no response) is never retried with the browser: the site said no.
 */
async function fetchPage(url, mode = "auto") {
  try {
    const res = await fetch(url, { redirect: "follow", signal: AbortSignal.timeout(25_000), headers: { "user-agent": UA } });
    if (!res.ok) return { ok: false, status: res.status };
    const html = await res.text();
    const plain = { ok: true, text: mainText(html), links: harvestLinks(html, res.url), rendered: false };
    if (mode !== "browser" && plain.text.length >= THIN_PAGE) return plain;
    const shot = await renderHtml(res.url);
    if (!shot) return plain;
    const text = mainText(shot.html);
    return text.length >= Math.max(600, plain.text.length * 1.5) ? { ok: true, text, links: harvestLinks(shot.html, shot.url), rendered: true } : plain;
  } catch {
    return { ok: false, status: 0 };
  }
}

/** Calls Gemini and returns parsed JSON. Falls back across MODELS and retries rate limits. */
async function gemini(prompt) {
  let lastStatus = 0;
  for (const model of [activeModel, ...MODELS.filter((m) => m !== activeModel)]) {
    for (let attempt = 0; attempt < 2; attempt++) {
      let res;
      try {
        res = await fetch(`${GEMINI_BASE}/v1beta/models/${model}:generateContent`, {
          method: "POST",
          signal: AbortSignal.timeout(90_000),
          headers: { "content-type": "application/json", "x-goog-api-key": GEMINI_API_KEY },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0, responseMimeType: "application/json" },
          }),
        });
      } catch {
        lastStatus = 0; // timeout or network error: retry, then fall back to the next model
        await sleep(3_000);
        continue;
      }
      lastStatus = res.status;
      if (res.status === 404) break; // retired or unknown model: try the next one
      if (res.status === 429 || res.status === 503) {
        await sleep(6_000 * (attempt + 1));
        continue;
      }
      if (!res.ok) throw new Error(`Gemini API ${res.status}`);
      const body = await res.json();
      const text = (body.candidates?.[0]?.content?.parts ?? []).filter((p) => !p.thought).map((p) => p.text ?? "").join("");
      activeModel = model;
      await sleep(1_500); // stay under the free-tier request rate
      try {
        return JSON.parse(text);
      } catch {
        return null;
      }
    }
  }
  throw new Error(`no Gemini model answered (last status ${lastStatus})`);
}

// ---------------------------------------------------------------------------------------------
// Sources

/** Every scholarship needs a source row, and every listed page needs a list source row. */
async function syncSources() {
  const loose = await must(db.from("scholarships").select("id, name, apply_url, host_country").is("source_id", null));
  for (const s of loose) {
    if (dry) continue;
    const src = await must(
      db.from("sources").upsert({ url: s.apply_url, label: s.name, country: s.host_country }, { onConflict: "url" }).select("id").single(),
    );
    await must(db.from("scholarships").update({ source_id: src.id }).eq("id", s.id));
  }
  if (loose.length) note(`linked ${loose.length} scholarship(s) to a source`);

  const lists = JSON.parse(await readFile(new URL("./list-sources.json", import.meta.url), "utf8"));
  if (!dry) await must(db.from("sources").upsert(lists.map((l) => ({ ...l, kind: "university_list" })), { onConflict: "url", ignoreDuplicates: true }));
}

// ---------------------------------------------------------------------------------------------
// Review queue

async function queue(rows) {
  if (dry || rows.length === 0) return;
  await must(db.from("pending_changes").insert(rows));
}

const pendingFor = (scholarshipId) =>
  must(db.from("pending_changes").select("id, payload").eq("scholarship_id", scholarshipId).eq("status", "pending"));

// ---------------------------------------------------------------------------------------------
// Job 1: program sources

async function extractFacts(scholarship, text) {
  return gemini(`Today is ${today}. Read the page text for the scholarship "${scholarship.name}" and extract facts.
Reply with JSON only:
{"intake_year": number|null, "opens_on": "YYYY-MM-DD"|null, "opens_evidence": string|null,
 "deadline": "YYYY-MM-DD"|null, "deadline_evidence": string|null,
 "majors": string[], "majors_evidence": string|null,
 "month_only": {"month": "YYYY-MM"|null, "evidence": string|null}}
month_only: fill it ONLY when the page gives the next or current application deadline as a month, or a period such as "Apr 2027 to Sep 2027", with no day. Use the month applications CLOSE. Its evidence is an exact quote naming that month and the year.
Rules: use the NEXT or CURRENT application window only. Each *_evidence is an exact quote copied from the page (8 to 200 characters) that states the fact. Use null or [] when the page does not state it. Never guess.

PAGE TEXT:
${text.slice(0, 20_000)}`);
}

/** Records what a page says when it gives only a month. A month that matches our estimate also counts as a check. */
async function recordMonth(s, month) {
  const { text, agrees, state } = monthNoteText(month.month, s.cycles);
  const compared = { same: "matches our estimate", different: "differs from our estimate", none: "we have no date yet" }[state];
  const stamp = new Date().toISOString();
  if (!dry) {
    await must(db.from("scholarships").update({ date_note: text, date_note_at: stamp, ...(agrees ? { last_verified_at: stamp } : {}) }).eq("id", s.id));
  }
  note(`${s.name}: month noted (${month.month}, ${compared})`);
  result(s.name, agrees ? "month confirmed" : "month noted", `${month.month}: ${compared}`);
}

/** Returns true when every extraction succeeded (a failed one must be retried next run). */
async function checkProgram(source, scholarships, page, changed) {
  let ok = true;
  if (!(changed || force) || !GEMINI_API_KEY) return ok;
  for (const s of scholarships) {
    try {
      const raw = await extractFacts(s, page.text);
      const proposal = validateExtraction(raw, page.text);
      const month = validateMonthNote(raw?.month_only, page.text);

      if (proposal?.deadline) {
        // A day-level date replaces any earlier month-only note.
        if (s.date_note && !dry) await must(db.from("scholarships").update({ date_note: null, date_note_at: null }).eq("id", s.id));
      } else if (month) {
        await recordMonth(s, month);
      }
      if (!proposal) {
        if (!month) result(s.name, "no date on page", "the page loaded but states no deadline or majors that its own text supports");
        continue;
      }
      const verdict = compareWithStored(proposal, s.cycles);
      if (verdict.verified) {
        if (!dry) await must(db.from("scholarships").update({ last_verified_at: new Date().toISOString() }).eq("id", s.id));
        note(`${s.name}: dates confirmed by the official page`);
        result(s.name, "verified", `page confirms the deadline ${proposal.deadline}`);
      } else if (verdict.needsReview) {
        const open = await pendingFor(s.id);
        if (open.some((p) => proposalKey(p.payload) === proposalKey(proposal))) {
          result(s.name, "proposal waiting", "the same proposal is already in the review queue");
          continue;
        }
        const { confidence, evidence, ...facts } = proposal;
        await queue([{
          scholarship_id: s.id, source_id: source.id, confidence,
          payload: { kind: "cycle", ...facts, evidence_quotes: evidence, source_url: source.url },
          reason: changed ? "page changed" : "forced check",
        }]);
        const what = [proposal.deadline && `deadline ${proposal.deadline}`, proposal.majors && "majors"].filter(Boolean).join(", ");
        note(`${s.name}: change queued for review (${what})`);
        result(s.name, "proposed", what);
      }
    } catch (err) {
      note(`${s.name}: extraction failed (${err.message})`);
      result(s.name, "error", err.message);
      ok = false;
    }
  }
  return ok;
}

// ---------------------------------------------------------------------------------------------
// Job 2: list sources

async function discover(source, page) {
  const links = page.links.filter((l) => l.text.length >= 6).slice(0, 300);
  const raw = await gemini(`Today is ${today}. The page below is a list of scholarships ("${source.label}", country: ${source.country ?? "unknown"}).
Find every scholarship for MASTER'S or PHD study that the page names and links to. Skip bachelor's-only, exchange-only, travel or language-course awards, and links that are navigation or news.
Reply with JSON only: an array of
{"name": string, "name_evidence": exact quote from the page or link text containing the name,
 "provider": string|null, "host_country": string|null, "levels": ("Master"|"PhD")[],
 "fields": subset of ${JSON.stringify(FIELD_CATEGORIES)} or [] when open to all fields,
 "funding": "full"|"partial"|null, "description": one short sentence from the page or null,
 "apply_url": a URL copied exactly from the LINKS list below}
Use null or [] when the page does not say. Never invent a URL or a name.

PAGE TEXT:
${page.text.slice(0, 12_000)}

LINKS (text | url):
${links.map((l) => `${l.text} | ${l.href}`).join("\n")}`);

  const known = await must(db.from("scholarships").select("name, apply_url"));
  const queued = await must(db.from("pending_changes").select("payload").eq("status", "pending").is("scholarship_id", null));
  const existing = [...known, ...queued.map((q) => ({ name: q.payload.name, apply_url: q.payload.apply_url }))];
  const found = validateCandidates(Array.isArray(raw) ? raw : raw?.scholarships, {
    pageText: page.text, links: page.links, existing, sourceCountry: source.country,
    onReject: debug ? (c, why) => note(`   x ${c?.name ?? JSON.stringify(c)}: ${why}`) : undefined,
  });
  if (debug) note(`   page: ${page.text.length} chars, ${page.links.length} links, ${links.length} sent to the model`);
  const rows = found.map(({ confidence, evidence, ...facts }) => ({
    scholarship_id: null, source_id: source.id, confidence,
    payload: { ...facts, evidence_quotes: evidence, source_url: source.url },
    reason: "found on a list page",
  }));
  await queue(rows);
  note(`${source.label}: ${Array.isArray(raw) ? raw.length : "?"} suggested, ${found.length} passed checks and queued`);
  for (const f of found) note(`   + ${f.name} (${f.host_country}, ${f.levels.join("/")}, ${f.funding})`);
}

// ---------------------------------------------------------------------------------------------
// Job 3: seed from the model's knowledge, verified on each scholarship's own page

const SEED_COUNTRIES = [
  "United Kingdom", "United States", "Germany", "France", "Netherlands", "Sweden", "Denmark", "Norway", "Finland", "Switzerland",
  "Austria", "Belgium", "Ireland", "Italy", "Spain", "Australia", "New Zealand", "Canada", "Japan", "South Korea", "China",
  "Singapore", "Hong Kong", "Taiwan", "Malaysia", "Türkiye", "Hungary", "Czechia", "Poland", "Qatar", "United Arab Emirates",
];

async function readPage(name, country, pageText) {
  return gemini(`Today is ${today}. Read the page text about "${name}" (host country: ${country}).
Reply with JSON only:
{"is_scholarship": true only if this page itself describes a scholarship, fellowship or funded award for students,
 "levels": ("Master"|"PhD"|"Bachelor")[], "levels_evidence": exact quote from the page stating which study levels it is for,
 "funding": "full"|"partial"|null, "funding_evidence": exact quote about what it covers, or null,
 "provider": string|null, "host_country": string|null,
 "fields": subset of ${JSON.stringify(FIELD_CATEGORIES)} or [] when open to all fields,
 "description": one short sentence summarising the award, from the page}
Use null or [] when the page does not say. Never guess.

PAGE TEXT:
${pageText.slice(0, 14_000)}`);
}

/**
 * Reads one official page and queues it as a new scholarship when the page itself supports the name and a master's or PhD level.
 * Returns true when queued. Nothing here is published: an admin approves it first.
 */
async function proposePage(name, country, url, existing, reason, verbose = debug) {
  const page = await fetchPage(url);
  if (!page.ok) {
    if (verbose) note(`   x ${name}: page returned ${page.status || "no response"}${page.status === 403 || page.status === 412 || page.status === 0 ? " (the site refuses the crawler, check by hand)" : ""}`);
    return false;
  }
  const verdict = validatePageCandidate(await readPage(name, country, page.text), { name, url, pageText: page.text, existing, country });
  if (!verdict.candidate) {
    if (verbose) note(`   x ${name}: ${verdict.reason}`);
    return false;
  }
  const { confidence, evidence, ...facts } = verdict.candidate;
  await queue([{
    scholarship_id: null, source_id: null, confidence,
    payload: { ...facts, evidence_quotes: evidence, source_url: url },
    reason,
  }]);
  return true;
}

async function seedCountry(country, existing) {
  const named = await gemini(`List up to 12 well-known scholarships, fellowships or funded awards that international students can use for MASTER'S or PHD study in ${country} (government, university or foundation programmes).
Reply with JSON only: an array of {"name": string, "official_url": the programme's own official web page, https only}.
Only include programmes you are confident exist and whose official URL you know. Do not include loans.`);
  if (!Array.isArray(named)) return note(`${country}: no usable answer`);
  let queuedHere = 0;
  for (const n of named.slice(0, 12)) {
    if (!n?.name || typeof n.official_url !== "string" || !n.official_url.startsWith("https://")) continue;
    if (isKnown(n.name, n.official_url, existing)) continue;
    if (!(await proposePage(n.name, country, n.official_url, existing, "suggested by the model, verified on its own page"))) continue;
    existing.push({ name: n.name, apply_url: n.official_url });
    queuedHere++;
    note(`   + ${n.name} (${verdict.candidate.host_country}, ${verdict.candidate.levels.join("/")}, ${verdict.candidate.funding})`);
  }
  note(`${country}: ${named.length} named, ${queuedHere} verified and queued`);
}

async function runSeed() {
  const known = await must(db.from("scholarships").select("name, apply_url"));
  const queued = await must(db.from("pending_changes").select("payload").eq("status", "pending").is("scholarship_id", null));
  const existing = [...known, ...queued.map((q) => ({ name: q.payload.name, apply_url: q.payload.apply_url }))];
  for (const country of countriesArg ?? SEED_COUNTRIES) {
    try {
      await seedCountry(country, existing);
    } catch (err) {
      note(`${country}: ${err.message}`);
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Job 4: the source registry (scripts/source-registry.json)
//   page            one official page per programme: read it and queue it when it is new
//   database / rss  listing pages: added to the list sources, so the normal run finds scholarships linked from them
//   pdf_announcements are not read yet (needs PDF text extraction), so they are skipped and said so

const REGISTRY_PAGE = new URL("./source-registry.json", import.meta.url);
const loadRegistry = async () => JSON.parse(await readFile(REGISTRY_PAGE, "utf8"));
const countryOf = (e) => (/^multiple/i.test(e.country) ? null : e.country);

async function syncRegistryLists() {
  const lists = (await loadRegistry()).filter((e) => e.type === "database" || e.type === "rss");
  if (dry || lists.length === 0) return;
  await must(db.from("sources").upsert(lists.map((e) => ({ url: e.urls[0], label: e.name, country: countryOf(e), kind: "university_list" })), { onConflict: "url", ignoreDuplicates: true }));
}

async function runRegistry() {
  const known = await must(db.from("scholarships").select("name, apply_url"));
  const queued = await must(db.from("pending_changes").select("payload").eq("status", "pending").is("scholarship_id", null));
  const existing = [...known, ...queued.map((q) => ({ name: q.payload.name, apply_url: q.payload.apply_url }))];
  for (const e of await loadRegistry()) {
    if (e.type === "pdf_announcements") {
      note(`${e.name}: announcements are PDFs, which the crawler cannot read yet. Skipped.`);
      continue;
    }
    if (e.type !== "page") continue;
    if (isKnown(e.name, e.urls[0], existing)) {
      note(`${e.name}: already in the catalogue`);
      continue;
    }
    for (const url of e.urls) {
      try {
        if (await proposePage(e.name, countryOf(e) ?? "Not stated", url, existing, "listed in the source registry, verified on its own page", true)) {
          existing.push({ name: e.name, apply_url: url });
          note(`   + ${e.name} queued for review (${url})`);
          break;
        }
      } catch (err) {
        note(`   x ${e.name}: ${err.message}`);
      }
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Driver

async function checkSource(source) {
  const page = await fetchPage(source.url, source.fetch_mode);
  const health = nextHealth(source, page);
  const stamp = new Date().toISOString();

  if (!page.ok) {
    if (!dry) await must(db.from("sources").update({ ...health, last_checked_at: stamp }).eq("id", source.id));
    note(`${source.label}: fetch failed (HTTP ${page.status || "network"}), failures ${health.fail_count}, health ${health.health}`);
    const linked = source.kind === "university_list" ? [] : await must(db.from("scholarships").select("name").eq("source_id", source.id));
    for (const l of linked) result(l.name, "page unreachable", `HTTP ${page.status || "no response"}, ${health.fail_count} failure(s) in a row, now ${health.health}`);
    return;
  }

  if (page.rendered) note(`${source.label}: read with a browser (${page.text.length} characters)`);
  const hash = hashOf(page.text + " " + page.links.map((l) => l.href).join(" "));
  const changed = hash !== source.content_hash;

  let processed = true;
  try {
    if (source.kind === "university_list") {
      if ((changed || force) && GEMINI_API_KEY) await discover(source, page);
    } else {
      const scholarships = await must(db.from("scholarships").select("id, slug, name, date_note, cycles(intake_year, deadline, basis)").eq("source_id", source.id));
      processed = await checkProgram(source, scholarships, page, changed);
    }
  } catch (err) {
    note(`${source.label}: ${err.message}`);
    processed = false;
  }

  if (!dry) {
    await must(db.from("sources").update({ ...health, last_checked_at: stamp, ...(page.rendered && source.fetch_mode !== "browser" ? { fetch_mode: "browser" } : {}), ...(processed ? { content_hash: hash, ...(changed ? { last_changed_at: stamp } : {}) } : {}) }).eq("id", source.id));
  }
  if (changed && source.content_hash) note(`${source.label}: page content changed`);
}

await syncSources();
await syncRegistryLists();

if (registry) {
  if (!GEMINI_API_KEY) {
    console.error("The registry run needs GEMINI_API_KEY.");
    process.exit(1);
  }
  await runRegistry();
  await closeBrowser();
  console.log(`${dry ? "[dry run] " : ""}Registry run finished with ${activeModel}.`);
  console.log(report.join("\n"));
  process.exit(0);
}

if (seed) {
  if (!GEMINI_API_KEY) {
    console.error("Seeding needs GEMINI_API_KEY.");
    process.exit(1);
  }
  await runSeed();
  await closeBrowser();
  console.log(`${dry ? "[dry run] " : ""}Seed finished with ${activeModel}.`);
  console.log(report.join("\n"));
  process.exit(0);
}

let query = db.from("sources").select("*").neq("health", "dead");
if (only) {
  const row = await must(db.from("scholarships").select("source_id").eq("slug", only).single());
  query = query.eq("id", row.source_id);
}
const all = await must(query.order("last_checked_at", { ascending: true, nullsFirst: true }));
const sources = all.filter((s) => (s.kind === "university_list" ? doLists : doPrograms));
for (const source of sources) await checkSource(source);

await closeBrowser();
console.log(`${dry ? "[dry run] " : ""}Checked ${sources.length} source(s) with ${GEMINI_API_KEY ? activeModel : "no model"}.`);
console.log(report.length ? report.join("\n") : "Nothing needs review.");
if (results.size) {
  const order = OUTCOMES;
  console.log("\nVERIFICATION REPORT (" + results.size + " scholarships)");
  for (const outcome of order) {
    const rows = [...results.values()].filter((r) => r.outcome === outcome).sort((a, b) => a.name.localeCompare(b.name));
    if (!rows.length) continue;
    console.log("\n" + outcome.toUpperCase() + " (" + rows.length + ")");
    for (const r of rows) console.log("  " + r.name + " : " + r.detail);
  }
}
if (!GEMINI_API_KEY) console.log("(Extraction is off. Set GEMINI_API_KEY to enable it.)");
