// Generates supabase/seed.sql from src/data/scholarships.json so the local DB starts with the prototype data.
import { readFile, writeFile } from "node:fs/promises";

const list = JSON.parse(await readFile(new URL("../src/data/scholarships.json", import.meta.url), "utf8"));

const q = (v) => (v == null ? "null" : `'${String(v).replace(/'/g, "''")}'`);
const arr = (xs) => `array[${xs.map(q).join(", ")}]::text[]`;

const rows = list.map(
  (s) => `insert into scholarships (slug, name, provider, host_country, levels, fields, funding, coverage, eligibility, nationalities, duration, description, apply_url)
values (${q(s.id)}, ${q(s.name)}, ${q(s.provider)}, ${q(s.country)}, ${arr(s.levels)}, ${arr(s.fields)}, ${q(s.funding.toLowerCase())}, ${arr(s.coverage)}, ${arr(s.eligibility)}, ${q(s.nationalities)}, ${q(s.duration)}, ${q(s.description)}, ${q(s.url)});`,
);

const cycles = list
  .filter((s) => s.deadline)
  .map(
    (s) => `insert into cycles (scholarship_id, intake_year, opens_on, deadline, basis)
select id, ${new Date(s.deadline).getUTCFullYear()}, ${q(s.opens)}, ${q(s.deadline)}, ${q(s.dateStatus)} from scholarships where slug = ${q(s.id)};`,
  );

await writeFile(new URL("../supabase/seed.sql", import.meta.url), [...rows, ...cycles].join("\n\n") + "\n");
console.log(`seed.sql: ${list.length} scholarships, ${cycles.length} cycles`);
