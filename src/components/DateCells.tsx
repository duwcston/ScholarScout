import { longDate, numericDate } from "../lib/dates";

/** A date as boxed DD/MM/YYYY cells, like a form field. The accessible name is the long-form date. */
export function DateCells({ iso }: { iso: string | null }) {
  if (!iso) return <span className="date-none">Not yet known</span>;
  return (
    <time className="date" dateTime={iso} aria-label={longDate(iso)}>
      <span aria-hidden="true">
        {[...numericDate(iso)].map((c, i) => (c === "/" ? <u key={i}>/</u> : <i key={i}>{c}</i>))}
      </span>
    </time>
  );
}
