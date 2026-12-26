#!/usr/bin/env node
/**
 * test-db.mjs — proves the Turso layer works, without needing a Turso account.
 *
 *   node tools/test-db.mjs
 *
 * It creates a throwaway libSQL file, writes data/family.json into it with the real
 * schema, reads it back, and compares. Then it drives the two API handlers the way
 * Vercel would — including the failure paths (no database, wrong passphrase).
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";

const checks = [];
const check = async (label, fn) => {
  try {
    await fn();
    checks.push(`PASS  ${label}`);
  } catch (error) {
    checks.push(`FAIL  ${label}  — ${error.message}`);
  }
};

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "kapchesaniak-db-"));
const dbFile = path.join(tmp, "family.db");

/* the module reads env at import time, so this must come first */
process.env.TURSO_DATABASE_URL = `file:${dbFile}`;
process.env.TURSO_AUTH_TOKEN = "";
process.env.EDIT_TOKEN = "test-family-passphrase";

const { ensureSchema, replaceFamily, loadFamily, hasDatabase, counts } = await import("../lib/turso.mjs");
const { familyToRows, rowsToFamily, validateFamily } = await import("../lib/mapping.mjs");
const familyHandler = (await import("../api/family.js")).default;
const publishHandler = (await import("../api/publish.js")).default;
const healthHandler = (await import("../api/health.js")).default;

const data = JSON.parse(fs.readFileSync(new URL("../data/family.json", import.meta.url), "utf8"));

/* ── a fake Vercel request/response pair ───────────────────────────────────── */
function mockRes() {
  const res = {
    statusCode: 0,
    headers: {},
    body: undefined,
    setHeader(k, v) {
      this.headers[k.toLowerCase()] = v;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
  return res;
}
const mockReq = (method = "GET", { headers = {}, body } = {}) => Object.assign(new (class {})(), { method, headers, body });

/* ───────────────────────────────────────────────────────────── mapping */

await check("the file maps to rows and back unchanged", () => {
  const rows = familyToRows(data);
  assert.equal(rows.people.length, data.people.length);
  const back = rowsToFamily(rows);
  assert.equal(back.people.length, data.people.length);
  for (const before of data.people) {
    const after = back.people.find((p) => p.id === before.id);
    assert.ok(after, `missing ${before.id}`);
    assert.equal(after.given, before.given);
    assert.equal(after.father || null, before.father || null);
    assert.equal(after.mother || null, before.mother || null);
    assert.equal(after.spouses.length, (before.spouses || []).length, `spouse count for ${before.id}`);
    assert.equal(after.source, before.source);
  }
});

await check("couples are stored once, not twice", () => {
  const { spouses } = familyToRows(data);
  const pairs = new Set(spouses.map(([a, b]) => `${a}|${b}`));
  assert.equal(pairs.size, spouses.length);
  assert.equal(spouses.filter(([a, b]) => a > b).length, 0, "every pair should be sorted");
});

await check("booleans survive the round trip", () => {
  const { people } = familyToRows(data);
  const back = rowsToFamily({ people, spouses: [], meta: [] });
  const placeholder = back.people.find((p) => p.placeholder);
  const deceased = back.people.find((p) => p.deceased);
  assert.ok(placeholder, "expected a placeholder person");
  assert.ok(deceased, "expected someone marked deceased");
});

/* ───────────────────────────────────────────────────────────── database */

await check("schema can be created twice without error", async () => {
  await ensureSchema();
  await ensureSchema();
});

await check("the whole family can be written and read back", async () => {
  assert.equal(hasDatabase(), true);
  const written = await replaceFamily(data);
  assert.equal(written.people, data.people.length);
  assert.equal(await counts(), data.people.length);
  const back = await loadFamily();
  assert.equal(back.people.length, data.people.length);
  assert.equal(back.meta.surname, data.meta.surname);
  assert.equal(back.meta.unplaced.length, (data.meta.unplaced || []).length);
});

await check("writing twice does not duplicate anyone", async () => {
  await replaceFamily(data);
  await replaceFamily(data);
  assert.equal(await counts(), data.people.length);
});

await check("parents still point at the right rows", async () => {
  const back = await loadFamily();
  const kiboror = back.people.find((p) => p.given === "Kiboror");
  const mother = back.people.find((p) => p.id === kiboror.mother);
  assert.equal(mother.given, "Chesaniak Kogo");
});

/* ───────────────────────────────────────────────────────────── handlers */

await check("GET /api/family returns the tree", async () => {
  const res = mockRes();
  await familyHandler(mockReq("GET"), res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.headers["x-data-source"], "turso");
  assert.equal(res.body.people.length, data.people.length);
});

await check("GET /api/family refuses other methods", async () => {
  const res = mockRes();
  await familyHandler(mockReq("POST"), res);
  assert.equal(res.statusCode, 405);
});

await check("GET /api/health reports the wiring", async () => {
  const res = mockRes();
  await healthHandler(mockReq("GET"), res);
  assert.equal(res.body.database.configured, true);
  assert.equal(res.body.editToken.configured, true);
  assert.equal(res.body.people, data.people.length);
  assert.equal(JSON.stringify(res.body).includes("test-family-passphrase"), false, "must not leak the passphrase");
});

await check("POST /api/publish rejects a wrong passphrase", async () => {
  const res = mockRes();
  await publishHandler(mockReq("POST", { headers: { "x-edit-token": "not-it" }, body: { data } }), res);
  assert.equal(res.statusCode, 401);
});

await check("POST /api/publish rejects a broken tree", async () => {
  const res = mockRes();
  const broken = { people: [{ id: "a", given: "A", father: "ghost" }] };
  await publishHandler(mockReq("POST", { headers: { "x-edit-token": "test-family-passphrase" }, body: { data: broken } }), res);
  assert.equal(res.statusCode, 400);
  assert.match(JSON.stringify(res.body), /ghost/);
});

await check("POST /api/publish writes with the right passphrase", async () => {
  const trimmed = { ...data, meta: { ...data.meta, noteShort: "published from the test" } };
  const res = mockRes();
  await publishHandler(mockReq("POST", { headers: { "x-edit-token": "test-family-passphrase" }, body: { data: trimmed } }), res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.ok, true);
  const back = await loadFamily();
  assert.equal(back.meta.noteShort, "published from the test");
  assert.equal(back.people.length, data.people.length);
});

await check("validation catches a duplicate id", () => {
  const bad = { people: [{ id: "x", given: "A" }, { id: "x", given: "B" }] };
  const result = validateFamily(bad);
  assert.equal(result.ok, false);
  assert.match(result.errors.join(" "), /duplicate id/);
});

/* ── the no-database path, in a clean child process ────────────────────────── */
await check("with no database the site falls back instead of crashing", async () => {
  const { execFileSync } = await import("node:child_process");
  const script = `
    delete process.env.TURSO_DATABASE_URL;
    const { default: handler } = await import("./api/family.js");
    const res = { statusCode: 0, headers: {}, setHeader(k,v){this.headers[k]=v}, status(c){this.statusCode=c;return this}, json(b){this.body=b;return this} };
    await handler({ method: "GET", headers: {} }, res);
    console.log(JSON.stringify({ status: res.statusCode, source: res.headers["x-data-source"], hint: res.body.hint }));
  `;
  const out = execFileSync(process.execPath, ["--input-type=module", "-e", script], {
    cwd: new URL("..", import.meta.url).pathname,
    encoding: "utf8",
  });
  const parsed = JSON.parse(out.trim().split("\n").pop());
  assert.equal(parsed.status, 503);
  assert.equal(parsed.source, "none");
  assert.match(parsed.hint, /db-push/);
});

/* ───────────────────────────────────────────────────────────── report */

fs.rmSync(tmp, { recursive: true, force: true });

console.log(checks.join("\n"));
const failed = checks.filter((c) => c.startsWith("FAIL"));
console.log(`\n${checks.length - failed.length}/${checks.length} database checks passed`);
process.exit(failed.length ? 1 : 0);
