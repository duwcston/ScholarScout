import { useCallback, useState } from "react";

const KEY = "scholarscout.saved";

function load(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

/** Shortlist kept in the browser only. Works without storage; it just won't persist. */
export function useSaved() {
  const [ids, setIds] = useState<string[]>(load);
  const toggle = useCallback((slug: string) => {
    setIds((prev) => {
      const next = prev.includes(slug) ? prev.filter((x) => x !== slug) : [...prev, slug];
      try {
        localStorage.setItem(KEY, JSON.stringify(next));
      } catch {
        /* storage blocked: keep the in-memory list */
      }
      return next;
    });
  }, []);
  return { saved: ids, toggle };
}
