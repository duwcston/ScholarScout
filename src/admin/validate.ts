import type { Level } from "../types";

/** The field-of-study categories the crawler and the filters use. scripts/crawl-core.mjs holds the same list (a test keeps them equal). */
export const FIELD_CATEGORIES = [
  "Business & Economics", "Computer Science", "Engineering", "Environment & Agriculture", "Humanities & Arts",
  "Law", "Medicine & Health", "Natural Sciences", "Social Sciences", "Education",
];

export const LEVELS: Level[] = ["Master", "PhD"];

/** What an admin can change about a scholarship, as the form holds it. */
export interface ScholarshipDraft {
  name: string;
  provider: string;
  host_country: string;
  levels: Level[];
  /** Empty means open to all fields. */
  fields: string[];
  funding: "full" | "partial";
  description: string;
  apply_url: string;
}

/** One yearly cycle, with dates as the date inputs give them ("YYYY-MM-DD" or ""). */
export interface CycleDraft {
  intake_year: string;
  opens_on: string;
  deadline: string;
  basis: "confirmed" | "estimated";
}

const isIsoDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v;

/** Problems that stop a scholarship from being saved. Empty means it is fine. */
export function validateScholarship(d: ScholarshipDraft): string[] {
  const problems: string[] = [];
  const name = d.name.trim();
  if (name.length < 4 || name.length > 140) problems.push("The name needs 4 to 140 characters.");
  if (!d.provider.trim()) problems.push("Add the provider, or write \"Not stated\".");
  if (!d.host_country.trim()) problems.push("Add the host country, or write \"Not stated\".");
  if (d.levels.length === 0) problems.push("Pick at least one degree level.");
  if (d.description.length > 1000) problems.push("The description is longer than 1000 characters.");
  try {
    if (new URL(d.apply_url).protocol !== "https:") problems.push("The official page link must start with https://.");
  } catch {
    problems.push("The official page link is not a valid web address.");
  }
  return problems;
}

/** Problems with one cycle. An empty draft with no dates at all is a problem too, since it says nothing. */
export function validateCycle(c: CycleDraft): string[] {
  const problems: string[] = [];
  const year = Number(c.intake_year);
  if (!Number.isInteger(year) || year < 2000 || year > 2100) problems.push("The intake year must be between 2000 and 2100.");
  if (c.opens_on && !isIsoDate(c.opens_on)) problems.push("The open date is not a real date.");
  if (c.deadline && !isIsoDate(c.deadline)) problems.push("The deadline is not a real date.");
  if (!c.opens_on && !c.deadline) problems.push("Give an open date or a deadline.");
  if (c.opens_on && c.deadline && isIsoDate(c.opens_on) && isIsoDate(c.deadline) && c.opens_on > c.deadline) problems.push("The cycle opens after its deadline.");
  return problems;
}

/** Text from a box with one entry per line, without blanks. */
export const splitLines = (text: string): string[] => text.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);

/** Text from a box with entries separated by commas or new lines, without blanks or repeats. */
export const splitList = (text: string): string[] => [...new Set(text.split(/[,\n]/).map((s) => s.trim()).filter(Boolean))];

/** The keys whose values differ between two objects, in a stable order. Compares by value, so a new array with the same items is not a change. */
export function changedKeys(before: Record<string, unknown>, after: Record<string, unknown>): string[] {
  return [...new Set([...Object.keys(before), ...Object.keys(after)])]
    .filter((k) => JSON.stringify(before[k] ?? null) !== JSON.stringify(after[k] ?? null))
    .sort();
}
