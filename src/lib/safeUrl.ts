/** Returns the URL only if it is http(s); anything else (javascript:, data:, junk) becomes "#". */
export function safeUrl(u: string | undefined | null): string {
  try {
    const p = new URL(u ?? "");
    return p.protocol === "https:" || p.protocol === "http:" ? p.href : "#";
  } catch {
    return "#";
  }
}
