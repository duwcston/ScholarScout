import { safeUrl } from "../lib/safeUrl";
import type { Session } from "@supabase/supabase-js";
import { useCallback, useEffect, useState } from "react";
import { DateCells } from "../components/DateCells";
import { db } from "../lib/api";
import { applyOne, proposalName } from "./apply";
import { ProposalEditor } from "./ProposalEditor";
import { ReportEditor } from "./ReportEditor";
import { runAll } from "./runAll";
import type { Pending, Report, Source, Suggestion } from "./types";

export function Admin() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);

  useEffect(() => {
    db.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = db.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    setIsAdmin(null);
    if (!session) return;
    db.from("admins").select("user_id").eq("user_id", session.user.id).then(({ data }) => setIsAdmin(!!data?.length));
  }, [session]);

  return (
    <main className="admin">
      <div className="cmp-head">
        <h2>Admin</h2>
        <span className="admin-links">
          {session && <button className="textbtn" onClick={() => db.auth.signOut()}>Sign out</button>}
          <a href={window.location.pathname} className="textbtn">Back to the site</a>
        </span>
      </div>
      {session === undefined ? (
        <p className="note">Loading…</p>
      ) : !session ? (
        <SignIn />
      ) : isAdmin === null ? (
        <p className="note">Checking your access…</p>
      ) : !isAdmin ? (
        <div className="state">
          <p>This account is not an admin. Add this user id to the admins table in Supabase, then reload:</p>
          <code className="typed">{session.user.id}</code>
        </div>
      ) : (
        <Queues />
      )}
    </main>
  );
}

function SignIn() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setState("sending");
    const { error } = await db.auth.signInWithOtp({
      email,
      options: { shouldCreateUser: false, emailRedirectTo: `${window.location.origin}${window.location.pathname}?admin=1` },
    });
    setState(error ? "error" : "sent");
  };
  if (state === "sent") return <p className="note">Check your email for the sign-in link.</p>;
  return (
    <form className="report" onSubmit={send}>
      <label>
        <span className="lbl">Admin email</span>
        <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      <button className="btn" disabled={state === "sending"}>Email me a sign-in link</button>
      {state === "error" && <p role="alert" className="note">Could not send a link. Only existing admin accounts can sign in.</p>}
    </form>
  );
}

function Queues() {
  const [pending, setPending] = useState<Pending[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [sources, setSources] = useState<Source[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [confirmAll, setConfirmAll] = useState(false);
  const [busy, setBusy] = useState(false);
  const [summary, setSummary] = useState<string | null>(null);
  const [editingProposal, setEditingProposal] = useState<string | null>(null);
  const [editingReport, setEditingReport] = useState<string | null>(null);
  const [dismissing, setDismissing] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [p, r, s, src] = await Promise.all([
      db.from("pending_changes").select("*, scholarships(name, apply_url)").eq("status", "pending").order("created_at"),
      db.from("reports").select("id, scholarship_id, message, created_at, scholarships(name)").eq("resolved", false).order("created_at"),
      db.from("suggestions").select("*").eq("status", "new").order("created_at"),
      db.from("sources").select("id, label, url, health, fail_count").neq("health", "ok"),
    ]);
    const failed = [p, r, s, src].find((x) => x.error);
    if (failed?.error) return setError(failed.error.message);
    setPending(p.data as unknown as Pending[]);
    setReports(r.data as unknown as Report[]);
    setSuggestions(s.data as Suggestion[]);
    setSources(src.data as Source[]);
  }, []);
  useEffect(() => void load(), [load]);

  const run = async (work: PromiseLike<{ error: { message: string } | null }>[]) => {
    const failed = (await Promise.all(work)).find((x) => x.error);
    if (failed?.error) setError(failed.error.message);
    else await load();
  };

  const approve = async (p: Pending) => {
    setSummary(null);
    const err = await applyOne(p);
    if (err) setError(`${proposalName(p)}: ${err}`);
    else await load();
  };

  /** Saves an admin's edit of a proposal, and publishes it too when asked. Returns an error message or null. */
  const saveProposal = async (p: Pending, payload: Pending["payload"], publish: boolean) => {
    const saved = await db.from("pending_changes").update({ payload }).eq("id", p.id);
    if (saved.error) return saved.error.message;
    if (publish) {
      const err = await applyOne({ ...p, payload });
      if (err) return `Your edits are saved, but publishing failed: ${err}`;
    }
    setEditingProposal(null);
    setSummary(publish ? `Published ${proposalName({ ...p, payload })} with your edits.` : `Saved your edits to ${proposalName({ ...p, payload })}. It is still waiting for review.`);
    await load();
    return null;
  };

  const approveAll = async () => {
    setBusy(true);
    setError(null);
    const { done, failures } = await runAll(pending, applyOne, proposalName);
    await load();
    setSummary(`Published ${done} of ${pending.length} changes.${failures.length ? ` ${failures.length} failed and stay in the queue.` : ""}`);
    if (failures.length) setError(failures.join(" | "));
    setConfirmAll(false);
    setBusy(false);
  };

  return (
    <>
      {error && <p role="alert" className="note unverified">{error}</p>}

      {summary && <p className="note" role="status">{summary}</p>}
      <div className="queue-head">
        <h3 className="lbl">Proposed changes ({pending.length})</h3>
        {pending.length > 0 && !confirmAll && (
          <button className="btn primary" onClick={() => setConfirmAll(true)}>Approve and publish all ({pending.length})</button>
        )}
        {confirmAll && (
          <span className="confirm-all" role="alertdialog" aria-label="Confirm publishing all changes">
            <span>Publish all {pending.length} now? New scholarships go live and dates become confirmed. Check funding and host country first.</span>
            <button className="btn primary" disabled={busy} onClick={approveAll}>{busy ? "Publishing…" : "Yes, publish all"}</button>
            <button className="btn" disabled={busy} onClick={() => setConfirmAll(false)}>Cancel</button>
          </span>
        )}
      </div>
      {pending.length === 0 && <p className="note">Nothing to review.</p>}
      {pending.map((p) => (
        <article key={p.id} className="queue-item">
          <strong>{p.payload.kind === "new_scholarship" ? `New: ${p.payload.name}` : (p.scholarships?.name ?? "Unknown scholarship")}</strong>
          {p.payload.kind === "new_scholarship" && (
            <>
              <div className="queue-facts">
                <span>{p.payload.host_country}</span>
                <span>{p.payload.levels?.join(", ")}</span>
                <span>{p.payload.funding === "full" ? "Fully funded" : "Partial funding"}{(p.confidence.funding ?? 1) < 0.5 ? " (not stated, please check)" : ""}</span>
                <span>{p.payload.fields?.join(", ") || "All fields"}</span>
              </div>
              {p.payload.description && <p>{p.payload.description}</p>}
              <p className="note">Provider: {p.payload.provider}. <a href={safeUrl(p.payload.apply_url)} target="_blank" rel="noopener noreferrer">Open the official page</a></p>
            </>
          )}
          <div className="queue-facts">
            {p.payload.deadline && (
              <span>Deadline <DateCells iso={p.payload.deadline} /> for {p.payload.intake_year} intake</span>
            )}
            {p.payload.opens_on && (
              <span>Opens <DateCells iso={p.payload.opens_on} /></span>
            )}
            {p.payload.majors?.length ? <span>Majors: {p.payload.majors.join(", ")}</span> : null}
          </div>
          {p.payload.evidence_quotes && (
            <blockquote>
              {Object.entries(p.payload.evidence_quotes).map(([k, q]) => (
                <p key={k}><span className="lbl">{k}</span> "{q}"</p>
              ))}
            </blockquote>
          )}
          {p.payload.edited_fields && p.payload.edited_fields.length > 0 && (
            <p className="note">Edited by an admin: {p.payload.edited_fields.join(", ")}. The crawler's original values are kept for audit.</p>
          )}
          <p className="note">
            {p.reason}. Confidence {Object.entries(p.confidence).map(([k, v]) => `${k} ${Math.round(v * 100)}%`).join(", ")}.{" "}
            {p.payload.source_url && <a href={safeUrl(p.payload.source_url)} target="_blank" rel="noopener noreferrer">Open the source page</a>}
          </p>
          {editingProposal === p.id ? (
            <ProposalEditor p={p} onSave={(payload, publish) => saveProposal(p, payload, publish)} onCancel={() => setEditingProposal(null)} />
          ) : (
          <div className="actions-row">
            <button className="btn primary" onClick={() => approve(p)}>Approve and publish</button>
            <button className="btn" onClick={() => setEditingProposal(p.id)}>Edit first</button>
            <button className="btn" onClick={() => run([db.from("pending_changes").update({ status: "rejected", reviewed_at: new Date().toISOString() }).eq("id", p.id)])}>Reject</button>
          </div>
          )}
        </article>
      ))}

      <h3 className="lbl">Reports of wrong or outdated info ({reports.length})</h3>
      {reports.length === 0 && <p className="note">No open reports.</p>}
      {reports.map((r) => (
        <article key={r.id} className="queue-item">
          <strong>{r.scholarships?.name}</strong>
          <p>{r.message}</p>
          {editingReport === r.id ? (
            <ReportEditor
              report={r}
              others={reports.filter((o) => o.scholarship_id === r.scholarship_id && o.id !== r.id)}
              onCancel={() => setEditingReport(null)}
              onDone={async () => {
                setEditingReport(null);
                setSummary(`Updated and republished ${r.scholarships?.name ?? "the scholarship"}, and resolved the report.`);
                await load();
              }}
            />
          ) : (
            <div className="actions-row">
              <button className="btn primary" onClick={() => { setSummary(null); setEditingReport(r.id); }}>Edit and republish</button>
              {dismissing === r.id ? (
                <>
                  <button className="btn" onClick={() => { setDismissing(null); void run([db.from("reports").update({ resolved: true }).eq("id", r.id)]); }}>Yes, the listing is correct. Dismiss</button>
                  <button className="btn" onClick={() => setDismissing(null)}>Keep open</button>
                </>
              ) : (
                <button className="btn" onClick={() => setDismissing(r.id)}>Dismiss, nothing to change</button>
              )}
            </div>
          )}
        </article>
      ))}

      <h3 className="lbl">Suggested scholarships ({suggestions.length})</h3>
      {suggestions.length === 0 && <p className="note">No new suggestions.</p>}
      {suggestions.map((s) => (
        <article key={s.id} className="queue-item">
          <a href={safeUrl(s.url)} target="_blank" rel="noopener noreferrer">{s.url}</a>
          {s.note && <p>{s.note}</p>}
          <div className="actions-row">
            <button className="btn" onClick={() => run([db.from("suggestions").update({ status: "added" }).eq("id", s.id)])}>Mark added</button>
            <button className="btn" onClick={() => run([db.from("suggestions").update({ status: "rejected" }).eq("id", s.id)])}>Reject</button>
          </div>
        </article>
      ))}

      <h3 className="lbl">Source pages that failed ({sources.length})</h3>
      {sources.length === 0 && <p className="note">Every source page is reachable.</p>}
      {sources.map((s) => (
        <article key={s.id} className="queue-item">
          <strong>{s.label}</strong>
          <p className="note">{s.health === "dead" ? "Page not found" : "Page blocks automated requests"} after {s.fail_count} tries. <a href={safeUrl(s.url)} target="_blank" rel="noopener noreferrer">Check it by hand</a></p>
        </article>
      ))}
    </>
  );
}
