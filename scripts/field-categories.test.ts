import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FIELD_CATEGORIES } from "../src/admin/validate";

describe("field categories", () => {
  it("match the list the crawler uses, so an admin can never pick a field the filters do not know", () => {
    const core = readFileSync(new URL("./crawl-core.mjs", import.meta.url), "utf8");
    const start = core.indexOf("FIELD_CATEGORIES = [");
    const inCrawler = [...core.slice(start, core.indexOf("];", start)).matchAll(/"([^"]+)"/g)].map((m) => m[1]);
    expect(inCrawler).toEqual(FIELD_CATEGORIES);
  });
});
