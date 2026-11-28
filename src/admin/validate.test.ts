import { describe, expect, it } from "vitest";
import { changedKeys, splitLines, splitList, validateCycle, validateScholarship, type ScholarshipDraft } from "./validate";

const good: ScholarshipDraft = {
  name: "Chevening Scholarships", provider: "FCDO", host_country: "United Kingdom", levels: ["Master"], fields: [],
  funding: "full", description: "A fully funded master's.", apply_url: "https://www.chevening.org/scholarships/",
};

describe("validateScholarship", () => {
  it("accepts a complete scholarship", () => {
    expect(validateScholarship(good)).toEqual([]);
  });

  it("rejects what would break the site: short name, no level, a link that is not https", () => {
    const problems = validateScholarship({ ...good, name: "abc", levels: [], apply_url: "http://example.com/x" });
    expect(problems).toHaveLength(3);
    expect(validateScholarship({ ...good, apply_url: "not a url" })[0]).toMatch(/valid web address/);
    expect(validateScholarship({ ...good, apply_url: "javascript:alert(1)" })[0]).toMatch(/https/);
  });

  it("asks for a provider and country instead of saving blanks", () => {
    expect(validateScholarship({ ...good, provider: "  ", host_country: "" })).toHaveLength(2);
  });
});

describe("validateCycle", () => {
  const cycle = { intake_year: "2027", opens_on: "2026-10-01", deadline: "2027-01-15", basis: "confirmed" as const };

  it("accepts a normal cycle and one with only a deadline", () => {
    expect(validateCycle(cycle)).toEqual([]);
    expect(validateCycle({ ...cycle, opens_on: "" })).toEqual([]);
  });

  it("rejects impossible dates, a cycle that opens after it closes, and no dates at all", () => {
    expect(validateCycle({ ...cycle, deadline: "2027-02-30" })[0]).toMatch(/deadline is not a real date/);
    expect(validateCycle({ ...cycle, opens_on: "2027-03-01" })[0]).toMatch(/opens after/);
    expect(validateCycle({ ...cycle, opens_on: "", deadline: "" })[0]).toMatch(/open date or a deadline/);
  });

  it("rejects a missing or silly intake year", () => {
    expect(validateCycle({ ...cycle, intake_year: "" })).toHaveLength(1);
    expect(validateCycle({ ...cycle, intake_year: "27" })).toHaveLength(1);
    expect(validateCycle({ ...cycle, intake_year: "2027.5" })).toHaveLength(1);
  });
});

describe("list helpers", () => {
  it("splitLines drops blanks and trims", () => {
    expect(splitLines(" Tuition \r\n\n Stipend  \n")).toEqual(["Tuition", "Stipend"]);
  });
  it("splitList accepts commas or lines and drops repeats", () => {
    expect(splitList("Law, Economics\nLaw ,  ")).toEqual(["Law", "Economics"]);
  });
});

describe("changedKeys", () => {
  it("names only the values that differ, not arrays that merely got rebuilt", () => {
    expect(changedKeys({ a: 1, levels: ["Master"], b: null }, { a: 2, levels: ["Master"], c: "x" })).toEqual(["a", "c"]);
    expect(changedKeys({ a: undefined }, { a: null })).toEqual([]);
  });
});
