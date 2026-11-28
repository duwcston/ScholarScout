export type Level = "Master" | "PhD";

export interface Cycle {
  intakeYear: number;
  opensOn: string | null; // ISO date
  deadline: string | null; // ISO date
  basis: "confirmed" | "estimated";
}

export interface Scholarship {
  id: string;
  slug: string;
  name: string;
  provider: string;
  country: string;
  levels: Level[];
  fields: string[];
  majors: string[];
  funding: "full" | "partial";
  coverage: string[];
  eligibility: string[];
  nationalities: string;
  duration: string;
  description: string;
  applyUrl: string;
  lastVerifiedAt: string | null;
  /** What the official page says when it gives only a month for the deadline. Never changes a date. */
  dateNote: string | null;
  dateNoteAt: string | null;
}

/** open: accepting applications. upcoming: a known cycle opens later. expected: no live cycle, next one projected from the last. */
export type StatusKind = "open" | "upcoming" | "expected";

/** Computed by the database (the scholarship_status view), never in the browser. */
export interface Status {
  kind: StatusKind;
  /** The cycle the status is about; for "expected" it is the projected next cycle. */
  cycle: Cycle | null;
  /** True when the dates behind this status are not confirmed by the official page. */
  estimated: boolean;
  daysLeft: number | null;
  /** For "expected" rows: when the last cycle ended, and whether that date was itself only an estimate. */
  closedOn: string | null;
  closedEstimated: boolean;
}

/** One row of a result page: the scholarship and where it stands today. */
export interface Row {
  s: Scholarship;
  st: Status;
}

export interface SearchResult {
  /** Matches across all pages. */
  total: number;
  /** Of those matches, how many are open to every field. */
  openToAll: number;
  deadlineMin: string | null;
  deadlineMax: string | null;
  rows: Row[];
}

export interface Facets {
  total: number;
  countries: string[];
  /** Scholarships naming each field specifically. Those open to all fields are not counted. */
  fields: { field: string; count: number }[];
}
