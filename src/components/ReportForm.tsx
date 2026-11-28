import { useState } from "react";
import { reportOutdated } from "../lib/api";

export function ReportForm({ scholarshipId }: { scholarshipId: string }) {
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");

  if (state === "sent") return <p className="note">Thanks. We will check this against the official page.</p>;
  if (!open)
    return (
      <button className="textbtn" onClick={() => setOpen(true)}>
        Report outdated or wrong info
      </button>
    );

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setState("sending");
    try {
      await reportOutdated(scholarshipId, msg.trim());
      setState("sent");
    } catch {
      setState("error");
    }
  };

  return (
    <form className="report" onSubmit={submit}>
      <label>
        <span className="lbl">What is wrong?</span>
        <textarea value={msg} onChange={(e) => setMsg(e.target.value)} maxLength={1000} required rows={3} placeholder="Example: the deadline is now 15 Nov." />
      </label>
      <button className="btn" disabled={state === "sending" || msg.trim().length < 5}>
        {state === "sending" ? "Sending…" : "Send report"}
      </button>
      {state === "error" && (
        <p role="alert" className="note">
          Could not send the report. Check your connection and try again.
        </p>
      )}
    </form>
  );
}
