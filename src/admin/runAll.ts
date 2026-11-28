/** Applies every item in order. One failure does not stop the rest; failures are reported by name. */
export async function runAll<T>(items: T[], apply: (item: T) => Promise<string | null>, label: (item: T) => string) {
  const failures: string[] = [];
  let done = 0;
  for (const item of items) {
    const err = await apply(item).catch((e: Error) => e.message);
    if (err) failures.push(`${label(item)}: ${err}`);
    else done++;
  }
  return { done, failures };
}
