import { db } from "../lib/api";
import { slugify } from "../lib/slug";
import type { Pending } from "./types";

export type Res = { error: { message: string } | null };
export const firstError = (rs: Res[]) => rs.find((r) => r.error)?.error?.message ?? null;
export const proposalName = (p: Pending) => (p.payload.kind === "new_scholarship" ? p.payload.name : p.scholarships?.name) ?? "Unknown scholarship";

/** Publishes a new scholarship and adds its page to the crawler's sources. Returns an error message or null. */
async function applyNew(p: Pending): Promise<string | null> {
  const pl = p.payload;
  if (!pl.name || !pl.apply_url || !pl.levels?.length) return "missing a name, link or level";
  const base = slugify(pl.name);
  let created: { id: string } | null = null;
  for (let n = 1; n <= 5 && !created; n++) {
    const { data, error } = await db
      .from("scholarships")
      .insert({
        slug: n === 1 ? base : `${base}-${n}`, name: pl.name, provider: pl.provider ?? "Not stated", host_country: pl.host_country ?? "Not stated",
        levels: pl.levels, fields: pl.fields?.length ? pl.fields : ["All"], funding: pl.funding ?? "partial", description: pl.description ?? "",
        apply_url: pl.apply_url, published: true,
      })
      .select("id")
      .single();
    if (error && error.code !== "23505") return error.message;
    if (!error) created = data;
  }
  if (!created) return "could not find a free slug";
  const src = await db.from("sources").upsert({ url: pl.apply_url, label: pl.name, country: pl.host_country ?? null }, { onConflict: "url" }).select("id").single();
  if (src.error) return src.error.message;
  return firstError([
    await db.from("scholarships").update({ source_id: src.data.id }).eq("id", created.id),
    await db.from("pending_changes").update({ status: "approved", reviewed_at: new Date().toISOString() }).eq("id", p.id),
  ]);
}

/** Writes a confirmed cycle and/or majors, marks the scholarship verified. Returns an error message or null. */
async function applyCycle(p: Pending): Promise<string | null> {
  const pl = p.payload;
  const now = new Date().toISOString();
  const work: PromiseLike<Res>[] = [];
  if (pl.deadline && pl.intake_year) {
    work.push(
      db.from("cycles").upsert(
        {
          scholarship_id: p.scholarship_id,
          intake_year: pl.intake_year,
          deadline: pl.deadline,
          ...(pl.opens_on ? { opens_on: pl.opens_on } : {}),
          basis: "confirmed",
          evidence: pl.edited_fields?.includes("deadline") ? "Set by an admin after checking the official page" : (pl.evidence_quotes?.deadline ?? null),
        },
        { onConflict: "scholarship_id,intake_year" },
      ),
    );
  }
  work.push(db.from("scholarships").update({ last_verified_at: now, ...(pl.majors?.length ? { majors: pl.majors } : {}) }).eq("id", p.scholarship_id));
  work.push(db.from("pending_changes").update({ status: "approved", reviewed_at: now }).eq("id", p.id));
  return firstError(await Promise.all(work));
}

export const applyOne = (p: Pending) => (p.payload.kind === "new_scholarship" ? applyNew(p) : applyCycle(p));
