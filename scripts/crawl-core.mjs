// Pure helpers for the crawler: no network, no database, so they can be unit tested.
import { createHash } from "node:crypto";

const DAY = 86_400_000;

/** Main readable text of a page: scripts, styles and page chrome removed, whitespace collapsed. */
export function mainText(html) {
  return html
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|noscript|svg|nav|header|footer|aside|form|iframe)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]*);/gi, decodeEntity)
    .replace(/\s+/g, " ")
    .trim();
}

const NAMED_ENTITIES = {
  nbsp: " ", amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”",
  ndash: "–", mdash: "—", hellip: "…", copy: "©", euro: "€", middot: "·", bull: "•",
};

/** One HTML entity as the character it stands for. An entity this does not know is left as written. */
function decodeEntity(whole, body) {
  if (body[0] === "#") {
    const code = body[1].toLowerCase() === "x" ? Number.parseInt(body.slice(2), 16) : Number.parseInt(body.slice(1), 10);
    return Number.isInteger(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
  }
  return NAMED_ENTITIES[body.toLowerCase()] ?? whole;
}

export const hashOf = (text) => createHash("sha256").update(text.toLowerCase()).digest("hex");

// Curly and straight quotes are the same text: models often straighten them when they quote.
const squash = (s) => s.toLowerCase().replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, " ").trim();

/** A quote counts as evidence only when it really appears in the page text. */
export function quoteInPage(quote, pageText) {
  if (typeof quote !== "string" || quote.trim().length < 8) return false;
  return squash(pageText).includes(squash(quote));
}

const isIso = (v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

const MONTH_NAMES = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];

/**
 * A quote supports a date only if it actually states that day and month (or the whole date in
 * numeric form). "Deadline likely in December 2026" supports no particular day.
 */
export function quoteSupportsDate(quote, iso) {
  if (typeof quote !== "string" || !isIso(iso)) return false;
  const [y, m, d] = iso.split("-").map(Number);
  const q = quote.toLowerCase();
  if (q.includes(iso)) return true;
  if (new RegExp("(?<!\\d)0?" + d + "[./-]0?" + m + "[./-](?:" + y + "|" + String(y).slice(2) + ")(?!\\d)").test(q)) return true;
  const name = MONTH_NAMES[m - 1];
  const spellings = [name, name.slice(0, 3), ...(m === 9 ? ["sept"] : [])].join("|");
  const monthHit = new RegExp("\\b(?:" + spellings + ")\\b").test(q);
  const dayHit = new RegExp("(?<!\\d)0?" + d + "(?:st|nd|rd|th)?(?!\\d)").test(q);
  return monthHit && dayHit;
}

/**
 * Turns the model's raw answer into a proposal, keeping only what the page supports.
 * Returns null when nothing usable is left (no verified, current deadline).
 */
export function validateExtraction(raw, pageText, now = Date.now()) {
  if (!raw || typeof raw !== "object") return null;

  const deadlineOk = isIso(raw.deadline) && Date.parse(raw.deadline) + DAY > now && quoteInPage(raw.deadline_evidence, pageText) && quoteSupportsDate(raw.deadline_evidence, raw.deadline);
  const opensOk = isIso(raw.opens_on) && quoteInPage(raw.opens_evidence, pageText) && quoteSupportsDate(raw.opens_evidence, raw.opens_on);
  const majors = Array.isArray(raw.majors) ? raw.majors.filter((m) => typeof m === "string" && m.length < 80) : [];
  const majorsOk = majors.length > 0 && quoteInPage(raw.majors_evidence, pageText);

  if (!deadlineOk && !majorsOk) return null;

  const proposal = { confidence: {}, evidence: {} };
  if (deadlineOk) {
    proposal.intake_year = Number.isInteger(raw.intake_year) ? raw.intake_year : new Date(raw.deadline).getUTCFullYear();
    proposal.deadline = raw.deadline;
    proposal.evidence.deadline = raw.deadline_evidence;
    proposal.confidence.deadline = 0.9;
    if (opensOk) {
      proposal.opens_on = raw.opens_on;
      proposal.evidence.opens_on = raw.opens_evidence;
      proposal.confidence.opens_on = 0.9;
    }
  }
  if (majorsOk) {
    proposal.majors = majors;
    proposal.evidence.majors = raw.majors_evidence;
    proposal.confidence.majors = 0.8;
  }
  return proposal;
}

/**
 * Decides what a proposal means for a scholarship's stored cycles.
 * "matches": the page confirms the stored confirmed deadline. "review": a human should look.
 */
export function compareWithStored(proposal, cycles) {
  const result = { verified: false, needsReview: false };
  if (proposal.deadline) {
    const stored = cycles.find((c) => c.intake_year === proposal.intake_year);
    if (stored && stored.deadline === proposal.deadline && stored.basis === "confirmed") result.verified = true;
    else result.needsReview = true;
  }
  if (proposal.majors?.length) result.needsReview = true;
  return result;
}

/** Health of a source after a fetch attempt. Three failures in a row move it out of "ok". */
export function nextHealth(prev, outcome) {
  if (outcome.ok) return { fail_count: 0, health: "ok" };
  const fail_count = (prev.fail_count ?? 0) + 1;
  if (fail_count < 3) return { fail_count, health: prev.health ?? "ok" };
  return { fail_count, health: [404, 410].includes(outcome.status) ? "dead" : "blocked" };
}

/** Identity of a proposal: the facts it asserts, not the quotes or links around them. */
export const proposalKey = (p) =>
  JSON.stringify([p.intake_year ?? null, p.deadline ?? null, p.opens_on ?? null, [...(p.majors ?? [])].sort()]);

// ---------------------------------------------------------------------------------------------
// Discovery of new scholarships from listing pages

const strip = (s) => s.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();

/** Normalises a URL for comparison: lower-case host, no fragment, no trailing slash. */
export function normalizeUrl(u) {
  try {
    const x = new URL(u);
    x.hash = "";
    return (x.protocol + "//" + x.host.toLowerCase().replace(/^www\./, "") + x.pathname.replace(/\/+$/, "") + x.search).toLowerCase();
  } catch {
    return null;
  }
}

const NAME_NOISE = new Set(["the", "and", "for", "of", "in", "scholarship", "scholarships", "program", "programme", "programs", "programmes", "award", "awards", "grant", "grants", "fellowship", "fellowships", "international", "students", "student"]);

/** A name reduced to its distinctive words, so "Gates Cambridge Scholarships" equals "Gates Cambridge Scholarship". */
export const nameKey = (name) =>
  String(name ?? "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .split(" ")
    .filter((t) => t && !NAME_NOISE.has(t))
    .join(" ");

/** True when a scholarship with this name or URL is already known. existing: [{name, apply_url}] */
export function isKnown(name, url, existing) {
  const k = nameKey(name);
  const u = normalizeUrl(url ?? "");
  return existing.some((e) => (k && nameKey(e.name) === k) || (u && normalizeUrl(e.apply_url ?? "") === u));
}

/** Every http(s) link on the page as {text, href}, resolved against the page URL. */
export function harvestLinks(html, baseUrl) {
  const out = [];
  const seen = new Set();
  const re = /<a\b[^>]*?href\s*=\s*(["'])(.*?)\1[^>]*>([\s\S]*?)<\/a>/gi;
  for (const m of html.matchAll(re)) {
    let href;
    try {
      href = new URL(m[2].trim(), baseUrl);
    } catch {
      continue;
    }
    if (!/^https?:$/.test(href.protocol)) continue;
    href.hash = "";
    const text = strip(m[3]).slice(0, 140);
    const key = href.href + "|" + text;
    if (!text || seen.has(key)) continue;
    seen.add(key);
    out.push({ text, href: href.href });
  }
  return out;
}

const LETTERS = { "ł": "l", "Ł": "L", "ø": "o", "Ø": "O", "đ": "d", "Đ": "D", "ß": "ss", "æ": "ae", "Æ": "AE", "œ": "oe", "ı": "i" };

export const slugify = (name) =>
  name
    .replace(/[łŁøØđĐßæÆœı]/g, (c) => LETTERS[c])
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);

const LEVELS = ["Master", "PhD"];
export const FIELD_CATEGORIES = [
  "Business & Economics", "Computer Science", "Engineering", "Environment & Agriculture", "Humanities & Arts",
  "Law", "Medicine & Health", "Natural Sciences", "Social Sciences", "Education",
];

/**
 * Keeps only candidates the page supports: the name quote is on the page or in a link, the apply URL
 * is a real link on the page, the level is master's or PhD, and the scholarship is not already known.
 * existing: [{name, apply_url}] of scholarships already in the database or already queued.
 * onReject(candidate, reason) is called for every candidate that is dropped.
 */
/**
 * Sites that list other people's scholarships or sell student leads. Every scholarship must link to the official page,
 * so a candidate whose link points here is never queued, however it was found.
 */
export const AGGREGATOR_HOSTS = [
  "scholars4dev.com", "scholarshipportal.com", "mastersportal.com", "bachelorsportal.com", "phdportal.com", "shortcoursesportal.com",
  "educations.com", "studyportals.com", "scholarship-positions.com", "scholarshipdb.net", "opportunitiesforafricans.com", "afterschoolafrica.com",
];

export function isAggregatorUrl(u) {
  try {
    const host = new URL(u).hostname.toLowerCase().replace(/^www\./, "");
    return AGGREGATOR_HOSTS.some((h) => host === h || host.endsWith("." + h));
  } catch {
    return false;
  }
}

export function validateCandidates(raw, { pageText, links, existing = [], sourceCountry = null, onReject = () => {} }) {
  if (!Array.isArray(raw)) return [];
  const corpus = squash(pageText + " " + links.map((l) => l.text).join(" "));
  const linkSet = new Set(links.map((l) => normalizeUrl(l.href)).filter(Boolean));
  const seen = new Set();
  const accepted = [];

  for (const c of raw) {
    if (!c || typeof c.name !== "string") {
      onReject(c, "no name");
      continue;
    }
    const name = c.name.trim();
    const url = normalizeUrl(c.apply_url ?? "");
    const levels = normalizeLevels(c.levels);
    const quote = typeof c.name_evidence === "string" ? c.name_evidence : name;
    const reason =
      name.length < 4 || name.length > 140 ? "bad name length"
      : !url || !String(c.apply_url).toLowerCase().startsWith("https://") ? "no https apply URL"
      : isAggregatorUrl(c.apply_url) ? "link points to an aggregator, not the official page"
      : levels.length === 0 ? "not master's or PhD"
      : !linkSet.has(url) ? "URL is not a link on the page"
      : quote.trim().length < 4 || !corpus.includes(squash(quote)) ? "name quote not on the page"
      : isKnown(name, c.apply_url, existing) ? "already known"
      : seen.has(url) ? "duplicate in this page"
      : null;
    if (reason) {
      onReject(c, reason);
      continue;
    }
    seen.add(url);

    const fields = Array.isArray(c.fields) ? c.fields.filter((f) => FIELD_CATEGORIES.includes(f)) : [];
    const fundingKnown = c.funding === "full" || c.funding === "partial";
    accepted.push({
      kind: "new_scholarship",
      name,
      provider: typeof c.provider === "string" && c.provider.trim() ? c.provider.trim().slice(0, 140) : "Not stated",
      host_country: typeof c.host_country === "string" && c.host_country.trim() ? c.host_country.trim() : (sourceCountry ?? "Not stated"),
      levels,
      fields: fields.length ? fields : ["All"],
      funding: fundingKnown ? c.funding : "partial",
      description: typeof c.description === "string" ? c.description.trim().slice(0, 300) : "",
      apply_url: c.apply_url,
      evidence: { name: quote },
      confidence: { name: 0.8, apply_url: 0.9, funding: fundingKnown ? 0.6 : 0.2 },
    });
  }
  return accepted;
}

// ---------------------------------------------------------------------------------------------
// Verification of a scholarship the model named, against that scholarship's own page

/** Maps the many ways a level is written ("Master's", "MSc", "Doctoral") to "Master" or "PhD". */
export function normalizeLevels(list) {
  const out = new Set();
  for (const raw of Array.isArray(list) ? list : []) {
    const l = String(raw).toLowerCase();
    if (/master|msc|\bma\b|postgraduate|graduate/.test(l) && !/under/.test(l)) out.add("Master");
    if (/phd|ph\.d|doctor|dphil/.test(l)) out.add("PhD");
  }
  return [...out];
}

const STOP = new Set(["the", "and", "for", "scholarship", "scholarships", "program", "programme", "award", "awards", "grant", "grants", "fellowship", "of", "in", "to"]);

/** A short quote from the page that contains the scholarship's name, or null when the page does not name it. */
export function nameOnPage(name, pageText) {
  const hay = pageText.replace(/\s+/g, " ");
  const low = hay.toLowerCase();
  const full = name.toLowerCase().replace(/\s+/g, " ").trim();
  let at = low.indexOf(full);
  if (at < 0) {
    const tokens = [...new Set(full.split(/[^\p{L}\p{N}]+/u).filter((t) => t.length >= 5 && !STOP.has(t)))];
    if (tokens.length < 2 || !tokens.every((t) => low.includes(t))) return null;
    at = low.indexOf(tokens[0]);
  }
  const from = Math.max(0, at - 20);
  return hay.slice(from, from + 120).trim();
}

/**
 * Turns the model's reading of a scholarship's own page into a candidate.
 * It needs the page to name the scholarship and to state a master's or PhD level, with quotes.
 */
export function validatePageCandidate(raw, { name, url, pageText, existing = [], country = null }) {
  if (isAggregatorUrl(url)) return { reason: "link points to an aggregator, not the official page" };
  if (!raw || raw.is_scholarship !== true) return { reason: "page is not a scholarship" };
  const nameQuote = nameOnPage(name, pageText);
  if (!nameQuote) return { reason: "page does not name it" };
  const levels = normalizeLevels(raw.levels);
  if (levels.length === 0) return { reason: "no master's or PhD level" };
  if (!quoteInPage(raw.levels_evidence, pageText)) return { reason: "level quote not on the page" };
  if (isKnown(name, url, existing)) return { reason: "already known" };

  const fields = Array.isArray(raw.fields) ? raw.fields.filter((f) => FIELD_CATEGORIES.includes(f)) : [];
  const fundingKnown = (raw.funding === "full" || raw.funding === "partial") && quoteInPage(raw.funding_evidence, pageText);
  return {
    candidate: {
      kind: "new_scholarship",
      name,
      provider: typeof raw.provider === "string" && raw.provider.trim() ? raw.provider.trim().slice(0, 140) : "Not stated",
      host_country: typeof raw.host_country === "string" && raw.host_country.trim() ? raw.host_country.trim() : (country ?? "Not stated"),
      levels,
      fields: fields.length ? fields : ["All"],
      funding: fundingKnown ? raw.funding : "partial",
      description: typeof raw.description === "string" ? raw.description.trim().slice(0, 300) : "",
      apply_url: url,
      evidence: { name: nameQuote, levels: raw.levels_evidence, ...(fundingKnown ? { funding: raw.funding_evidence } : {}) },
      confidence: { name: 0.9, levels: 0.8, funding: fundingKnown ? 0.7 : 0.2 },
    },
  };
}

// ---------------------------------------------------------------------------------------------
// Month-only dates: the page says "by December 2026" and gives no day

const monthSpellings = (m) => [MONTH_NAMES[m - 1], MONTH_NAMES[m - 1].slice(0, 3), ...(m === 9 ? ["sept"] : [])].join("|");
const MONTH_LABELS = MONTH_NAMES.map((n) => n[0].toUpperCase() + n.slice(1));

/** A quote supports a month if it names that month and that year. */
export function quoteSupportsMonth(quote, ym) {
  if (typeof quote !== "string" || !/^\d{4}-\d{2}$/.test(ym)) return false;
  const [y, m] = ym.split("-").map(Number);
  if (m < 1 || m > 12) return false;
  const q = quote.toLowerCase();
  return new RegExp("\\b(?:" + monthSpellings(m) + ")\\b").test(q) && new RegExp("(?<!\\d)" + y + "(?!\\d)").test(q);
}

/**
 * The model's reading of a month-only deadline, kept only if its quote is on the page, names that month
 * and year, and the month has not already passed. Returns {month: "YYYY-MM", evidence} or null.
 */
export function validateMonthNote(raw, pageText, now = Date.now()) {
  if (!raw || typeof raw !== "object" || typeof raw.month !== "string" || !/^\d{4}-\d{2}$/.test(raw.month)) return null;
  const [y, m] = raw.month.split("-").map(Number);
  if (m < 1 || m > 12) return null;
  const today = new Date(now);
  if (y * 12 + (m - 1) < today.getUTCFullYear() * 12 + today.getUTCMonth()) return null;
  if (!quoteInPage(raw.evidence, pageText) || !quoteSupportsMonth(raw.evidence, raw.month)) return null;
  return { month: raw.month, evidence: raw.evidence };
}

const shortDate = (iso) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/**
 * The note shown next to a deadline. It states what the page says and how our date compares.
 * state is "same" when one of our cycle deadlines falls in that month, "different" when our nearest one does
 * not, and "none" when we have no dated cycle at all. agrees is true only for "same".
 */
export function monthNoteText(month, cycles) {
  const [y, m] = month.split("-").map(Number);
  const idx = y * 12 + (m - 1);
  const dated = cycles.filter((c) => c.deadline).map((c) => ({ c, gap: Math.abs(Number(c.deadline.slice(0, 4)) * 12 + Number(c.deadline.slice(5, 7)) - 1 - idx) })).sort((a, b) => a.gap - b.gap);
  const state = dated.length === 0 ? "none" : dated[0].gap === 0 ? "same" : "different";
  const agrees = state === "same";
  const tail = agrees
    ? "Our estimate falls in the same month."
    : dated.length
      ? "Our estimate (" + shortDate(dated[0].c.deadline) + ") is in a different month, so treat it with care."
      : "We do not have a date for this yet.";
  return { agrees, state, text: "The official page gives only a month for the deadline: " + MONTH_LABELS[m - 1] + " " + y + ". No day is stated. " + tail };
}
