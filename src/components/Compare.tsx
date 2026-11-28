import { safeUrl } from "../lib/safeUrl";
import { basisLine, longDate } from "../lib/dates";
import type { Row } from "../types";
import { fieldsText, fundingLabel } from "./ResultsTable";
import { DateCells } from "./DateCells";
import { ExternalIcon, CloseIcon } from "./icons";
import { StatusStamp } from "./StatusStamp";

interface Props {
  rows: Row[];
  onRemove: (slug: string) => void;
  onBack: () => void;
}

export function Compare({ rows, onRemove, onBack }: Props) {
  const line = (label: string, cell: (r: Row) => React.ReactNode) => (
    <tr>
      <th scope="row">{label}</th>
      {rows.map((r) => (
        <td key={r.s.id}>{cell(r)}</td>
      ))}
    </tr>
  );
  const list = (xs: string[]) => (
    <ul>
      {xs.map((x) => (
        <li key={x}>{x}</li>
      ))}
    </ul>
  );

  return (
    <section aria-labelledby="cmp-h">
      <div className="cmp-head">
        <h2 id="cmp-h">Comparing {rows.length} scholarships</h2>
        <button className="textbtn" onClick={onBack}>
          Back to the list
        </button>
      </div>
      <div className="cmp-scroll">
        <table className="compare">
          <thead>
            <tr>
              <td />
              {rows.map(({ s }) => (
                <th key={s.id} scope="col">
                  <span className="name">{s.name}</span>
                  <button className="iconbtn" onClick={() => onRemove(s.slug)}>
                    <CloseIcon />
                    <span className="sr">Remove {s.name} from comparison</span>
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {line("Provider", (r) => r.s.provider)}
            {line("Host country", (r) => r.s.country)}
            {line("Degree", (r) => r.s.levels.join(", "))}
            {line("Fields of study", (r) => fieldsText(r.s, 99))}
            {line("Funding", (r) => fundingLabel(r.s))}
            {line("Covers", (r) => list(r.s.coverage))}
            {line("Eligibility", (r) => list(r.s.eligibility))}
            {line("Open to applicants from", (r) => r.s.nationalities || "Not stated")}
            {line("Duration", (r) => r.s.duration || "Not stated")}
            {line("Applications open", (r) => longDate(r.st.cycle?.opensOn))}
            {line("Deadline", (r) => (
              <>
                <DateCells iso={r.st.cycle?.deadline ?? null} />
                <span className={r.st.estimated ? "basis est" : "basis"}>{basisLine(r.st)}</span>
              </>
            ))}
            {line("Note on the date", (r) => r.s.dateNote ?? "None")}
            {line("Status", (r) => <StatusStamp st={r.st} />)}
            {line("Apply", (r) => (
              <a className="btn primary" href={safeUrl(r.s.applyUrl)} target="_blank" rel="noopener noreferrer">
                Official site
                <ExternalIcon />
              </a>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
