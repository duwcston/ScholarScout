import { describe, expect, it } from "vitest";
import { EMPTY, activeFilterCount, fieldSummary, fromParams, isFiltered, toParams } from "./filters";

describe("url params", () => {
  it("round-trips filters, view, compare and page", () => {
    const state = { filters: { ...EMPTY, country: "Japan", fields: ["Law", "Engineering"], status: "open" as const }, view: "saved" as const, compare: ["a", "b"], page: 3 };
    expect(fromParams(toParams(state))).toEqual(state);
  });

  it("leaves page 1 out of the address", () => {
    expect(toParams({ filters: EMPTY, view: "all", compare: [], page: 1 }).toString()).toBe("");
    expect(toParams({ filters: EMPTY, view: "all", compare: [], page: 2 }).toString()).toBe("page=2");
  });

  it("ignores unknown values, junk pages and caps compare at four", () => {
    const parsed = fromParams(new URLSearchParams("degree=Bachelor&status=nope&compare=a,b,c,d,e&page=-4"));
    expect(parsed.filters.degree).toBe("");
    expect(parsed.filters.status).toBe("");
    expect(parsed.compare).toHaveLength(4);
    expect(parsed.page).toBe(1);
    expect(fromParams(new URLSearchParams("page=abc")).page).toBe(1);
  });
});

describe("sort", () => {
  it("round-trips, leaves the default out of the address and drops unknown values", () => {
    const state = { filters: { ...EMPTY, sort: "name" as const }, view: "all" as const, compare: [], page: 1 };
    expect(fromParams(toParams(state))).toEqual(state);
    expect(toParams({ ...state, filters: EMPTY }).toString()).toBe("");
    expect(fromParams(new URLSearchParams("sort=random")).filters.sort).toBe("");
  });
  it("is not counted as a filter", () => {
    expect(isFiltered({ ...EMPTY, sort: "verified" })).toBe(false);
    expect(activeFilterCount({ ...EMPTY, sort: "verified" })).toBe(0);
    expect(activeFilterCount({ ...EMPTY, country: "Japan", fields: ["Law"], includeAll: false })).toBe(3);
  });
});

describe("isFiltered", () => {
  it("is false for the empty filters and true once anything is set", () => {
    expect(isFiltered(EMPTY)).toBe(false);
    expect(isFiltered({ ...EMPTY, includeAll: false })).toBe(true);
  });
});

describe("fieldSummary", () => {
  it("splits named from open-to-all matches, and is null with no field selected", () => {
    expect(fieldSummary(["Law"], 15, 12)).toBe("Law: 3 named and 12 open to all fields");
    expect(fieldSummary([], 15, 12)).toBeNull();
  });
});
