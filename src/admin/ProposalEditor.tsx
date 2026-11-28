import { useState } from "react";
import { ScholarshipFields, TextField } from "./controls";
import type { Pending } from "./types";
import { changedKeys, splitList, validateCycle, validateScholarship, type CycleDraft, type ScholarshipDraft } from "./validate";
import type { Level } from "../types";

type Payload = Pending["payload"];

/** Keys that describe the edit itself, not the proposal. They never count as a change. */
const META = ["crawler_original", "edited_fields"] as const;
const bare = (pl: Payload): Record<string, unknown> => Object.fromEntries(Object.entries(pl).filter(([k]) => !(META as readonly string[]).includes(k)));

/** The payload an admin's draft produces, with the crawler's original and the changed fields recorded for audit. */
export function editedPayload(p: Payload, patch: Record<string, unknown>): Payload {
  const original = p.crawler_original ?? bare(p);
  const next: Record<string, unknown> = { ...bare(p), ...patch };
  for (const k of Object.keys(next)) if (next[k] === undefined || next[k] === "") delete next[k];
  return { ...(next as Payload), crawler_original: original, edited_fields: changedKeys(original, next) };
}

interface Props {
  p: Pending;
  /** Saves the edited payload. With publish, also applies it. Returns an error message or null. */
  onSave: (payload: Payload, publish: boolean) => Promise<string | null>;
  onCancel: () => void;
}

/** Lets an admin correct a crawler proposal before it is saved or published. */
export function ProposalEditor({ p, onSave, onCancel }: Props) {
  const isNew = p.payload.kind === "new_scholarship";
  const pl = p.payload;
  const [sch, setSch] = useState<ScholarshipDraft>({
    name: pl.name ?? "", provider: pl.provider ?? "", host_country: pl.host_country ?? "", levels: (pl.levels ?? []) as Level[],
    fields: (pl.fields ?? []).filter((f) => f !== "All"), funding: pl.funding ?? "partial", description: pl.description ?? "", apply_url: pl.apply_url ?? "",
  });
  const [cycle, setCycle] = useState<CycleDraft>({ intake_year: String(pl.intake_year ?? ""), opens_on: pl.opens_on ?? "", deadline: pl.deadline ?? "", basis: "confirmed" });
  const [majors, setMajors] = useState((pl.majors ?? []).join(", "));
  const [problems, setProblems] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const setField = <K extends keyof ScholarshipDraft>(k: K, v: ScholarshipDraft[K]) => setSch((d) => ({ ...d, [k]: v }));
  const setCyc = (k: keyof CycleDraft, v: string) => setCycle((c) => ({ ...c, [k]: v }));

  const save = async (publish: boolean) => {
    const found = isNew ? validateScholarship(sch) : [...(cycle.deadline || cycle.opens_on ? validateCycle(cycle) : [])];
    if (!isNew && !cycle.deadline && !cycle.opens_on && splitList(majors).length === 0) found.push("Give a deadline, an open date or at least one major.");
    setProblems(found);
    if (found.length) return;
    const patch: Record<string, unknown> = isNew
      ? { name: sch.name.trim(), provider: sch.provider.trim(), host_country: sch.host_country.trim(), levels: sch.levels, fields: sch.fields.length ? sch.fields : ["All"], funding: sch.funding, description: sch.description.trim(), apply_url: sch.apply_url.trim() }
      : { intake_year: cycle.intake_year ? Number(cycle.intake_year) : undefined, opens_on: cycle.opens_on, deadline: cycle.deadline, majors: splitList(majors).length ? splitList(majors) : undefined };
    setBusy(true);
    const err = await onSave(editedPayload(p.payload, patch), publish);
    setBusy(false);
    if (err) setProblems([err]);
  };

  return (
    <form className="editor" onSubmit={(e) => e.preventDefault()} aria-label="Edit this proposal">
      {isNew ? (
        <ScholarshipFields draft={sch} set={setField} />
      ) : (
        <>
          <TextField label="Intake year" type="number" value={cycle.intake_year} onChange={(v) => setCyc("intake_year", v)} />
          <TextField label="Opens on" type="date" value={cycle.opens_on} onChange={(v) => setCyc("opens_on", v)} />
          <TextField label="Deadline" type="date" value={cycle.deadline} onChange={(v) => setCyc("deadline", v)} hint="Publishing marks this date as confirmed, so check it against the official page." />
          <TextField label="Majors" value={majors} onChange={setMajors} hint="Separate with commas. Leave empty to change no majors." />
        </>
      )}
      {problems.length > 0 && (
        <ul role="alert" className="note unverified problems">
          {problems.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
      )}
      <div className="actions-row">
        <button type="button" className="btn primary" disabled={busy} onClick={() => save(true)}>{busy ? "Saving…" : "Save and publish"}</button>
        <button type="button" className="btn" disabled={busy} onClick={() => save(false)}>Save changes, review later</button>
        <button type="button" className="btn" disabled={busy} onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}
