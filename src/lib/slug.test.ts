import { describe, expect, it } from "vitest";
import { slugify } from "./slug";

describe("slugify", () => {
  it("makes ASCII slugs from accented and special letters", () => {
    expect(slugify("Marie Skłodowska-Curie Doctoral Networks")).toBe("marie-sklodowska-curie-doctoral-networks");
    expect(slugify("Türkiye Scholarships")).toBe("turkiye-scholarships");
    expect(slugify("  Heinrich Böll Foundation (Master/PhD)  ")).toBe("heinrich-boll-foundation-master-phd");
  });
});
