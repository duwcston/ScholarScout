// End-to-end check of the local database as a visitor, a signed-in non-admin, and an admin.
// Creates and removes its own test data. Exits non-zero when any check fails.
//   node --env-file=.env.crawler --env-file=.env.development scripts/e2e.mjs
import { createClient } from "@supabase/supabase-js";

const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, VITE_SUPABASE_ANON_KEY } = process.env;
if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !VITE_SUPABASE_ANON_KEY) throw new Error("Needs SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and VITE_SUPABASE_ANON_KEY");
if (!/127\.0\.0\.1|localhost/.test(SUPABASE_URL)) throw new Error("Refusing to run against a non-local database");

const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const service = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, opts);
const visitor = createClient(SUPABASE_URL, VITE_SUPABASE_ANON_KEY, opts);

let failed = 0;
const check = (name, ok, detail = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok || !detail ? "" : `  (${detail})`}`);
};
const blocked = (r) => !!r.error || (Array.isArray(r.data) && r.data.length === 0);

const stamp = Date.now();
const created = { users: [], scholarships: [], reports: [], suggestions: [], pending: [], sources: [] };

async function signedIn(email) {
  const made = await service.auth.admin.createUser({ email, email_confirm: true });
  if (made.error) throw made.error;
  created.users.push(made.data.user.id);
  const link = await service.auth.admin.generateLink({ type: "magiclink", email });
  const client = createClient(SUPABASE_URL, VITE_SUPABASE_ANON_KEY, opts);
  const session = await client.auth.verifyOtp({ token_hash: link.data.properties.hashed_token, type: "magiclink" });
  if (session.error) throw session.error;
  return { client, id: made.data.user.id };
}

try {
  console.log("-- Visitor (public key, no sign-in)");
  const list = await visitor.from("scholarships").select("id, name, cycles(deadline, basis)");
  check("reads published scholarships with their cycles", !list.error && list.data.length >= 22 && list.data.every((s) => Array.isArray(s.cycles)), list.error?.message);
  const target = list.data.find((s) => /Chevening/.test(s.name));

  for (const table of ["sources", "pending_changes", "reports", "suggestions", "admins"]) {
    const r = await visitor.from(table).select("*");
    check(`cannot read ${table}`, blocked(r));
  }
  check("cannot insert a scholarship", !!(await visitor.from("scholarships").insert({ slug: `x-${stamp}`, name: "x", provider: "x", host_country: "x", levels: ["Master"], funding: "full", apply_url: "https://x.test" })).error);
  const upd = await visitor.from("scholarships").update({ name: "hacked" }).eq("id", target.id).select();
  check("cannot edit a scholarship", blocked(upd));
  const del = await visitor.from("cycles").delete().eq("scholarship_id", target.id).select();
  check("cannot delete a cycle", blocked(del));

  const rep = await visitor.from("reports").insert({ scholarship_id: target.id, message: `e2e report ${stamp}` });
  check("can file a report", !rep.error, rep.error?.message);
  check("rejects a too-short report", !!(await visitor.from("reports").insert({ scholarship_id: target.id, message: "x" })).error);
  check("rejects a pre-resolved report", !!(await visitor.from("reports").insert({ scholarship_id: target.id, message: `e2e sneaky ${stamp}`, resolved: true })).error);
  const sug = await visitor.from("suggestions").insert({ url: `https://e2e.example/${stamp}`, note: "e2e" });
  check("can suggest a link", !sug.error, sug.error?.message);
  check("rejects a non-http suggestion", !!(await visitor.from("suggestions").insert({ url: "javascript:alert(1)" })).error);
  check("rejects a pre-approved suggestion", !!(await visitor.from("suggestions").insert({ url: `https://e2e.example/pre-${stamp}`, status: "added" })).error);

  console.log("-- Signed-in user who is not an admin");
  const plain = await signedIn(`plain-${stamp}@e2e.test`);
  const ownRow = await plain.client.from("admins").select("user_id");
  check("is not listed as an admin", !ownRow.error && ownRow.data.length === 0);
  for (const table of ["pending_changes", "reports", "suggestions", "sources"]) check(`cannot read ${table}`, blocked(await plain.client.from(table).select("*")));
  check("cannot write cycles", blocked(await plain.client.from("cycles").insert({ scholarship_id: target.id, intake_year: 2099, deadline: "2099-01-01" }).select()));
  check("cannot edit a scholarship", blocked(await plain.client.from("scholarships").update({ name: "defaced" }).eq("id", target.id).select()));
  check("cannot edit a proposal", blocked(await plain.client.from("pending_changes").update({ payload: { kind: "cycle" } }).eq("reason", "e2e").select()));
  check("cannot make themselves an admin", !!(await plain.client.from("admins").insert({ user_id: plain.id })).error);

  console.log("-- Admin");
  const admin = await signedIn(`admin-${stamp}@e2e.test`);
  await service.from("admins").insert({ user_id: admin.id });
  const me = await admin.client.from("admins").select("user_id").eq("user_id", admin.id);
  check("can see their own admin row", !me.error && me.data.length === 1, me.error?.message);

  const reports = await admin.client.from("reports").select("id, message, scholarships(name)").like("message", `e2e report ${stamp}%`);
  check("sees the visitor's report", !reports.error && reports.data.length === 1);
  created.reports = reports.data?.map((r) => r.id) ?? [];
  const resolve = await admin.client.from("reports").update({ resolved: true }).in("id", created.reports).select();
  check("can resolve a report", !resolve.error && resolve.data.length === 1);

  const sugs = await admin.client.from("suggestions").select("id").eq("url", `https://e2e.example/${stamp}`);
  created.suggestions = sugs.data?.map((s) => s.id) ?? [];
  check("sees the visitor's suggestion", sugs.data?.length === 1);
  check("can mark a suggestion added", !(await admin.client.from("suggestions").update({ status: "added" }).in("id", created.suggestions)).error);

  const cyc = await service.from("pending_changes").insert({ scholarship_id: target.id, payload: { kind: "cycle", intake_year: 2098, deadline: "2098-05-05" }, confidence: { deadline: 0.9 }, reason: "e2e" }).select("id").single();
  const newS = await service.from("pending_changes").insert({ scholarship_id: null, payload: { kind: "new_scholarship", name: `E2E Award ${stamp}`, levels: ["Master"], apply_url: `https://e2e.example/award-${stamp}` }, confidence: {}, reason: "e2e" }).select("id").single();
  created.pending.push(cyc.data.id, newS.data.id);
  const queue = await admin.client.from("pending_changes").select("id, scholarships(name)").eq("status", "pending").in("id", created.pending);
  check("sees pending changes, joined to scholarship names", !queue.error && queue.data.length === 2);

  const up = await admin.client.from("cycles").upsert({ scholarship_id: target.id, intake_year: 2098, deadline: "2098-05-05", basis: "confirmed", evidence: "e2e quote" }, { onConflict: "scholarship_id,intake_year" }).select();
  check("can approve a cycle change (upsert cycle)", !up.error && up.data.length === 1, up.error?.message);
  const ver = await admin.client.from("scholarships").update({ last_verified_at: new Date().toISOString() }).eq("id", target.id).select();
  check("can mark a scholarship verified", !ver.error && ver.data.length === 1);
  const ins = await admin.client.from("scholarships").insert({ slug: `e2e-award-${stamp}`, name: `E2E Award ${stamp}`, provider: "e2e", host_country: "Nowhere", levels: ["Master"], funding: "partial", apply_url: `https://e2e.example/award-${stamp}`, published: true }).select("id").single();
  check("can approve a new scholarship (insert)", !ins.error, ins.error?.message);
  if (ins.data) created.scholarships.push(ins.data.id);
  const src = await admin.client.from("sources").upsert({ url: `https://e2e.example/award-${stamp}`, label: "E2E", country: "Nowhere" }, { onConflict: "url" }).select("id").single();
  check("can add a source for it", !src.error, src.error?.message);
  if (src.data) created.sources.push(src.data.id);

  // Editing before approving, and editing from a report: what the admin editors rely on.
  const edited = { kind: "cycle", intake_year: 2098, deadline: "2098-06-06", crawler_original: { kind: "cycle", intake_year: 2098, deadline: "2098-05-05" }, edited_fields: ["deadline"] };
  const editP = await admin.client.from("pending_changes").update({ payload: edited }).eq("id", cyc.data.id).select("payload").single();
  check("can edit a proposal and keep the crawler's original for audit", !editP.error && editP.data.payload.deadline === "2098-06-06" && editP.data.payload.crawler_original.deadline === "2098-05-05", editP.error?.message);
  const stillPending = await admin.client.from("pending_changes").select("status").eq("id", cyc.data.id).single();
  check("an edited proposal stays pending until approved", stillPending.data?.status === "pending");

  const fixCycle = await admin.client.from("cycles").insert({ scholarship_id: ins.data.id, intake_year: 2097, opens_on: "2097-01-01", deadline: "2097-03-01", basis: "estimated" }).select("id").single();
  check("can add a cycle to a scholarship", !fixCycle.error, fixCycle.error?.message);
  const fixed = await admin.client.from("cycles").update({ deadline: "2097-03-15", basis: "confirmed", evidence: "Set by an admin after a report" }).eq("id", fixCycle.data.id).select();
  check("can correct a cycle by id and confirm it", !fixed.error && fixed.data[0].deadline === "2097-03-15" && fixed.data[0].basis === "confirmed", fixed.error?.message);
  const fixS = await admin.client.from("scholarships").update({ description: "Edited from a report.", majors: ["Law"], coverage: ["Tuition"], date_note: null, published: false }).eq("id", ins.data.id).select();
  check("can edit a scholarship and take it offline", !fixS.error && fixS.data.length === 1, fixS.error?.message);
  const offlineView = await visitor.from("scholarships").select("id").eq("id", ins.data.id);
  check("an offline scholarship disappears for visitors", offlineView.data?.length === 0);
  const back = await admin.client.from("scholarships").update({ published: true, last_verified_at: new Date().toISOString() }).eq("id", ins.data.id).select();
  const seenAgain = await visitor.from("scholarships").select("description").eq("id", ins.data.id);
  check("republishing shows the edit to visitors", !back.error && seenAgain.data?.[0]?.description === "Edited from a report.");
  check("can remove a wrong cycle", (await admin.client.from("cycles").delete().eq("id", fixCycle.data.id).select()).data?.length === 1);
  const done = await admin.client.from("pending_changes").update({ status: "approved", reviewed_at: new Date().toISOString() }).in("id", created.pending).select();
  check("can mark proposals approved", !done.error && done.data.length === 2);

  const pub = await visitor.from("scholarships").select("name").eq("slug", `e2e-award-${stamp}`);
  check("an approved new scholarship is visible to visitors", pub.data?.length === 1);
  const draft = await admin.client.from("scholarships").update({ published: false }).eq("id", ins.data.id).select();
  const hidden = await visitor.from("scholarships").select("name").eq("slug", `e2e-award-${stamp}`);
  check("an unpublished scholarship is hidden from visitors", !draft.error && hidden.data?.length === 0);

  console.log("-- Status, search and pagination (database functions)");
  const day = (n) => {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  };
  const plusYear = (iso) => {
    const d = new Date(iso);
    d.setUTCFullYear(d.getUTCFullYear() + 1);
    return d.toISOString().slice(0, 10);
  };
  const defs = [
    ["closing", {}, [{ intake_year: 2090, opens_on: day(-1), deadline: day(10), basis: "estimated" }]],
    ["nullopen", {}, [{ intake_year: 2090, opens_on: null, deadline: day(30), basis: "confirmed" }]],
    ["nulldeadline", {}, [{ intake_year: 2090, opens_on: day(-7), deadline: null, basis: "confirmed" }]],
    ["upcoming", {}, [{ intake_year: 2091, opens_on: day(20), deadline: day(60), basis: "confirmed" }]],
    ["expired", {}, [{ intake_year: 2085, opens_on: day(-300), deadline: day(-250), basis: "confirmed" }]],
    ["nocycle", {}, []],
    ["pastthenlive", {}, [
      { intake_year: 2080, opens_on: day(-400), deadline: day(-350), basis: "confirmed" },
      { intake_year: 2081, opens_on: day(-2), deadline: day(5), basis: "confirmed" },
    ]],
    ["law", { fields: ["Law"] }, []],
    ["lawengineering", { fields: ["Engineering", "Law"], levels: ["PhD"], funding: "partial" }, []],
  ];
  const fixtureRows = defs.map(([slug, extra]) => ({
    slug: `e2e-${slug}-${stamp}`, name: `E2E ${slug} ${stamp}`, provider: "e2e", host_country: "Fixtureland",
    levels: ["Master"], fields: ["All"], funding: "full", apply_url: `https://e2e.example/${slug}`, published: true, ...extra,
  }));
  const made = await service.from("scholarships").insert(fixtureRows).select("id, slug");
  if (made.error) throw made.error;
  const idOf = Object.fromEntries(made.data.map((r) => [r.slug, r.id]));
  const cycleRows = defs.flatMap(([slug, , cycles]) => cycles.map((c) => ({ scholarship_id: idOf[`e2e-${slug}-${stamp}`], ...c })));
  const cyc2 = await service.from("cycles").insert(cycleRows);
  if (cyc2.error) throw cyc2.error;

  await service.from("scholarships").update({ date_note: "e2e month note", date_note_at: new Date().toISOString() }).eq("id", idOf[`e2e-nocycle-${stamp}`]);
  const search = async (args) => (await visitor.rpc("search_scholarships", { p_country: "Fixtureland", p_limit: 100, ...args })).data;
  const all = await search({});
  const by = (slug) => all.rows.find((r) => r.slug === `e2e-${slug}-${stamp}`);

  const closing = by("closing")?.status;
  check("open cycle closing soon: open, estimated, days left", closing?.kind === "open" && closing.estimated === true && closing.days_left === 11 && closing.deadline === day(10), JSON.stringify(closing));
  const nullOpen = by("nullopen")?.status;
  check("a missing open date does not block an open cycle", nullOpen?.kind === "open" && nullOpen.estimated === false, JSON.stringify(nullOpen));
  const nullDeadline = by("nulldeadline")?.status;
  check("a missing deadline stays open with no days left", nullDeadline?.kind === "open" && nullDeadline.days_left === null && nullDeadline.deadline === null, JSON.stringify(nullDeadline));
  const upcoming = by("upcoming")?.status;
  check("a later cycle makes it upcoming, with its dates", upcoming?.kind === "upcoming" && upcoming.opens_on === day(20) && upcoming.deadline === day(60) && upcoming.estimated === false, JSON.stringify(upcoming));
  const expired = by("expired")?.status;
  check("an ended cycle is expected, projected a year ahead and estimated", expired?.kind === "expected" && expired.deadline === plusYear(day(-250)) && expired.opens_on === plusYear(day(-300)) && expired.estimated === true, JSON.stringify(expired));
  const noCycle = by("nocycle")?.status;
  check("no cycles is expected with no dates", noCycle?.kind === "expected" && noCycle.deadline === null && noCycle.intake_year === null, JSON.stringify(noCycle));
  check("a month note comes back with the row and never changes the status", by("nocycle")?.date_note === "e2e month note" && by("nocycle")?.status.kind === "expected" && by("closing")?.date_note === null);
  const live = by("pastthenlive")?.status;
  check("with a past and a live cycle, the live one wins", live?.kind === "open" && live.intake_year === 2081, JSON.stringify(live));

  // A deadline passing is picked up on the next request, with no crawl. Looked up by slug so the totals below stay as they are.
  const extra = [["stale", [{ intake_year: 2060, opens_on: day(-1000), deadline: day(-900), basis: "estimated" }]], ["justended", [{ intake_year: 2061, opens_on: day(-60), deadline: day(-1), basis: "confirmed" }]]];
  const extraRows = await service.from("scholarships").insert(extra.map(([slug]) => ({ slug: `e2e-${slug}-${stamp}`, name: `E2E ${slug} ${stamp}`, provider: "e2e", host_country: "Staleland", levels: ["Master"], fields: ["All"], funding: "full", apply_url: `https://e2e.example/${slug}`, published: true }))).select("id, slug");
  if (extraRows.error) throw extraRows.error;
  await service.from("cycles").insert(extra.flatMap(([slug, cs]) => cs.map((c) => ({ scholarship_id: extraRows.data.find((r) => r.slug === `e2e-${slug}-${stamp}`).id, ...c }))));
  const gone = (await visitor.rpc("search_scholarships", { p_slugs: extra.map(([slug]) => `e2e-${slug}-${stamp}`), p_limit: 10 })).data.rows;
  const stale = gone.find((r) => r.slug === `e2e-stale-${stamp}`)?.status;
  const justEnded = gone.find((r) => r.slug === `e2e-justended-${stamp}`)?.status;
  check("a cycle that ended long ago is projected forward to a future date, not a past one", stale?.kind === "expected" && stale.deadline >= day(0) && stale.deadline <= day(366) && stale.estimated === true, JSON.stringify(stale));
  check("an expired row says when it closed and whether that date was an estimate", stale?.closed_on === day(-900) && stale?.closed_estimated === true && justEnded?.closed_on === day(-1) && justEnded?.closed_estimated === false, JSON.stringify([stale, justEnded]));
  check("a deadline that passed yesterday is no longer open", justEnded?.kind === "expected" && justEnded.days_left === null, JSON.stringify(justEnded));
  check("rows that are open or upcoming carry no close date", by("closing")?.status.closed_on === null && by("upcoming")?.status.closed_on === null);

  check("totals: nine fixtures, seven open to all fields", all.total === 9 && all.open_to_all === 7, `${all.total}/${all.open_to_all}`);
  const order = all.rows.map((r) => r.status.kind);
  const rank = { open: 0, upcoming: 1, expected: 2 };
  check("rows come open first, then upcoming, then expected", order.every((k, i) => i === 0 || rank[order[i - 1]] <= rank[k]), order.join(","));

  const lawAll = await search({ p_fields: ["Law"] });
  check("a field filter keeps open-to-all programmes by default", lawAll.total === 9, String(lawAll.total));
  check("named programmes come before open-to-all ones", lawAll.rows[0].fields.includes("Law") && lawAll.rows[1].fields.includes("Law") && !lawAll.rows[2].fields.includes("Law"));
  const lawNamed = await search({ p_fields: ["Law"], p_include_all: false });
  check("switching open-to-all off leaves only the two named", lawNamed.total === 2 && lawNamed.open_to_all === 0, String(lawNamed.total));
  const eng = await search({ p_major: "engineering", p_include_all: false });
  check("major keyword matches the field list, case-insensitively", eng.total === 1 && eng.rows[0].slug.includes("lawengineering"), String(eng.total));
  check("degree filter", (await search({ p_degree: "PhD" })).total === 1);
  check("funding filter", (await search({ p_funding: "partial" })).total === 1);
  check("status filter", (await search({ p_status: "upcoming" })).total === 1);
  check("text search is case-insensitive and treats % literally", (await search({ p_q: `E2E UPCOMING ${stamp}` })).total === 1 && (await search({ p_q: "%" })).total === 0);
  check("no match gives an empty page, not an error", (await search({ p_q: "zzzz-no-such-thing" })).rows.length === 0);

  const seen = [];
  const sizes = [];
  for (const offset of [0, 4, 8]) {
    const page = await search({ p_limit: 4, p_offset: offset });
    sizes.push(page.rows.length);
    seen.push(...page.rows.map((r) => r.id));
    if (page.total !== 9) check("total stays the same on every page", false, String(page.total));
  }
  check("pages of 4 give 4, 4 and 1 rows", sizes.join(",") === "4,4,1", sizes.join(","));
  check("pages never overlap and cover every row", new Set(seen).size === 9 && seen.every((id) => all.rows.some((r) => r.id === id)));
  const beyond = await search({ p_limit: 4, p_offset: 100 });
  check("a page past the end is empty but keeps the total", beyond.rows.length === 0 && beyond.total === 9);
  check("a limit of 0 is raised to 1", (await search({ p_limit: 0 })).rows.length === 1);
  const names = (await search({ p_sort: "name" })).rows.map((r) => r.name);
  check("sort by name is A to Z", names.length === 9 && names.every((n, i) => i === 0 || names[i - 1].localeCompare(n, "en", { sensitivity: "base" }) <= 0), names.join(" | "));
  const stamps = (await search({ p_sort: "verified" })).rows.map((r) => r.last_verified_at);
  check("sort by recently checked puts never-checked rows last", stamps.every((s, i) => i === 0 || (stamps[i - 1] !== null && (s === null || stamps[i - 1] >= s)) || stamps[i - 1] === null && s === null));
  check("an unknown sort falls back to the default order", JSON.stringify((await search({ p_sort: "bogus" })).rows.map((r) => r.id)) === JSON.stringify(all.rows.map((r) => r.id)));
  const bySlug = await visitor.rpc("search_scholarships", { p_slugs: [`e2e-law-${stamp}`, `e2e-upcoming-${stamp}`], p_limit: 100 });
  check("looking up by slugs returns just those", bySlug.data?.total === 2);
  const facets = (await visitor.rpc("scholarship_facets")).data;
  check("facets list the country and count named fields", facets.countries.includes("Fixtureland") && facets.fields.find((f) => f.field === "Law")?.count >= 2 && !facets.fields.some((f) => f.field === "All"));
  const draftRow = await service.from("scholarships").update({ published: false }).eq("id", idOf[`e2e-law-${stamp}`]);
  check("an unpublished scholarship never appears in search", !draftRow.error && (await search({})).total === 8);
} finally {
  // remove everything this run created
  await service.from("scholarships").delete().in("host_country", ["Fixtureland", "Staleland"]);
  await service.from("cycles").delete().eq("intake_year", 2098);
  if (created.scholarships.length) await service.from("scholarships").delete().in("id", created.scholarships);
  await service.from("pending_changes").delete().eq("reason", "e2e");
  await service.from("reports").delete().like("message", `e2e %${stamp}%`);
  await service.from("suggestions").delete().like("url", `https://e2e.example/%`);
  await service.from("sources").delete().like("url", "https://e2e.example/%");
  await service.from("scholarships").update({ last_verified_at: null }).eq("slug", "chevening");
  for (const id of created.users) await service.auth.admin.deleteUser(id);
}

console.log(failed ? `\n${failed} check(s) failed` : "\nAll checks passed");
process.exit(failed ? 1 : 0);
