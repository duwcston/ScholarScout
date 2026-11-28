import { useState } from "react";
import { suggestSource } from "../lib/api";

export function SuggestForm() {
  const [open, setOpen] = useState(false);
  const [link, setLink] = useState("");
  const [note, setNote] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");

  if (state === "sent") return <p className="note">Thanks. We will check the page before adding it.</p>;
  if (!open)
    return (
      <button className="textbtn" onClick={() => setOpen(true)}>
        Suggest a scholarship
      </button>
    );

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setState("sending");
    try {
      await suggestSource(link.trim(), note.trim());
      setState("sent");
    } catch {
      setState("error");
    }
  };

  return (
    <form className="report" onSubmit={submit}>
      <label>
        <span className="lbl">Link to the official page</span>
        <input type="url" required value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://" />
      </label>
      <label>
        <span className="lbl">Anything we should know (optional)</span>
        <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} rows={2} />
      </label>
      <button className="btn" disabled={state === "sending"}>
        {state === "sending" ? "Sending…" : "Send suggestion"}
      </button>
      {state === "error" && (
        <p role="alert" className="note">
          Could not send the suggestion. Check the link starts with https:// and try again.
        </p>
      )}
    </form>
  );
}
