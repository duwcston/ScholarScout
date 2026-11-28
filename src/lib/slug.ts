const LETTERS: Record<string, string> = { ł: "l", Ł: "L", ø: "o", Ø: "O", đ: "d", Đ: "D", ß: "ss", æ: "ae", Æ: "AE", œ: "oe", ı: "i" };

/** URL-safe id for a scholarship name. Mirrors slugify in scripts/crawl-core.mjs. */
export function slugify(name: string): string {
  return name
    .replace(/[łŁøØđĐßæÆœı]/g, (c) => LETTERS[c])
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
}
