#!/usr/bin/env node
/**
 * import-photos.mjs — wire files in photos/ onto the right people.
 *
 *   node tools/import-photos.mjs            # dry run: show what would happen
 *   node tools/import-photos.mjs --write    # actually set the photo fields
 *   node tools/import-photos.mjs --write --force   # overwrite existing photos
 *
 * Matching is forgiving, in this order:
 *   1. the file name IS the person's id            kipsang-1852.jpg
 *   2. slug(given)-born matches an id              kipkoech-1938.jpg
 *   3. slug(given) is unique in the tree           kipkoech.jpg
 *   4. the file name starts with the id/given      kipsang-1852-portrait.jpg
 * Anything still unmatched is listed with suggestions, so nothing is guessed.
 */
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const WRITE = args.includes("--write");
const FORCE = args.includes("--force");
const DATA = path.join(process.cwd(), "data", "family.json");
const PHOTOS = path.join(process.cwd(), "photos");

const IMAGE_EXT = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif"]);

const slug = (s) =>
  String(s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const data = JSON.parse(fs.readFileSync(DATA, "utf8"));
const people = data.people || [];
const byId = new Map(people.map((p) => [p.id, p]));

if (!fs.existsSync(PHOTOS)) {
  console.error(`no photos/ folder at ${PHOTOS}`);
  process.exit(1);
}

const files = fs
  .readdirSync(PHOTOS)
  .filter((f) => IMAGE_EXT.has(path.extname(f).toLowerCase()))
  .sort();

if (!files.length) {
  console.log("photos/ is empty — drop portraits in there and run this again.");
  process.exit(0);
}

const byGiven = new Map();
for (const p of people) {
  const k = slug(p.given);
  if (!byGiven.has(k)) byGiven.set(k, []);
  byGiven.get(k).push(p);
}

const matched = [];
const unmatched = [];

for (const file of files) {
  const stem = slug(path.parse(file).name);
  let person = null;

  if (byId.has(stem)) person = byId.get(stem);
  if (!person) person = people.find((p) => p.id === stem) || null;
  if (!person) {
    const withYear = people.find((p) => `${slug(p.given)}-${p.born}` === stem);
    if (withYear) person = withYear;
  }
  if (!person) {
    const hits = byGiven.get(stem) || [];
    if (hits.length === 1) person = hits[0];
    else if (hits.length > 1) {
      unmatched.push({ file, why: `"${stem}" is ${hits.length} different people`, hints: hits.map((p) => p.id) });
      continue;
    }
  }
  if (!person) {
    // longest id / given-name prefix, e.g. kipsang-1852-portrait
    const candidates = people
      .filter((p) => stem.startsWith(p.id) || stem.startsWith(slug(p.given)))
      .sort((a, b) => b.id.length - a.id.length);
    if (candidates.length && (stem.startsWith(candidates[0].id) || byGiven.get(slug(candidates[0].given))?.length === 1)) {
      person = candidates[0];
    }
  }

  if (person) matched.push({ file, person });
  else {
    const hints = people
      .filter((p) => slug(p.given).includes(stem.slice(0, 4)) || stem.includes(slug(p.given).slice(0, 4)))
      .slice(0, 4)
      .map((p) => p.id);
    unmatched.push({ file, why: "no match", hints });
  }
}

console.log(`\nphotos/ → ${files.length} image${files.length === 1 ? "" : "s"}\n`);

for (const { file, person } of matched) {
  const rel = `photos/${file}`;
  const already = person.photo && person.photo !== rel;
  const mark = already && !FORCE ? "skip" : WRITE ? "set " : "would";
  console.log(`  ${mark}  ${file.padEnd(34)} → ${person.id} (${person.given}${person.born ? " " + person.born : ""})`);
  if (WRITE && (!already || FORCE)) person.photo = rel;
}

if (unmatched.length) {
  console.log(`\n  ${unmatched.length} could not be matched — rename these to the person's id:`);
  for (const u of unmatched) {
    console.log(`    ${u.file.padEnd(34)} ${u.why}${u.hints.length ? " — did you mean: " + u.hints.join(", ") : ""}`);
  }
}

if (WRITE) {
  fs.writeFileSync(DATA, JSON.stringify(data, null, 2) + "\n");
  console.log(`\nwrote ${path.relative(process.cwd(), DATA)} — run: node tools/validate.mjs`);
} else {
  console.log("\n(dry run — add --write to save)");
}
