/*
  Compares a fresh reading of the notebook against what the site currently
  claims, so a corrected photograph never lands silently.

  A reading file looks like this — one block per page:

    {
      "pages": [
        {
          "source": "feb p14",
          "people": [
            { "given": "Kiprugut Boror", "family": "Rugut", "father": "chesaniak-kogo",
              "born": 1930, "died": 2004, "note": "ink reads Kiprugut, not Kipruto" },
            { "given": "Chebungei", "family": "", "spouseOf": "kiprugut-boror-rugut" }
          ]
        }
      ]
    }

  Parents may be given as an id or as "given family" — both are resolved.
  A person is matched on name within their page, so a re-spelling shows up as a
  change rather than as one deletion plus one addition.

    node tools/compare-reading.mjs new-reading.json
    node tools/compare-reading.mjs new-reading.json --strict   # exit 1 on any change
*/
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const file = process.argv[2];
if (!file) {
  console.error("usage: node tools/compare-reading.mjs <reading.json> [--strict]");
  process.exit(2);
}
const strict = process.argv.includes("--strict");

const published = JSON.parse(fs.readFileSync(path.join(ROOT, "data/family.json"), "utf8"));
const people = published.people || published;
const byId = new Map(people.map((p) => [p.id, p]));

const norm = (s) => String(s || "").toLowerCase().replace(/\[\?\]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const full = (p) => `${p.given || ""} ${p.family || ""}`.trim();
const resolve = (ref) => {
  if (!ref) return null;
  if (byId.has(ref)) return byId.get(ref);
  const hit = people.find((p) => norm(full(p)) === norm(ref));
  return hit || null;
};
const dates = (p) => [p.born, p.died].map((v) => (v == null ? "" : String(v))).join("–");

const reading = JSON.parse(fs.readFileSync(file, "utf8"));
const pages = reading.pages || [reading];

let changed = 0, added = 0, missing = 0, same = 0;
const report = [];

for (const page of pages) {
  const src = page.source;
  const claimed = people.filter((p) => p.source === src);
  const pool = [...claimed];
  const rows = [];

  for (const fresh of page.people || []) {
    const n = norm(full(fresh));
    let i = pool.findIndex((p) => norm(full(p)) === n);
    if (i < 0) i = pool.findIndex((p) => norm(p.given) === norm(fresh.given) && norm(p.family) === norm(fresh.family));
    if (i < 0) i = pool.findIndex((p) => norm(p.given).split(" ")[0] === norm(fresh.given).split(" ")[0] && norm(p.given).length > 3);
    if (i < 0) {
      added++;
      rows.push(["NEW", `+ ${full(fresh)}`, fresh.note || ""]);
      continue;
    }
    const old = pool.splice(i, 1)[0];
    const diffs = [];
    if (norm(full(old)) !== n) diffs.push(`spelling: "${full(old)}" -> "${full(fresh)}"`);
    if (fresh.born != null && String(fresh.born) !== String(old.born ?? "")) diffs.push(`born: ${old.born ?? "—"} -> ${fresh.born}`);
    if (fresh.died != null && String(fresh.died) !== String(old.died ?? "")) diffs.push(`died: ${old.died ?? "—"} -> ${fresh.died}`);
    for (const rel of ["father", "mother"]) {
      if (!(rel in fresh)) continue;
      const was = old[rel] ? (byId.get(old[rel]) ? full(byId.get(old[rel])) : old[rel]) : "—";
      const now = fresh[rel] ? resolve(fresh[rel]) : null;
      const nowLabel = fresh[rel] ? (now ? full(now) : fresh[rel] + " (unresolved)") : "—";
      if (norm(was) !== norm(nowLabel)) diffs.push(`${rel}: ${was} -> ${nowLabel}`);
    }
    if (diffs.length) {
      changed++;
      rows.push(["CHANGED", full(fresh), diffs.join("; ")]);
    } else same++;
  }

  for (const left of pool) {
    missing++;
    rows.push(["DROPPED?", full(left), "in the book today, not in this reading"]);
  }

  if (rows.length) report.push({ src, rows });
}

const label = { NEW: "new", CHANGED: "changed", "DROPPED?": "dropped?" };
for (const { src, rows } of report) {
  console.log(`\n${src}`);
  for (const [kind, who, why] of rows) console.log(`  ${label[kind].padEnd(9)} ${who}${why ? "  —  " + why : ""}`);
}

console.log(
  `\n${same} unchanged · ${changed} changed · ${added} new · ${missing} not re-read` +
    (report.length ? `  (${report.length} of ${pages.length} pages affected)` : "  — nothing moved"),
);

if (strict && (changed || added || missing)) process.exit(1);
