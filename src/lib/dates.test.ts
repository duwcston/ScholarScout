import { describe, expect, it } from "vitest";
import { basisLine, isMonthOnly } from "./dates";
import type { Status } from "../types";

const cycle = { intakeYear: 2027, opensOn: null, deadline: "2027-09-15", basis: "estimated" as const };
const status = (over: Partial<Status> = {}): Status => ({ kind: "upcoming", cycle, estimated: true, daysLeft: null, closedOn: null, closedEstimated: false, ...over });

describe("month-only dates", () => {
  it("hides the placeholder day only when the date is an estimate and the page gave a month", () => {
    expect(isMonthOnly(status(), "The page says September 2027")).toBe(true);
    expect(isMonthOnly(status(), null)).toBe(false);
    expect(isMonthOnly(status({ estimated: false }), "note")).toBe(false);
    expect(isMonthOnly(status({ cycle: null }), "note")).toBe(false);
  });
});

describe("basisLine after a deadline passes", () => {
  it("says when the last cycle closed, and that the next date is only projected", () => {
    expect(basisLine(status({ kind: "expected", closedOn: "2026-11-20" }))).toBe("Closed 20 Nov 2026. Next date projected");
  });
  it("says 'about' when the date that passed was itself an estimate", () => {
    expect(basisLine(status({ kind: "expected", closedOn: "2024-03-01", closedEstimated: true }))).toBe("Closed about 1 Mar 2024. Next date projected");
  });
  it("falls back to the cycle year when no close date is known", () => {
    expect(basisLine(status({ kind: "expected" }))).toBe("Projected from 2026 cycle");
  });
});

describe("basisLine", () => {
  it("says nothing when there is no cycle, since the cell already says so", () => {
    expect(basisLine(status({ cycle: null }))).toBe("");
  });
  it("labels month-only, estimated and confirmed dates differently", () => {
    expect(basisLine(status(), true)).toBe("Month only on official page");
    expect(basisLine(status())).toBe("Estimate for 2027 intake");
    expect(basisLine(status({ estimated: false }))).toBe("Confirmed on official page");
  });
});
