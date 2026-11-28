import { createClient } from "@supabase/supabase-js";
import type { Facets, Level, Row, Scholarship, SearchResult, StatusKind } from "../types";
import type { Filters } from "./filters";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
if (!url || !key) throw new Error("Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY (see .env.example)");

export const db = createClient(url, key);

export const PAGE_SIZE = 20;

// Row shapes as the search_scholarships function returns them (see the search migration).
interface RowJson {
  id: string;
  slug: string;
  name: string;
  provider: string;
  host_country: string;
  levels: Level[];
  fields: string[];
  majors: string[];
  funding: Scholarship["funding"];
  coverage: string[];
  eligibility: string[];
  nationalities: string;
  duration: string;
  description: string;
  apply_url: string;
  last_verified_at: string | null;
  date_note: string | null;
  date_note_at: string | null;
  status: {
    kind: StatusKind;
    intake_year: number | null;
    opens_on: string | null;
    deadline: string | null;
    estimated: boolean;
    days_left: number | null;
    closed_on: string | null;
    closed_estimated: boolean | null;
  };
}
interface SearchJson {
  total: number;
  open_to_all: number;
  deadline_min: string | null;
  deadline_max: string | null;
  rows: RowJson[];
}

function toRow(r: RowJson): Row {
  const st = r.status;
  return {
    s: {
      id: r.id, slug: r.slug, name: r.name, provider: r.provider, country: r.host_country, levels: r.levels, fields: r.fields,
      majors: r.majors, funding: r.funding, coverage: r.coverage, eligibility: r.eligibility, nationalities: r.nationalities,
      duration: r.duration, description: r.description, applyUrl: r.apply_url, lastVerifiedAt: r.last_verified_at, dateNote: r.date_note, dateNoteAt: r.date_note_at,
    },
    st: {
      kind: st.kind,
      cycle: st.intake_year === null ? null : { intakeYear: st.intake_year, opensOn: st.opens_on, deadline: st.deadline, basis: st.estimated ? "estimated" : "confirmed" },
      estimated: st.estimated,
      daysLeft: st.days_left,
      closedOn: st.closed_on,
      closedEstimated: st.closed_estimated ?? false,
    },
  };
}

/** One page of results. `slugs` limits the search to those scholarships (saved list, comparison). */
export async function searchScholarships(f: Filters, page: number, slugs: string[] | null = null): Promise<SearchResult> {
  const { data, error } = await db.rpc("search_scholarships", {
    p_q: f.q,
    p_country: f.country,
    p_degree: f.degree,
    p_fields: f.fields,
    p_major: f.major,
    p_include_all: f.includeAll,
    p_funding: f.funding,
    p_status: f.status,
    p_slugs: slugs,
    p_limit: PAGE_SIZE,
    p_offset: (Math.max(page, 1) - 1) * PAGE_SIZE,
    p_sort: f.sort || null,
  });
  if (error) throw error;
  const j = data as SearchJson;
  return { total: j.total, openToAll: j.open_to_all, deadlineMin: j.deadline_min, deadlineMax: j.deadline_max, rows: j.rows.map(toRow) };
}

export async function fetchFacets(): Promise<Facets> {
  const { data, error } = await db.rpc("scholarship_facets");
  if (error) throw error;
  return data as Facets;
}

export async function reportOutdated(scholarshipId: string, message: string) {
  const { error } = await db.from("reports").insert({ scholarship_id: scholarshipId, message });
  if (error) throw error;
}

export async function suggestSource(link: string, note: string) {
  const { error } = await db.from("suggestions").insert({ url: link, note: note || null });
  if (error) throw error;
}
