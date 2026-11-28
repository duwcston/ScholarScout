import { describe, expect, it } from "vitest";
import { runAll } from "./runAll";

const label = (n: number) => `item ${n}`;

describe("runAll", () => {
  it("applies every item in order and counts them", async () => {
    const seen: number[] = [];
    const out = await runAll([1, 2, 3], async (n) => (seen.push(n), null), label);
    expect(seen).toEqual([1, 2, 3]);
    expect(out).toEqual({ done: 3, failures: [] });
  });

  it("keeps going after a failure and names it", async () => {
    const out = await runAll([1, 2, 3], async (n) => (n === 2 ? "duplicate slug" : null), label);
    expect(out.done).toBe(2);
    expect(out.failures).toEqual(["item 2: duplicate slug"]);
  });

  it("treats a thrown error as a failure instead of aborting", async () => {
    const out = await runAll([1, 2], async (n) => {
      if (n === 1) throw new Error("network down");
      return null;
    }, label);
    expect(out).toEqual({ done: 1, failures: ["item 1: network down"] });
  });

  it("does nothing for an empty queue", async () => {
    expect(await runAll([], async () => null, label)).toEqual({ done: 0, failures: [] });
  });
});
