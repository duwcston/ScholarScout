import type { Level, Scholarship, StatusKind } from "../types";

/** What the visitor has chosen. The database does the filtering (see search_scholarships). */
export interface Filters {
  q: string;
  country: string;
  degree: "" | Level;
  fields: string[];
  major: string;
  /** Keep programmes open to every field when a field or major filter is active. */
  includeAll: boolean;
  funding: "" | Scholarship["funding"];
  status: "" | StatusKind;
  /** "" is soonest deadline first. */
  sort: "" | "verified" | "name";
}

export type View = "all" | "saved" | "compare";

export const EMPTY: Filters = { q: "", country: "", degree: "", fields: [], major: "", includeAll: true, funding: "", status: "", sort: "" };

export interface PageState {
  filters: Filters;
  view: View;
  compare: string[];
  page: number;
}

const pick = <T extends string>(v: string | null, allowed: readonly T[]): T | "" => (allowed.includes(v as T) ? (v as T) : "");

export function fromParams(p: URLSearchParams): PageState {
  const page = Number.parseInt(p.get("page") ?? "1", 10);
  return {
    filters: {
      q: p.get("q") ?? "",
      country: p.get("country") ?? "",
      degree: pick(p.get("degree"), ["Master", "PhD"] as const),
      fields: (p.get("fields") ?? "").split(",").filter(Boolean),
      major: p.get("major") ?? "",
      includeAll: p.get("named") !== "1",
      funding: pick(p.get("funding"), ["full", "partial"] as const),
      status: pick(p.get("status"), ["open", "upcoming", "expected"] as const),
      sort: pick(p.get("sort"), ["verified", "name"] as const),
    },
    view: pick(p.get("view"), ["saved", "compare"] as const) || "all",
    compare: (p.get("compare") ?? "").split(",").filter(Boolean).slice(0, 4),
    page: Number.isFinite(page) && page > 1 ? page : 1,
  };
}

export function toParams({ filters: f, view, compare, page }: PageState): URLSearchParams {
  const p = new URLSearchParams();
  if (f.q) p.set("q", f.q);
  if (f.country) p.set("country", f.country);
  if (f.degree) p.set("degree", f.degree);
  if (f.fields.length) p.set("fields", f.fields.join(","));
  if (f.major) p.set("major", f.major);
  if (!f.includeAll) p.set("named", "1");
  if (f.funding) p.set("funding", f.funding);
  if (f.status) p.set("status", f.status);
  if (f.sort) p.set("sort", f.sort);
  if (view !== "all") p.set("view", view);
  if (compare.length) p.set("compare", compare.join(","));
  if (page > 1) p.set("page", String(page));
  return p;
}

/** Filters the visitor has set, not counting the sort order. */
export const activeFilterCount = (f: Filters) =>
  [f.country, f.degree, f.major, f.funding, f.status].filter(Boolean).length + (f.fields.length ? 1 : 0) + (f.includeAll ? 0 : 1);

export const isFiltered = (f: Filters) => f.q !== "" || activeFilterCount(f) > 0;

/** A scholarship open to every field matches any field selection. */
export const opensToAllFields = (s: Scholarship) => s.fields.includes("All");

/** "Law: 3 named and 12 open to all fields", or null when no field is selected. */
export function fieldSummary(selected: string[], total: number, openToAll: number): string | null {
  if (!selected.length) return null;
  return `${selected.join(", ")}: ${total - openToAll} named and ${openToAll} open to all fields`;
}
