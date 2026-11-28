import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Admin } from "./admin/Admin";
import { Compare } from "./components/Compare";
import { DateCells } from "./components/DateCells";
import { FilterRail } from "./components/FilterRail";
import { Pager } from "./components/Pager";
import { ResultsTable } from "./components/ResultsTable";
import { SuggestForm } from "./components/SuggestForm";
import { ThemeToggle } from "./components/ThemeToggle";
import { isMonthOnly } from "./lib/dates";
import { PAGE_SIZE, fetchFacets, searchScholarships } from "./lib/api";
import { MAX_COMPARE } from "./components/ResultsTable";
import { EMPTY, fieldSummary, fromParams, isFiltered, toParams, type Filters, type View } from "./lib/filters";
import { useSaved } from "./lib/saved";
import type { Facets, Row, SearchResult } from "./types";

const initial = fromParams(new URLSearchParams(window.location.search));

const isAdminRoute = () => window.location.hash.startsWith("#/admin") || new URLSearchParams(window.location.search).has("admin");

export default function App() {
  return isAdminRoute() ? <Admin /> : <Catalogue />;
}

/** The value, but only after it has stopped changing for `ms`. Keeps typing from hitting the server on every key. */
function useDebounced<T>(value: T, ms: number): T {
  const [out, setOut] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setOut(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return out;
}

/** How a running-head date should look: it takes the look of the row it came from, when that row is on this page. */
function dateLook(rows: Row[], iso: string) {
  const row = rows.find((r) => r.st.cycle?.deadline === iso);
  return row ? { estimated: row.st.estimated, monthOnly: isMonthOnly(row.st, row.s.dateNote) } : {};
}

function Catalogue() {
  const [facets, setFacets] = useState<Facets | null>(null);
  const [result, setResult] = useState<SearchResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<Filters>(initial.filters);
  const [view, setView] = useState<View>(initial.view);
  const [compare, setCompare] = useState<string[]>(initial.compare);
  const [page, setPage] = useState(initial.page);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [compareResult, setCompareResult] = useState<SearchResult | null>(null);
  const { saved, toggle: toggleSaved } = useSaved();
  const headRef = useRef<HTMLDivElement>(null);
  const latest = useRef(0);

  const query = useDebounced(filters, 250);
  const savedKey = saved.join(",");
  const showCompare = view === "compare" && compare.length >= 2;

  const changeFilters = (f: Filters) => {
    setFilters(f);
    setPage(1);
    setExpanded(null);
  };
  const changeView = (v: View) => {
    setView(v);
    setPage(1);
    setExpanded(null);
  };

  useEffect(() => {
    fetchFacets().then(setFacets, (e: Error) => setError(e.message));
  }, []);

  // The address bar always describes what is on screen, so a copied link reproduces it.
  useEffect(() => {
    const qs = toParams({ filters, view, compare, page }).toString();
    window.history.replaceState(null, "", qs ? `?${qs}` : window.location.pathname);
  }, [filters, view, compare, page]);

  // One page of results. Out-of-date responses are ignored.
  const load = useCallback(() => {
    if (showCompare) return;
    const id = ++latest.current;
    const slugs = view === "saved" ? savedKey.split(",").filter(Boolean) : null;
    if (slugs && slugs.length === 0) {
      setResult({ total: 0, openToAll: 0, deadlineMin: null, deadlineMax: null, rows: [] });
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    searchScholarships(query, page, slugs).then(
      (r) => {
        if (id !== latest.current) return;
        // A link to a page that no longer exists lands on the last one.
        if (r.rows.length === 0 && r.total > 0 && page > 1) return setPage(Math.ceil(r.total / PAGE_SIZE));
        setResult(r);
        setLoading(false);
      },
      (e: Error) => {
        if (id !== latest.current) return;
        setError(e.message);
        setLoading(false);
      },
    );
  }, [query, page, view, savedKey, showCompare]);
  useEffect(load, [load]);

  // The scholarships being compared, in the order they were picked.
  const compareKey = compare.join(",");
  useEffect(() => {
    if (!showCompare) return;
    searchScholarships(EMPTY, 1, compareKey.split(",")).then(setCompareResult, (e: Error) => setError(e.message));
  }, [showCompare, compareKey]);
  const compareRows = useMemo(
    () => compare.map((slug) => compareResult?.rows.find((r) => r.s.slug === slug)).filter((r) => !!r),
    [compare, compareResult],
  );

  const goToPage = (p: number) => {
    setPage(p);
    setExpanded(null);
    headRef.current?.scrollIntoView({ block: "start" });
  };
  const toggleCompare = (slug: string) =>
    setCompare((c) => (c.includes(slug) ? c.filter((x) => x !== slug) : c.length < MAX_COMPARE ? [...c, slug] : c));

  const summary = result ? fieldSummary(filters.fields, result.total, result.openToAll) : null;

  return (
    <>
      <header className="top">
        <h1>ScholarScout</h1>
        <input
          className="search"
          type="search"
          value={filters.q}
          onChange={(e) => changeFilters({ ...filters, q: e.target.value })}
          placeholder="Search scholarships"
          aria-label="Search scholarships"
        />
        <ThemeToggle />
      </header>

      <div className="layout">
        {facets && <FilterRail facets={facets} filters={filters} onChange={changeFilters} />}
        <main>
          {error ? (
            <div className="state" role="alert">
              <p>Could not load scholarships: {error}</p>
              <button className="btn" onClick={load}>
                Try again
              </button>
            </div>
          ) : showCompare ? (
            compareResult ? (
              <Compare rows={compareRows} onRemove={toggleCompare} onBack={() => changeView("all")} />
            ) : (
              <p className="note" aria-busy="true">Loading the comparison…</p>
            )
          ) : !result ? (
            <div className="state" aria-busy="true" aria-live="polite">
              <p className="sr">Loading scholarships</p>
              {Array.from({ length: 8 }, (_, i) => (
                <div key={i} className="skeleton" />
              ))}
            </div>
          ) : (
            <>
              <nav className="views" aria-label="View">
                <button aria-current={view === "all" ? "page" : undefined} onClick={() => changeView("all")}>
                  All scholarships
                </button>
                <button aria-current={view === "saved" ? "page" : undefined} onClick={() => changeView("saved")}>
                  Saved ({saved.length})
                </button>
                {compare.length >= 2 && (
                  <button className="btn primary" onClick={() => setView("compare")}>
                    Compare {compare.length}
                  </button>
                )}
              </nav>
              <div className="running" aria-live="polite" ref={headRef}>
                <span>
                  <strong>{result.total}</strong> {result.total === 1 ? "scholarship" : "scholarships"}
                  {summary && <span className="sum"> · {summary}</span>}
                </span>
                {result.deadlineMin && result.deadlineMax && (
                  <span className="span">
                    Deadlines in these results: <DateCells iso={result.deadlineMin} {...dateLook(result.rows, result.deadlineMin)} />
                    {result.deadlineMin !== result.deadlineMax && (
                      <>
                        <span className="to">to</span>
                        <DateCells iso={result.deadlineMax} {...dateLook(result.rows, result.deadlineMax)} />
                      </>
                    )}
                  </span>
                )}
              </div>
              <div className="tools">
                <label className="field sortby">
                  <span className="lbl">Sort by</span>
                  <select value={filters.sort} onChange={(e) => changeFilters({ ...filters, sort: e.target.value as Filters["sort"] })}>
                    <option value="">Deadline, soonest first</option>
                    <option value="verified">Recently checked</option>
                    <option value="name">Name, A to Z</option>
                  </select>
                </label>
                <details className="key">
                  <summary>How to read the dates</summary>
                  <p>
                    <span className="date"><span aria-hidden="true"><i>1</i><i>2</i></span></span> Solid boxes: the official page states this day.{" "}
                    <span className="date est"><span aria-hidden="true"><i>1</i><i>2</i></span></span> Dashed boxes: an estimate projected from last year's cycle.{" "}
                    <span className="date"><span aria-hidden="true"><i className="blank">–</i><i className="blank">–</i></span></span> Empty day boxes: the page gives only the month.
                  </p>
                </details>
              </div>
              {compare.length >= MAX_COMPARE && <p className="note">You have picked {MAX_COMPARE} to compare, the most the table fits. Untick one to pick another.</p>}
              {result.rows.length === 0 ? (
                <div className="state">
                  <p>{view === "saved" && saved.length === 0 ? "Nothing saved yet. Use the bookmark on a row to build a shortlist." : "No scholarships match these filters."}</p>
                  {isFiltered(filters) && (
                    <button className="btn" onClick={() => changeFilters(EMPTY)}>
                      Clear all filters
                    </button>
                  )}
                </div>
              ) : (
                <div className={loading ? "results-wrap is-loading" : "results-wrap"} aria-busy={loading}>
                  <ResultsTable rows={result.rows} saved={saved} compare={compare} expanded={expanded} onExpand={setExpanded} onSave={toggleSaved} onCompare={toggleCompare} />
                </div>
              )}
              <Pager page={page} pageSize={PAGE_SIZE} total={result.total} onPage={goToPage} />
            </>
          )}
        </main>
      </div>
      <footer>
        <p>Estimated dates are projected from each programme's previous cycle. Confirm every detail on the official page before you apply.</p>
        <SuggestForm />
      </footer>
    </>
  );
}
