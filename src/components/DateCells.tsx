import { longDate, monthYear, NO_DATES, numericDate } from "../lib/dates";

interface Props {
  iso: string | null;
  /** Dashed cells: projected or unconfirmed, not read from the official page. */
  estimated?: boolean;
  /** The official page gave only a month, so the day cells stay empty. */
  monthOnly?: boolean;
}

/** A date as boxed DD/MM/YYYY cells, like a form field. Solid cells are confirmed, dashed cells are estimates. */
export function DateCells({ iso, estimated = false, monthOnly = false }: Props) {
  if (!iso) return <span className="date-none">{NO_DATES}</span>;
  const shown = monthOnly ? `--${numericDate(iso).slice(2)}` : numericDate(iso);
  return (
    <time className={estimated ? "date est" : "date"} dateTime={monthOnly ? iso.slice(0, 7) : iso} aria-label={monthOnly ? `${monthYear(iso)}, day not given` : longDate(iso)}>
      <span aria-hidden="true">
        {[...shown].map((c, i) => (c === "/" ? <u key={i}>/</u> : <i key={i} className={c === "-" ? "blank" : undefined}>{c === "-" ? "–" : c}</i>))}
      </span>
    </time>
  );
}
