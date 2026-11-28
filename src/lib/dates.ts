import type { Status } from "../types";

const DAY = 86_400_000;

/** "03/12/2026" as DD/MM/YYYY, always numeric so no reader has to guess day from month. */
export function numericDate(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
}

export function longDate(iso: string | null | undefined): string {
  if (!iso) return "not known";
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

export function shortDate(iso: string | null | undefined): string {
  if (!iso) return "–";
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

export function monthYear(iso: string | null | undefined): string {
  if (!iso) return "–";
  return new Date(iso).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
}

/** The one phrase for a scholarship whose official page has not been read for dates yet. */
export const NO_DATES = "No dates published yet";

/** Estimated, and the official page gave only a month: the day in the estimate is a placeholder, so it is never shown. */
export const isMonthOnly = (st: Status, dateNote: string | null) => st.estimated && !!dateNote && !!st.cycle?.deadline;

/** How the dates behind a status should be described under the date cells. */
export function basisLine(st: Status, monthOnly = false): string {
  if (!st.cycle) return "";
  if (monthOnly) return "Month only on official page";
  if (st.kind === "expected") {
    if (!st.closedOn) return `Projected from ${st.cycle.intakeYear - 1} cycle`;
    return `${st.closedEstimated ? "Closed about" : "Closed"} ${shortDate(st.closedOn)}. Next date projected`;
  }
  return st.estimated ? `Estimate for ${st.cycle.intakeYear} intake` : "Confirmed on official page";
}

export function verifiedShort(iso: string | null): { text: string; verified: boolean } {
  if (!iso) return { text: "Not yet verified", verified: false };
  const days = Math.floor((Date.now() - Date.parse(iso)) / DAY);
  return { text: days <= 0 ? "Verified today" : `Verified ${days} ${days === 1 ? "day" : "days"} ago`, verified: true };
}

export function verifiedLine(iso: string | null): { text: string; verified: boolean } {
  if (!iso) return { text: "Not yet verified against the official page", verified: false };
  const days = Math.floor((Date.now() - Date.parse(iso)) / DAY);
  return { text: days <= 0 ? "Verified today" : `Verified ${days} day${days === 1 ? "" : "s"} ago`, verified: true };
}
