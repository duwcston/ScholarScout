import type { ReactNode } from "react";
import { FIELD_CATEGORIES, LEVELS, type ScholarshipDraft } from "./validate";

interface BoxProps {
  label: string;
  value: string;
  onChange: (v: string) => void;
  hint?: ReactNode;
}

export function TextField({ label, value, onChange, hint, type = "text" }: BoxProps & { type?: "text" | "url" | "date" | "number" }) {
  return (
    <label className="edit-field">
      <span className="lbl">{label}</span>
      <input type={type} value={value} onChange={(e) => onChange(e.target.value)} />
      {hint && <span className="note">{hint}</span>}
    </label>
  );
}

export function AreaField({ label, value, onChange, hint, rows = 3 }: BoxProps & { rows?: number }) {
  return (
    <label className="edit-field">
      <span className="lbl">{label}</span>
      <textarea rows={rows} value={value} onChange={(e) => onChange(e.target.value)} />
      {hint && <span className="note">{hint}</span>}
    </label>
  );
}

export function SelectField<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; text: string }[]; onChange: (v: T) => void }) {
  return (
    <label className="edit-field">
      <span className="lbl">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value as T)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.text}</option>
        ))}
      </select>
    </label>
  );
}

export function CheckGroup<T extends string>({ legend, options, value, onChange, hint }: { legend: string; options: T[]; value: T[]; onChange: (v: T[]) => void; hint?: ReactNode }) {
  const toggle = (o: T) => onChange(value.includes(o) ? value.filter((x) => x !== o) : [...value, o]);
  return (
    <fieldset className="edit-field edit-checks">
      <legend className="lbl">{legend}</legend>
      {options.map((o) => (
        <label key={o} className="check">
          <input type="checkbox" checked={value.includes(o)} onChange={() => toggle(o)} />
          <span>{o}</span>
        </label>
      ))}
      {hint && <span className="note">{hint}</span>}
    </fieldset>
  );
}

/** The shared fields of a scholarship, used by both editors. */
export function ScholarshipFields({ draft, set }: { draft: ScholarshipDraft; set: <K extends keyof ScholarshipDraft>(k: K, v: ScholarshipDraft[K]) => void }) {
  return (
    <>
      <TextField label="Name" value={draft.name} onChange={(v) => set("name", v)} />
      <TextField label="Provider" value={draft.provider} onChange={(v) => set("provider", v)} />
      <TextField label="Host country" value={draft.host_country} onChange={(v) => set("host_country", v)} />
      <CheckGroup legend="Degree" options={LEVELS} value={draft.levels} onChange={(v) => set("levels", v)} />
      <CheckGroup legend="Fields of study" options={FIELD_CATEGORIES} value={draft.fields} onChange={(v) => set("fields", v)} hint="Leave all unticked when it is open to every field." />
      <SelectField
        label="Funding"
        value={draft.funding}
        options={[{ value: "full", text: "Fully funded" }, { value: "partial", text: "Partial funding" }]}
        onChange={(v) => set("funding", v)}
      />
      <AreaField label="Description" value={draft.description} onChange={(v) => set("description", v)} hint="One or two plain sentences, in your own words." />
      <TextField label="Official page link" type="url" value={draft.apply_url} onChange={(v) => set("apply_url", v)} hint="Must start with https:// and be the official page." />
    </>
  );
}
