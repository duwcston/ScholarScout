import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS module with no type declarations
import { compareWithStored, hashOf, isAggregatorUrl, mainText, nextHealth, quoteInPage, validateCandidates, validateExtraction } from "./crawl-core.mjs";

const NOW = Date.parse("2026-11-27");
const page = "Applications close on 15 January 2027 at 23:59 GMT. Open to Engineering and Law graduates.";

describe("mainText entities", () => {
  it("decodes numeric and named entities so a quote copied from the page still matches it", () => {
    const text = mainText("<p>levels 9 or 10 (master&#8217;s, PhD) &amp; fees &ndash; &#x20AC;10,000&nbsp;a year &rsquo;ok&rsquo; &unknown; &#0;</p>");
    expect(text).toBe("levels 9 or 10 (master’s, PhD) & fees – €10,000 a year ’ok’ &unknown; &#0;");
    expect(quoteInPage("levels 9 or 10 (master’s, PhD)", text)).toBe(true);
    expect(quoteInPage("levels 9 or 10 (master's, PhD)", text)).toBe(true);
  });
});

describe("mainText", () => {
  it("drops scripts, chrome and tags and collapses whitespace", () => {
    const html = "<nav>Menu</nav><script>var x=1</script><main><h1>Chevening</h1>\n<p>Closes  <b>7 Oct</b></p></main><footer>Cookies</footer>";
    expect(mainText(html)).toBe("Chevening Closes 7 Oct");
  });

  it("gives the same hash when only page chrome changes", () => {
    const a = mainText("<header>Today 1 Dec</header><p>Deadline 15 Jan</p>");
    const b = mainText("<header>Today 2 Dec</header><p>Deadline 15 Jan</p>");
    expect(hashOf(a)).toBe(hashOf(b));
  });
});

describe("quoteInPage", () => {
  it("accepts a quote that is on the page, ignoring case and spacing", () => {
    expect(quoteInPage("close on 15   JANUARY 2027", page)).toBe(true);
  });
  it("rejects invented or too-short quotes", () => {
    expect(quoteInPage("closes on 1 March 2027", page)).toBe(false);
    expect(quoteInPage("15 Jan", page)).toBe(false);
  });
});

describe("validateExtraction", () => {
  const good = { deadline: "2027-01-15", deadline_evidence: "close on 15 January 2027", intake_year: 2027 };

  it("keeps a verified, current deadline", () => {
    const p = validateExtraction(good, page, NOW);
    expect(p.deadline).toBe("2027-01-15");
    expect(p.confidence.deadline).toBeGreaterThan(0.5);
  });

  it("drops a deadline whose quote is not on the page", () => {
    expect(validateExtraction({ ...good, deadline_evidence: "closes on 3 March 2027" }, page, NOW)).toBeNull();
  });

  it("drops a deadline that has already passed", () => {
    const old = { deadline: "2026-01-15", deadline_evidence: "close on 15 January 2027" };
    expect(validateExtraction(old, page, NOW)).toBeNull();
  });

  it("keeps verified majors even when the dates are missing", () => {
    const p = validateExtraction({ majors: ["Engineering", "Law"], majors_evidence: "Open to Engineering and Law graduates" }, page, NOW);
    expect(p.majors).toEqual(["Engineering", "Law"]);
    expect(p.deadline).toBeUndefined();
  });

  it("rejects malformed input", () => {
    expect(validateExtraction(null, page, NOW)).toBeNull();
    expect(validateExtraction({ deadline: "15/01/2027", deadline_evidence: "close on 15 January 2027" }, page, NOW)).toBeNull();
  });
});

describe("compareWithStored", () => {
  const proposal = { deadline: "2027-01-15", intake_year: 2027 };
  it("verifies when the confirmed stored deadline matches", () => {
    expect(compareWithStored(proposal, [{ intake_year: 2027, deadline: "2027-01-15", basis: "confirmed" }])).toEqual({ verified: true, needsReview: false });
  });
  it("asks for review when the stored date is only an estimate", () => {
    expect(compareWithStored(proposal, [{ intake_year: 2027, deadline: "2027-01-15", basis: "estimated" }]).needsReview).toBe(true);
  });
  it("asks for review when the date differs or no cycle exists", () => {
    expect(compareWithStored(proposal, [{ intake_year: 2027, deadline: "2027-01-08", basis: "confirmed" }]).needsReview).toBe(true);
    expect(compareWithStored(proposal, []).needsReview).toBe(true);
  });
});

describe("nextHealth", () => {
  it("resets on success", () => {
    expect(nextHealth({ fail_count: 2, health: "ok" }, { ok: true })).toEqual({ fail_count: 0, health: "ok" });
  });
  it("only flags a source after three failures", () => {
    expect(nextHealth({ fail_count: 0, health: "ok" }, { ok: false, status: 403 })).toEqual({ fail_count: 1, health: "ok" });
    expect(nextHealth({ fail_count: 2, health: "ok" }, { ok: false, status: 403 })).toEqual({ fail_count: 3, health: "blocked" });
    expect(nextHealth({ fail_count: 2, health: "ok" }, { ok: false, status: 404 })).toEqual({ fail_count: 3, health: "dead" });
  });
});

describe("proposalKey", () => {
  it("ignores quotes and links, so a stored payload matches a fresh proposal", async () => {
    // @ts-expect-error plain JS module with no type declarations
    const { proposalKey } = await import("./crawl-core.mjs");
    const fresh = { intake_year: 2027, deadline: "2027-03-01", evidence: { deadline: "x" }, confidence: { deadline: 0.9 } };
    const stored = { intake_year: 2027, deadline: "2027-03-01", evidence_quotes: { deadline: "x" }, source_url: "https://a.test" };
    expect(proposalKey(stored)).toBe(proposalKey(fresh));
    expect(proposalKey({ ...stored, deadline: "2027-03-02" })).not.toBe(proposalKey(fresh));
  });
});

describe("discovery", () => {
  const html = '<nav><a href="/home">Home</a></nav><ul><li><a href="https://funder.example/awards/alpha">Alpha Master Award</a></li><li><a href="/beta">Beta PhD Grant</a></li><li><a href="mailto:x@y.z">Mail</a></li></ul>';
  const base = "https://study.example/scholarships/";

  it("harvests absolute http links with their text and skips mailto", async () => {
    // @ts-expect-error plain JS module with no type declarations
    const { harvestLinks } = await import("./crawl-core.mjs");
    const links = harvestLinks(html, base);
    expect(links).toContainEqual({ text: "Alpha Master Award", href: "https://funder.example/awards/alpha" });
    expect(links).toContainEqual({ text: "Beta PhD Grant", href: "https://study.example/beta" });
    expect(links.some((l: { href: string }) => l.href.startsWith("mailto"))).toBe(false);
  });

  it("accepts only candidates with a real link, a page quote and a master's or PhD level", async () => {
    // @ts-expect-error plain JS module with no type declarations
    const { harvestLinks, validateCandidates } = await import("./crawl-core.mjs");
    const links = harvestLinks(html, base);
    const pageText = "Scholarships for international students";
    const raw = [
      { name: "Alpha Master Award", name_evidence: "Alpha Master Award", apply_url: "https://funder.example/awards/alpha", levels: ["Master"], funding: "full", fields: ["Law", "Astrology"] },
      { name: "Invented Prize", name_evidence: "Invented Prize", apply_url: "https://funder.example/awards/invented", levels: ["Master"] },
      { name: "Beta PhD Grant", name_evidence: "Beta PhD Grant", apply_url: "https://study.example/beta", levels: ["Bachelor"] },
      { name: "Gamma Award", name_evidence: "not on the page at all", apply_url: "https://funder.example/awards/alpha", levels: ["PhD"] },
    ];
    const out = validateCandidates(raw, { pageText, links, existing: [], sourceCountry: "Finland" });
    expect(out.map((c: { name: string }) => c.name)).toEqual(["Alpha Master Award"]);
    expect(out[0].fields).toEqual(["Law"]);
    expect(out[0].host_country).toBe("Finland");
  });

  it("skips scholarships that already exist by name or by URL", async () => {
    // @ts-expect-error plain JS module with no type declarations
    const { harvestLinks, validateCandidates } = await import("./crawl-core.mjs");
    const links = harvestLinks(html, base);
    const raw = [{ name: "Alpha Master Award", name_evidence: "Alpha Master Award", apply_url: "https://funder.example/awards/alpha", levels: ["Master"] }];
    expect(validateCandidates(raw, { pageText: "", links, existing: [{ name: "alpha master award", apply_url: "" }] })).toHaveLength(0);
    expect(validateCandidates(raw, { pageText: "", links, existing: [{ name: "Other", apply_url: "https://www.funder.example/awards/alpha/" }] })).toHaveLength(0);
  });

  it("makes ASCII slugs", async () => {
    // @ts-expect-error plain JS module with no type declarations
    const { slugify } = await import("./crawl-core.mjs");
    expect(slugify("Marie Skłodowska-Curie Doctoral Networks")).toBe("marie-sklodowska-curie-doctoral-networks");
    expect(slugify("Türkiye Scholarships")).toBe("turkiye-scholarships");
  });
});

describe("page verification", () => {
  const page = "Chevening Scholarships are the UK government's global programme. We fund one-year master's degrees at any UK university. Fully funded awards cover tuition and a stipend.";
  const raw = {
    is_scholarship: true, levels: ["Master's"], levels_evidence: "We fund one-year master's degrees at any UK university",
    funding: "full", funding_evidence: "Fully funded awards cover tuition and a stipend", provider: "UK government", host_country: "United Kingdom", fields: ["Law", "Nonsense"],
  };

  it("normalises level wording", async () => {
    // @ts-expect-error plain JS module with no type declarations
    const { normalizeLevels } = await import("./crawl-core.mjs");
    expect(normalizeLevels(["Master's", "MSc", "Doctoral"])).toEqual(["Master", "PhD"]);
    expect(normalizeLevels(["Undergraduate", "Bachelor"])).toEqual([]);
  });

  it("finds a quote containing the name, or null when the page never names it", async () => {
    // @ts-expect-error plain JS module with no type declarations
    const { nameOnPage } = await import("./crawl-core.mjs");
    expect(nameOnPage("Chevening Scholarships", page)).toContain("Chevening");
    expect(nameOnPage("Rhodes Scholarship", page)).toBeNull();
  });

  it("accepts a page that names the scholarship and states a quoted level", async () => {
    // @ts-expect-error plain JS module with no type declarations
    const { validatePageCandidate } = await import("./crawl-core.mjs");
    const { candidate } = validatePageCandidate(raw, { name: "Chevening Scholarships", url: "https://www.chevening.org/", pageText: page });
    expect(candidate.levels).toEqual(["Master"]);
    expect(candidate.funding).toBe("full");
    expect(candidate.fields).toEqual(["Law"]);
    expect(candidate.evidence.name).toContain("Chevening");
  });

  it("rejects pages that fail a check", async () => {
    // @ts-expect-error plain JS module with no type declarations
    const { validatePageCandidate } = await import("./crawl-core.mjs");
    const ctx = { name: "Chevening Scholarships", url: "https://www.chevening.org/", pageText: page };
    expect(validatePageCandidate({ ...raw, is_scholarship: false }, ctx).reason).toBe("page is not a scholarship");
    expect(validatePageCandidate({ ...raw, levels_evidence: "made up quote about doctorates" }, ctx).reason).toBe("level quote not on the page");
    expect(validatePageCandidate(raw, { ...ctx, name: "Rhodes Scholarship" }).reason).toBe("page does not name it");
    expect(validatePageCandidate(raw, { ...ctx, existing: [{ name: "chevening scholarships", apply_url: "" }] }).reason).toBe("already known");
    expect(validatePageCandidate({ ...raw, funding_evidence: "invented" }, ctx).candidate.funding).toBe("partial");
  });
});

describe("duplicate detection", () => {
  it("treats names that differ only by generic words as the same scholarship", async () => {
    // @ts-expect-error plain JS module with no type declarations
    const { isKnown, nameKey } = await import("./crawl-core.mjs");
    const existing = [{ name: "Gates Cambridge Scholarship", apply_url: "https://www.gatescambridge.org/apply/" }, { name: "Erasmus Mundus Joint Masters", apply_url: "https://a.test/x" }];
    expect(nameKey("Gates Cambridge Scholarships")).toBe("gates cambridge");
    expect(isKnown("Gates Cambridge Scholarships", "https://other.test/gates", existing)).toBe(true);
    expect(isKnown("Erasmus Mundus Joint Masters Scholarships", "https://b.test/y", existing)).toBe(true);
    expect(isKnown("Different Award", "https://gatescambridge.org/apply", existing)).toBe(true); // same URL
    expect(isKnown("Skoll Scholarship", "https://skoll.org/", existing)).toBe(false);
  });
});

describe("quote must support the date", () => {
  it("accepts a quote that states the day and month, in several formats", async () => {
    // @ts-expect-error plain JS module with no type declarations
    const { quoteSupportsDate } = await import("./crawl-core.mjs");
    expect(quoteSupportsDate("to 15 December 2026 (14.00, Paris time)", "2026-12-15")).toBe(true);
    expect(quoteSupportsDate("closes on March 1, 2027.", "2027-03-01")).toBe(true);
    expect(quoteSupportsDate("Deadline 1st Sept", "2026-09-01")).toBe(true);
    expect(quoteSupportsDate("Applications close 15/01/2027", "2027-01-15")).toBe(true);
    expect(quoteSupportsDate("Deadline: 2027-01-15", "2027-01-15")).toBe(true);
    expect(quoteSupportsDate("Deadline for Applications 1 October for grants", "2027-10-01")).toBe(true);
  });

  it("rejects a quote that gives only a month, or a different day or month", async () => {
    // @ts-expect-error plain JS module with no type declarations
    const { quoteSupportsDate } = await import("./crawl-core.mjs");
    expect(quoteSupportsDate("Deadline Likely in December 2026", "2026-12-31")).toBe(false);
    expect(quoteSupportsDate("to 15 December 2026", "2026-12-16")).toBe(false);
    expect(quoteSupportsDate("to 15 December 2026", "2026-11-15")).toBe(false);
    expect(quoteSupportsDate("anything", "not-a-date")).toBe(false);
  });

  it("makes validateExtraction drop a deadline whose quote names no day", async () => {
    // @ts-expect-error plain JS module with no type declarations
    const { validateExtraction } = await import("./crawl-core.mjs");
    const page = "Award value up to $3,200. Deadline Likely in December 2026. Open to master's students.";
    const raw = { deadline: "2026-12-31", deadline_evidence: "Deadline Likely in December 2026", intake_year: 2026 };
    expect(validateExtraction(raw, page, Date.parse("2026-11-27"))).toBeNull();
  });
});

describe("month-only dates", () => {
  const NOW = Date.parse("2026-11-27");
  const page = "Award value up to $3,200. Deadline Likely in December 2026. Application Period: Apr 2027 - Sep 2027.";

  it("checks that a quote names the month and year", async () => {
    // @ts-expect-error plain JS module with no type declarations
    const { quoteSupportsMonth } = await import("./crawl-core.mjs");
    expect(quoteSupportsMonth("Deadline Likely in December 2026", "2026-12")).toBe(true);
    expect(quoteSupportsMonth("Application Period: Apr 2027 - Sep 2027", "2027-09")).toBe(true);
    expect(quoteSupportsMonth("Sept 2027", "2027-09")).toBe(true);
    expect(quoteSupportsMonth("Deadline Likely in December 2026", "2027-12")).toBe(false);
    expect(quoteSupportsMonth("Deadline Likely in December 2026", "2026-11")).toBe(false);
    expect(quoteSupportsMonth("anything", "2026-13")).toBe(false);
  });

  it("keeps a supported upcoming month and drops unsupported, past or malformed ones", async () => {
    // @ts-expect-error plain JS module with no type declarations
    const { validateMonthNote } = await import("./crawl-core.mjs");
    expect(validateMonthNote({ month: "2026-12", evidence: "Deadline Likely in December 2026" }, page, NOW)).toEqual({ month: "2026-12", evidence: "Deadline Likely in December 2026" });
    expect(validateMonthNote({ month: "2027-09", evidence: "Application Period: Apr 2027 - Sep 2027" }, page, NOW)?.month).toBe("2027-09");
    expect(validateMonthNote({ month: "2026-12", evidence: "Deadline is in December 2026 honestly" }, page, NOW)).toBeNull(); // quote not on the page
    expect(validateMonthNote({ month: "2026-10", evidence: "Deadline Likely in December 2026" }, page, NOW)).toBeNull(); // quote names another month
    expect(validateMonthNote({ month: "2026-10", evidence: "Applications closed in October 2026" }, "Applications closed in October 2026", NOW)).toBeNull(); // already past
    expect(validateMonthNote({ month: "December", evidence: "x" }, page, NOW)).toBeNull();
    expect(validateMonthNote(null, page, NOW)).toBeNull();
  });

  it("writes a note that says whether our estimate agrees", async () => {
    // @ts-expect-error plain JS module with no type declarations
    const { monthNoteText } = await import("./crawl-core.mjs");
    const same = monthNoteText("2026-12", [{ deadline: "2026-12-15" }]);
    expect(same.agrees).toBe(true);
    expect(same.state).toBe("same");
    expect(same.text).toContain("December 2026");
    expect(same.text).toContain("No day is stated");
    expect(same.text).toContain("same month");
    const differs = monthNoteText("2027-09", [{ deadline: "2027-03-30" }, { deadline: "2027-10-15" }]);
    expect(differs.agrees).toBe(false);
    expect(differs.state).toBe("different");
    expect(differs.text).toContain("15 Oct 2027");
    expect(differs.text).toContain("different month");
    expect(monthNoteText("2027-09", []).text).toContain("do not have a date");
    expect(monthNoteText("2027-09", []).state).toBe("none");
  });
});

describe("aggregators", () => {
  it("recognises aggregator hosts, including subdomains, and nothing else", () => {
    expect(isAggregatorUrl("https://www.scholars4dev.com/123/x")).toBe(true);
    expect(isAggregatorUrl("https://www.educations.com/scholarships/a")).toBe(true);
    expect(isAggregatorUrl("https://de.mastersportal.com/x")).toBe(true);
    expect(isAggregatorUrl("https://www.daad.de/en/")).toBe(false);
    expect(isAggregatorUrl("https://notscholars4dev.com/")).toBe(false);
  });

  it("never queues a listed scholarship whose link is an aggregator page", () => {
    const links = [{ text: "Study a Master in Europe scholarship", href: "https://www.educations.com/scholarships/a-15211" }];
    const raw = [{ name: "Study a Master in Europe scholarship", name_evidence: "Study a Master in Europe scholarship", levels: ["Master"], apply_url: links[0].href }];
    const reasons: string[] = [];
    const out = validateCandidates(raw, { pageText: "Study a Master in Europe scholarship", links, onReject: (_c: unknown, why: string) => reasons.push(why) });
    expect(out).toEqual([]);
    expect(reasons[0]).toMatch(/aggregator/);
  });
});
