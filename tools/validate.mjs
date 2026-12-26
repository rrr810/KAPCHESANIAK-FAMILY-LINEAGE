/**
 * validate.mjs — data + layout checks. Run it after editing data/family.json.
 *
 *   node tools/validate.mjs
 *
 * It fails loudly on broken references, impossible dates, cycles, people who
 * would be drawn twice, and cards that overlap on the canvas.
 */
import fs from "node:fs";
import path from "node:path";
import { buildModel, layout } from "../assets/js/lineage.js";
import { explainName } from "../assets/js/lexicon.js";

const file = process.argv[2] || path.join(process.cwd(), "data", "family.json");
const data = JSON.parse(fs.readFileSync(file, "utf8"));

const errors = [];
const warnings = [];
const err = (m) => errors.push(m);
const warn = (m) => warnings.push(m);

const ids = new Set();
for (const p of data.people) {
  if (!p.id) err("a person has no id");
  if (ids.has(p.id)) err(`duplicate id: ${p.id}`);
  ids.add(p.id);
  if (!p.given) warn(`${p.id}: no given name`);
  if (p.gender && !["m", "f"].includes(p.gender)) err(`${p.id}: gender must be "m" or "f"`);
  if (p.born && p.died && p.died < p.born) err(`${p.id}: died before being born`);
  if (p.born && p.born < 1500) warn(`${p.id}: birth year ${p.born} looks wrong`);
  if (p.given && /^(kip|ki|chep|che|je|tap)/i.test(p.given) && !explainName(p.given)) {
    warn(`${p.id}: looks like a Kalenjin birth name but has no reading — "${p.given}"`);
  }
}

for (const p of data.people) {
  for (const key of ["father", "mother"]) {
    if (p[key] && !ids.has(p[key])) err(`${p.id}: ${key} → ${p[key]} does not exist`);
  }
  if (p.father === p.id || p.mother === p.id) err(`${p.id}: is its own parent`);
  for (const sid of p.spouses || []) {
    if (!ids.has(sid)) err(`${p.id}: spouse → ${sid} does not exist`);
    if (sid === p.id) err(`${p.id}: married to itself`);
    const other = data.people.find((q) => q.id === sid);
    if (other && !(other.spouses || []).includes(p.id)) err(`${p.id} ↔ ${sid}: spouse link is one-way (fix ${sid}.spouses)`);
  }
  if (p.father && p.mother) {
    const f = data.people.find((q) => q.id === p.father);
    const m = data.people.find((q) => q.id === p.mother);
    if (f && m && !(f.spouses || []).includes(m.id)) warn(`${p.id}: parents ${p.father} & ${p.mother} are not listed as spouses of each other`);
  }
}

/* cycle check through parent links */
const byId = new Map(data.people.map((p) => [p.id, p]));
for (const p of data.people) {
  let cur = p;
  const seen = new Set();
  while (cur) {
    if (seen.has(cur.id)) {
      err(`parent cycle through ${cur.id}`);
      break;
    }
    seen.add(cur.id);
    cur = byId.get(cur.father) || byId.get(cur.mother);
  }
}

/* layout check */
let out;
try {
  const model = buildModel(data);
  out = layout(model);

  const drawn = out.cards.map((c) => c.id);
  const dupes = drawn.filter((id, i) => drawn.indexOf(id) !== i);
  if (dupes.length) err(`drawn more than once: ${[...new Set(dupes)].join(", ")}`);

  const missing = data.people.map((p) => p.id).filter((id) => !drawn.includes(id));
  if (missing.length) err(`never drawn: ${missing.slice(0, 8).join(", ")}${missing.length > 8 ? " …" : ""}`);

  for (const c of out.cards) {
    if (!Number.isFinite(c.x) || !Number.isFinite(c.y)) err(`non-finite position for ${c.id}`);
  }

  // overlap: only cards on the same generation row can collide
  const rows = new Map();
  for (const c of out.cards) {
    if (!rows.has(c.y)) rows.set(c.y, []);
    rows.get(c.y).push(c);
  }
  for (const [, row] of rows) {
    row.sort((a, b) => a.x - b.x);
    for (let i = 1; i < row.length; i++) {
      if (row[i].x < row[i - 1].x + row[i - 1].w - 0.5) {
        err(`cards overlap: ${row[i - 1].id} and ${row[i].id}`);
      }
    }
  }
} catch (e) {
  err("layout threw: " + e.message);
}

const genTally = {};
if (out) for (const c of out.cards) genTally[c.depth] = (genTally[c.depth] || 0) + 1;

console.log(`\nfile: ${path.relative(process.cwd(), file)}`);
console.log(`people: ${data.people.length}`);
console.log(`generations: ${Object.keys(genTally).length}  (${Object.entries(genTally).map(([g, n]) => `G${+g + 1}:${n}`).join("  ")})`);
if (out) console.log(`canvas: ${Math.round(out.width)} × ${Math.round(out.height)} px, ${out.cards.length} cards, ${out.edges.length} connectors`);
console.log(`unknown-name notes: ${warnings.length}`);

if (warnings.length) {
  console.log("\nwarnings:");
  for (const w of warnings.slice(0, 25)) console.log("  · " + w);
  if (warnings.length > 25) console.log(`  … ${warnings.length - 25} more`);
}
if (errors.length) {
  console.log("\nERRORS:");
  for (const e of errors.slice(0, 40)) console.log("  ✗ " + e);
  process.exit(1);
}
console.log("\n✓ data and layout check out\n");
