import { safeUrl } from "../lib/safeUrl";
import { basisLine, isMonthOnly, longDate, NO_DATES, shortDate, verifiedLine, verifiedShort } from "../lib/dates";
import { opensToAllFields } from "../lib/filters";
import type { Row, Scholarship } from "../types";
import { DateCells } from "./DateCells";
import { BookmarkIcon, ChevronIcon, ExternalIcon } from "./icons";
import { ReportForm } from "./ReportForm";
import { StatusStamp } from "./StatusStamp";

export const MAX_COMPARE = 4;

export const fundingLabel = (s: Scholarship) => (s.funding === "full" ? "Full" : "Partial");

export function fieldsText(s: Scholarship, max = 2): string {
  if (opensToAllFields(s)) return "All fields";
  const shown = s.fields.slice(0, max).join(", ");
  return s.fields.length > max ? `${shown} and ${s.fields.length - max} more` : shown;
}

interface Props {
  rows: Row[];
  saved: string[];
  compare: string[];
  expanded: string | null;
  onExpand: (slug: string | null) => void;
  onSave: (slug: string) => void;
  onCompare: (slug: string) => void;
}

export function ResultsTable({ rows, saved, compare, expanded, onExpand, onSave, onCompare }: Props) {
  return (
    <table className="results">
      <thead>
        <tr>
          <th scope="col">Programme</th>
          <th scope="col">Fields of study</th>
          <th scope="col">Funding</th>
          <th scope="col">Deadline (DD/MM/YYYY)</th>
          <th scope="col">Status</th>
          <th scope="col">
            <span className="sr">Actions</span>
          </th>
        </tr>
      </thead>
      {rows.map(({ s, st }) => {
        const isOpen = expanded === s.slug;
        const isSaved = saved.includes(s.slug);
        const inCompare = compare.includes(s.slug);
        return (
          <tbody key={s.id} className={isOpen ? "is-open" : undefined}>
            <tr>
              <th scope="row" data-label="Programme" className="prog">
                <span className="name">{s.name}</span>
                <span className="sub">
                  {s.provider}
                  <br />
                  {s.country} · {s.levels.join(", ")}
                </span>
              </th>
              <td data-label="Fields of study" className={opensToAllFields(s) ? "fields all" : "fields"}>
                {fieldsText(s)}
              </td>
              <td data-label="Funding" className="typed">
                {fundingLabel(s)}
              </td>
              <td data-label="Deadline" className="dl">
                <DateCells iso={st.cycle?.deadline ?? null} estimated={st.estimated} monthOnly={isMonthOnly(st, s.dateNote)} />
                <span className="basisrow">
                  {st.cycle ? (
                    <>
                      <span className={st.estimated ? "basis est" : "basis"}>{basisLine(st, isMonthOnly(st, s.dateNote))}</span>
                      {s.lastVerifiedAt && <span className="basis">{verifiedShort(s.lastVerifiedAt).text}</span>}
                    </>
                  ) : (
                    <a className="basis-link" href={safeUrl(s.applyUrl)} target="_blank" rel="noopener noreferrer">
                      Check the official page<span className="sr"> for {s.name}</span>
                    </a>
                  )}
                </span>
              </td>
              <td data-label="Status">
                <StatusStamp st={st} />
              </td>
              <td className="acts">
                <button className="iconbtn" aria-pressed={isSaved} onClick={() => onSave(s.slug)} title={isSaved ? "Remove from shortlist" : "Save to shortlist"}>
                  <BookmarkIcon filled={isSaved} />
                  <span className="sr">{isSaved ? `Remove ${s.name} from shortlist` : `Save ${s.name} to shortlist`}</span>
                </button>
                <label className="cmp" title={!inCompare && compare.length >= MAX_COMPARE ? `You can compare up to ${MAX_COMPARE}. Remove one first.` : "Compare"}>
                  <input type="checkbox" checked={inCompare} disabled={!inCompare && compare.length >= MAX_COMPARE} onChange={() => onCompare(s.slug)} />
                  <span>Compare</span>
                  <span className="sr"> {s.name}</span>
                </label>
                <button className="textbtn more" aria-expanded={isOpen} aria-controls={`d-${s.slug}`} onClick={() => onExpand(isOpen ? null : s.slug)}>
                  Details
                  <ChevronIcon />
                </button>
              </td>
            </tr>
            {isOpen && (
              <tr className="detail">
                <td colSpan={6} id={`d-${s.slug}`}>
                  <Detail s={s} st={st} />
                </td>
              </tr>
            )}
          </tbody>
        );
      })}
    </table>
  );
}

function Detail({ s, st }: Row) {
  const v = verifiedLine(s.lastVerifiedAt);
  const c = st.cycle;
  return (
    <div className="detail-grid">
      <p className="lede">{s.description}</p>
      <dl>
        <div>
          <dt>Open to these fields</dt>
          <dd>{opensToAllFields(s) ? "All fields" : s.fields.join(", ")}</dd>
        </div>
        <div>
          <dt>Named majors</dt>
          <dd>{s.majors.length > 0 ? s.majors.join(", ") : <span className="muted-note">Not listed yet. Added when the official page names them.</span>}</dd>
        </div>
        <div>
          <dt>Degree</dt>
          <dd>{s.levels.join(", ")}</dd>
        </div>
        <div>
          <dt>Duration</dt>
          <dd>{s.duration || "Not stated"}</dd>
        </div>
        <div>
          <dt>Open to applicants from</dt>
          <dd>{s.nationalities || "Not stated"}</dd>
        </div>
        <div>
          <dt>Applications open</dt>
          <dd>
            {c?.opensOn ? longDate(c.opensOn) : c ? "Not stated" : NO_DATES}
            {c?.opensOn && st.estimated && ", estimate"}
          </dd>
        </div>
      </dl>
      {s.dateNote && (
        <div className="date-note">
          <h3>Note on the date</h3>
          <p>{s.dateNote}</p>
          {s.dateNoteAt && <p className="note">Checked on the official page {shortDate(s.dateNoteAt)}.</p>}
        </div>
      )}
      <div>
        <h3>What it covers</h3>
        <ul>
          {s.coverage.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      </div>
      <div>
        <h3>Eligibility</h3>
        <ul>
          {s.eligibility.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      </div>
      <div className="detail-foot">
        <a className="btn primary" href={safeUrl(s.applyUrl)} target="_blank" rel="noopener noreferrer">
          Apply on the official site
          <ExternalIcon />
        </a>
        <span className={v.verified ? "note" : "note unverified"}>{v.text}</span>
        <span className="note">Source: {new URL(safeUrl(s.applyUrl), location.href).hostname.replace(/^www\./, "")}</span>
        <ReportForm scholarshipId={s.id} />
      </div>
    </div>
  );
}
