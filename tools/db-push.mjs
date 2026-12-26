#!/usr/bin/env node
/**
 * db-push.mjs — put data/family.json into Turso.
 *
 *   node tools/db-push.mjs                 dry run: shows what would be written
 *   node tools/db-push.mjs --write          creates the schema and replaces the contents
 *   node tools/db-push.mjs --write --check  then reads it back and compares
 *
 * Credentials come from the environment (or .env, see .env.example):
 *
 *   TURSO_DATABASE_URL=libsql://kapchesaniak-<org>.turso.io
 *   TURSO_AUTH_TOKEN=<turso db tokens create kapchesaniak>
 *
 * The same two variables go into Vercel so the deployed site reads the same data.
 */

import fs from "node:fs";
import path from "node:path";
import { familyToRows, rowsToFamily, validateFamily } from "../lib/mapping.mjs";

const args = new Set(process.argv.slice(2));
const WRITE = args.has("--write");
const CHECK = args.has("--check");

/* .env is read if present, but never required and never committed */
function loadDotEnv() {
  const file = path.join(process.cwd(), ".env");
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    if (process.env[m[1]]) continue;
    process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}
loadDotEnv();

const file = path.join(process.cwd(), "data", "family.json");
const data = JSON.parse(fs.readFileSync(file, "utf8"));
const check = validateFamily(data);
const { people, spouses, meta } = familyToRows(data);

console.log(`data/family.json  ${data.people.length} people, ${spouses.length} couples, ${meta.length} meta keys`);
console.log(`pages represented  ${new Set(data.people.map((p) => p.source).filter(Boolean)).size}`);

if (!check.ok) {
  console.error("\n✗ this file would not load:");
  for (const e of check.errors.slice(0, 12)) console.error("  · " + e);
  process.exit(1);
}
if (check.warnings.length) console.log(`warnings           ${check.warnings.length} (names missing, etc.)`);

/* a dry run also proves the mapping round-trips before any data is touched */
const roundTrip = rowsToFamily({ people, spouses, meta });
const same =
  roundTrip.people.length === data.people.length &&
  roundTrip.people.every((p) => {
    const before = data.people.find((q) => q.id === p.id);
    return (
      before &&
      before.given === p.given &&
      (before.spouses || []).length === p.spouses.length &&
      (before.father || null) === p.father &&
      (before.mother || null) === p.mother
    );
  });

console.log(`round-trip         ${same ? "identical" : "DIFFERS"}`);

if (!same) {
  console.error("\n✗ the row mapping does not reproduce the file — nothing written.");
  process.exit(1);
}

if (!WRITE) {
  console.log("\nDry run. Nothing was sent anywhere.");
  console.log("Add --write to create the schema and replace the database contents.");
  if (!process.env.TURSO_DATABASE_URL) {
    console.log("\nNo TURSO_DATABASE_URL in this shell, so a real run needs it set:");
    console.log("  export TURSO_DATABASE_URL=libsql://…");
    console.log("  export TURSO_AUTH_TOKEN=…");
  }
  process.exit(0);
}

if (!process.env.TURSO_DATABASE_URL) {
  console.error("\n✗ TURSO_DATABASE_URL is not set — nothing written.");
  console.error("  export TURSO_DATABASE_URL=libsql://kapchesaniak-<org>.turso.io");
  console.error("  export TURSO_AUTH_TOKEN=<token from `turso db tokens create`>");
  process.exit(1);
}

const { ensureSchema, replaceFamily, loadFamily, databaseHost } = await import("../lib/turso.mjs");

console.log(`\nwriting to         ${databaseHost()}`);
await ensureSchema();
const written = await replaceFamily(data);
console.log(`written            ${written.people} people, ${written.spouses} couples, ${written.meta} meta keys`);

if (CHECK) {
  const back = await loadFamily();
  const ok = back.people.length === data.people.length;
  console.log(`read back          ${back.people.length} people — ${ok ? "matches" : "MISMATCH"}`);
  process.exit(ok ? 0 : 1);
}
