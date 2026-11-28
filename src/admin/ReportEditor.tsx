import { useEffect, useState } from "react";
import { db } from "../lib/api";
import type { Level } from "../types";
import { AreaField, ScholarshipFields, SelectField, TextField } from "./controls";
import type { Report } from "./types";
import { splitLines, splitList, validateCycle, validateScholarship, type CycleDraft, type ScholarshipDraft } from "./validate";

interface CycleRow extends CycleDraft {
  /** The saved row this came from, or null for a cycle the admin added. */
  id: string | null;
  remove: boolean;
  /** The values as loaded, to write only the rows that changed. */
  loaded: CycleDraft | null;
}

interface Loaded {
  sch: ScholarshipDraft;
  majors: string;
  nationalities: string;
  duration: string;
  coverage: string;
  eligibility: string;
  dateNote: string;
  published: boolean;
  cycles: CycleRow[];
}

type Row = Record<string, any>;

function fromRow(s: Row): Loaded {
  const cycles = ((s.cycles ?? []) as Row[])
    .map((c): CycleRow => {
      const d: CycleDraft = { intake_year: String(c.intake_year), opens_on: c.opens_on ?? "", deadline: c.deadline ?? "", basis: c.basis };
      return { ...d, id: c.id, remove: false, loaded: d };
    })
    .sort((a, b) => Number(b.intake_year) - Number(a.intake_year));
  return {
    sch: {
      name: s.name, provider: s.provider, host_country: s.host_country, levels: s.levels as Level[],
      fields: (s.fields as string[]).filter((f) => f !== "All"), funding: s.funding, description: s.description, apply_url: s.apply_url,
    },
    majors: (s.majors as string[]).join(", "),
    nationalities: s.nationalities, duration: s.duration,
    coverage: (s.coverage as string[]).join("\n"), eligibility: (s.eligibility as string[]).join("\n"),
    dateNote: s.date_note ?? "", published: s.published, cycles,
  };
}

const same = (a: CycleDraft, b: CycleDraft) => a.intake_year === b.intake_year && a.opens_on === b.opens_on && a.deadline === b.deadline && a.basis === b.basis;

interface Props {
  report: Report;
  /** Other open reports about the same scholarship. */
  others: Report[];
  onDone: () => void;
  onCancel: () => void;
}

/** Edits the live scholarship from a report, republishes it, and resolves the report. */
export function ReportEditor({ report, others, onDone, onCancel }: Props) {
  const [data, setData] = useState<Loaded | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [problems, setProblems] = useState<string[]>([]);
  const [verified, setVerified] = useState(true);
  const [resolveOthers, setResolveOthers] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    db.from("scholarships").select("*, cycles(*)").eq("id", report.scholarship_id).single().then(({ data: row, error }) => {
      if (error) setLoadError(error.message);
      else setData(fromRow(row as Row));
    });
  }, [report.scholarship_id]);

  if (loadError) return <p role="alert" className="note unverified">Could not load the scholarship: {loadError}</p>;
  if (!data) return <p className="note" aria-busy="true">Loading the scholarship…</p>;

  const patch = (p: Partial<Loaded>) => setData((d) => (d ? { ...d, ...p } : d));
  const setCycle = (i: number, p: Partial<CycleRow>) => patch({ cycles: data.cycles.map((c, j) => (j === i ? { ...c, ...p } : c)) });

  const save = async () => {
    const live = data.cycles.filter((c) => !c.remove);
    const found = validateScholarship(data.sch);
    live.forEach((c) => validateCycle(c).forEach((m) => found.push(`Intake ${c.intake_year || "?"}: ${m}`)));
    const years = live.map((c) => c.intake_year);
    if (new Set(years).size !== years.length) found.push("Two cycles have the same intake year.");
    setProblems(found);
    if (found.length) return;

    setBusy(true);
    const now = new Date().toISOString();
    const noteChanged = data.dateNote.trim() !== "";
    const step = async (what: string, work: PromiseLike<{ error: { message: string } | null }>) => {
      const { error } = await work;
      if (error) throw new Error(`${what}: ${error.message}`);
    };
    try {
      await step("Saving the scholarship", db.from("scholarships").update({
        name: data.sch.name.trim(), provider: data.sch.provider.trim(), host_country: data.sch.host_country.trim(), levels: data.sch.levels,
        fields: data.sch.fields.length ? data.sch.fields : ["All"], funding: data.sch.funding, description: data.sch.description.trim(), apply_url: data.sch.apply_url.trim(),
        majors: splitList(data.majors), nationalities: data.nationalities.trim(), duration: data.duration.trim(),
        coverage: splitLines(data.coverage), eligibility: splitLines(data.eligibility),
        date_note: noteChanged ? data.dateNote.trim() : null, date_note_at: noteChanged ? now : null,
        published: data.published, ...(verified ? { last_verified_at: now } : {}),
      }).eq("id", report.scholarship_id));

      for (const c of data.cycles) {
        if (c.remove && c.id) await step(`Removing the ${c.intake_year} cycle`, db.from("cycles").delete().eq("id", c.id));
        else if (c.remove) continue;
        else if (c.id && c.loaded && same(c, c.loaded)) continue;
        else {
          const row = {
            intake_year: Number(c.intake_year), opens_on: c.opens_on || null, deadline: c.deadline || null, basis: c.basis,
            evidence: "Set by an admin after a report",
          };
          await step(`Saving the ${c.intake_year} cycle`, c.id ? db.from("cycles").update(row).eq("id", c.id) : db.from("cycles").insert({ ...row, scholarship_id: report.scholarship_id }));
        }
      }

      const ids = [report.id, ...(resolveOthers ? others.map((o) => o.id) : [])];
      await step("Resolving the report", db.from("reports").update({ resolved: true }).in("id", ids));
      onDone();
    } catch (e) {
      setProblems([`${(e as Error).message}. Anything saved before this stays saved, and the report stays open.`]);
      setBusy(false);
    }
  };

  return (
    <form className="editor" onSubmit={(e) => e.preventDefault()} aria-label={`Edit ${data.sch.name}`}>
      {others.length > 0 && (
        <div className="note">
          <strong>Other open reports about this scholarship</strong>
          <ul>
            {others.map((o) => (
              <li key={o.id}>{o.message}</li>
            ))}
          </ul>
        </div>
      )}
      <ScholarshipFields draft={data.sch} set={(k, v) => patch({ sch: { ...data.sch, [k]: v } })} />
      <TextField label="Named majors" value={data.majors} onChange={(v) => patch({ majors: v })} hint="Separate with commas." />
      <TextField label="Open to applicants from" value={data.nationalities} onChange={(v) => patch({ nationalities: v })} />
      <TextField label="Duration" value={data.duration} onChange={(v) => patch({ duration: v })} />
      <AreaField label="What it covers" rows={4} value={data.coverage} onChange={(v) => patch({ coverage: v })} hint="One item per line." />
      <AreaField label="Eligibility" rows={4} value={data.eligibility} onChange={(v) => patch({ eligibility: v })} hint="One item per line." />
      <AreaField label="Note on the date" rows={2} value={data.dateNote} onChange={(v) => patch({ dateNote: v })} hint="Shown with the deadline. Use it when the official page gives only a month. Clear it once the day is known." />

      <h4 className="lbl">Yearly cycles</h4>
      {data.cycles.length === 0 && <p className="note">No cycles yet.</p>}
      {data.cycles.map((c, i) => (
        <fieldset key={c.id ?? `new-${i}`} className="edit-cycle" disabled={c.remove}>
          <legend className="lbl">{c.intake_year ? `${c.intake_year} intake` : "New cycle"}</legend>
          <TextField label="Intake year" type="number" value={c.intake_year} onChange={(v) => setCycle(i, { intake_year: v })} />
          <TextField label="Opens on" type="date" value={c.opens_on} onChange={(v) => setCycle(i, { opens_on: v })} />
          <TextField label="Deadline" type="date" value={c.deadline} onChange={(v) => setCycle(i, { deadline: v })} />
          <SelectField
            label="How sure are we"
            value={c.basis}
            options={[{ value: "confirmed", text: "Confirmed on the official page" }, { value: "estimated", text: "Estimate" }]}
            onChange={(v) => setCycle(i, { basis: v })}
          />
        </fieldset>
      ))}
      {data.cycles.map((c, i) =>
        c.id ? (
          <label key={`rm-${c.id}`} className="check">
            <input type="checkbox" checked={c.remove} onChange={(e) => setCycle(i, { remove: e.target.checked })} />
            <span>Remove the {c.intake_year} cycle when I save</span>
          </label>
        ) : null,
      )}
      <button type="button" className="textbtn" onClick={() => patch({ cycles: [{ intake_year: String(new Date().getUTCFullYear() + 1), opens_on: "", deadline: "", basis: "confirmed", id: null, remove: false, loaded: null }, ...data.cycles] })}>
        Add a cycle
      </button>

      <label className="check">
        <input type="checkbox" checked={data.published} onChange={(e) => patch({ published: e.target.checked })} />
        <span>Published (untick to take it off the site while you check)</span>
      </label>
      <label className="check">
        <input type="checkbox" checked={verified} onChange={(e) => setVerified(e.target.checked)} />
        <span>I checked this against the official page, so mark it verified today</span>
      </label>
      {others.length > 0 && (
        <label className="check">
          <input type="checkbox" checked={resolveOthers} onChange={(e) => setResolveOthers(e.target.checked)} />
          <span>Also resolve the other {others.length} open {others.length === 1 ? "report" : "reports"} about it</span>
        </label>
      )}

      {problems.length > 0 && (
        <ul role="alert" className="note unverified problems">
          {problems.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
      )}
      <div className="actions-row">
        <button type="button" className="btn primary" disabled={busy} onClick={save}>{busy ? "Saving…" : "Save, republish and resolve the report"}</button>
        <button type="button" className="btn" disabled={busy} onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}
