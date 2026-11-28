import type { Status } from "../types";

function label(st: Status): { text: string; tone: "open" | "soon" | "later" } {
  const est = st.estimated;
  const c = st.cycle;
  if (st.kind === "open") {
    return st.daysLeft !== null && st.daysLeft <= 30
      ? { text: `${st.daysLeft} ${st.daysLeft === 1 ? "day" : "days"} left${est ? ", estimated" : ""}`, tone: "soon" }
      : { text: est ? "Open, estimated" : "Open", tone: "open" };
  }
  if (st.kind === "upcoming") {
    const d = c?.opensOn ? new Date(c.opensOn).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }) : "soon";
    return { text: `Opens ${d}`, tone: "later" };
  }
  const when = c?.opensOn ?? c?.deadline;
  return { text: when ? `Expected ${new Date(when).toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" })}` : "Expected", tone: "later" };
}

/** Solid stamp: accepting applications. Dashed stamp: not accepting yet. */
export function StatusStamp({ st }: { st: Status }) {
  const { text, tone } = label(st);
  return <span className={`stamp ${tone}${st.estimated ? " est" : ""}`}>{text}</span>;
}
