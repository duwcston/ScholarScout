import { useState } from "react";
import { EMPTY, activeFilterCount, isFiltered, type Filters } from "../lib/filters";
import type { Facets, Level, StatusKind } from "../types";
import { ChevronIcon } from "./icons";

interface Props {
  facets: Facets;
  filters: Filters;
  onChange: (f: Filters) => void;
}

export function FilterRail({ facets, filters, onChange }: Props) {
  const [open, setOpen] = useState(() => window.matchMedia("(min-width: 1440px)").matches);
  const set = <K extends keyof Filters>(k: K, v: Filters[K]) => onChange({ ...filters, [k]: v });
  const toggleField = (f: string) =>
    set("fields", filters.fields.includes(f) ? filters.fields.filter((x) => x !== f) : [...filters.fields, f]);

  return (
    <details className="rail" open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>
        <span>
          Filters{activeFilterCount(filters) > 0 && ` (${activeFilterCount(filters)} set)`}
        </span>
        <ChevronIcon />
      </summary>
      <div className="rail-body">
        <label className="field">
          <span className="lbl">Host country</span>
          <select value={filters.country} onChange={(e) => set("country", e.target.value)}>
            <option value="">Any country</option>
            {facets.countries.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span className="lbl">Degree</span>
          <select value={filters.degree} onChange={(e) => set("degree", e.target.value as Level | "")}>
            <option value="">Master or PhD</option>
            <option value="Master">Master</option>
            <option value="PhD">PhD</option>
          </select>
        </label>
        <fieldset className="field">
          <legend className="lbl">Field of study</legend>
          <div className="checks">
            {facets.fields.map(({ field: f, count: n }) => (
              <label key={f} className="check">
                <input type="checkbox" checked={filters.fields.includes(f)} onChange={() => toggleField(f)} />
                <span>{f}</span>
                <span className="count">{n}</span>
              </label>
            ))}
          </div>
          <p className="hint">Counts show programmes that name the field. Programmes open to all fields are listed after them unless you switch them off below.</p>
        </fieldset>
        <label className="field">
          <span className="lbl">Major keyword</span>
          <input type="search" value={filters.major} onChange={(e) => set("major", e.target.value)} placeholder="e.g. civil, economics" />
        </label>
        <label className="field switch">
          <span className="lbl">Open to all fields</span>
          <span className="check">
            <input type="checkbox" checked={filters.includeAll} onChange={(e) => set("includeAll", e.target.checked)} />
            <span>Include these programmes</span>
            <span />
          </span>
        </label>
        <label className="field">
          <span className="lbl">Funding</span>
          <select value={filters.funding} onChange={(e) => set("funding", e.target.value as Filters["funding"])}>
            <option value="">Any funding</option>
            <option value="full">Fully funded</option>
            <option value="partial">Partial funding</option>
          </select>
        </label>
        <label className="field">
          <span className="lbl">Status</span>
          <select value={filters.status} onChange={(e) => set("status", e.target.value as StatusKind | "")}>
            <option value="">Any status</option>
            <option value="open">Open now</option>
            <option value="upcoming">Opening soon</option>
            <option value="expected">Expected next cycle</option>
          </select>
        </label>
        <button className="textbtn" disabled={!isFiltered(filters)} onClick={() => onChange(EMPTY)}>
          Clear all filters
        </button>
        <p className="hint">Dates read DD/MM/YYYY. An estimate is projected from last year's cycle and is not yet on the official page.</p>
      </div>
    </details>
  );
}
