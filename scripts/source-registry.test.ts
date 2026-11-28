import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS module with no type declarations
import { isAggregatorUrl } from "./crawl-core.mjs";

interface Entry {
  id: string;
  name: string;
  provider: string;
  country: string;
  type: string;
  urls: string[];
  levels: string[];
}

const registry: Entry[] = JSON.parse(readFileSync(new URL("./source-registry.json", import.meta.url), "utf8"));
const lists: { url: string }[] = JSON.parse(readFileSync(new URL("./list-sources.json", import.meta.url), "utf8"));

describe("source registry", () => {
  it("gives every entry a unique id, a known type, https URLs and master's or PhD levels", () => {
    expect(new Set(registry.map((e) => e.id)).size).toBe(registry.length);
    for (const e of registry) {
      expect(["page", "database", "rss", "pdf_announcements"], e.id).toContain(e.type);
      expect(e.urls.length, e.id).toBeGreaterThan(0);
      for (const u of e.urls) expect(new URL(u).protocol, `${e.id} ${u}`).toBe("https:");
      expect(e.levels.length, e.id).toBeGreaterThan(0);
      for (const l of e.levels) expect(["Master", "PhD"], e.id).toContain(l);
    }
  });

  it("never lists the same URL twice, or one already in the list sources", () => {
    const urls = registry.flatMap((e) => e.urls);
    expect(new Set(urls).size).toBe(urls.length);
    const listed = new Set(lists.map((l) => l.url));
    for (const e of registry.filter((r) => r.type === "database")) expect(listed.has(e.urls[0]), e.id).toBe(false);
  });

  it("never points at an aggregator, because every entry must link to the official page", () => {
    for (const u of registry.flatMap((e) => e.urls)) expect(isAggregatorUrl(u), u).toBe(false);
  });
});
