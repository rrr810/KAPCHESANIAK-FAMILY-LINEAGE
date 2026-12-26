/**
 * turso.mjs — reads and writes the family in Turso (libSQL).
 *
 * Two environment variables, both set in Vercel → Settings → Environment Variables:
 *
 *   TURSO_DATABASE_URL   libsql://kapchesaniak-<org>.turso.io
 *   TURSO_AUTH_TOKEN     turso db tokens create kapchesaniak
 *
 * With neither set the site still works: /api/family returns 503 and the page falls
 * back to the committed data/family.json. Nothing breaks, it just isn't live.
 */

import { familyToRows, rowsToFamily } from "./mapping.mjs";

/* The libSQL driver is loaded lazily. A deployment without the package should answer
   503 ("no database configured") — not crash the whole function on import and return
   an opaque 500. */
let driverPromise = null;
function driver() {
  if (!driverPromise) {
    driverPromise = import("@libsql/client").catch((err) => {
      driverPromise = null;
      throw new Error(`the libSQL driver is not installed in this deployment (${err.message}). Run: npm install`);
    });
  }
  return driverPromise;
}

export async function driverAvailable() {
  try {
    await driver();
    return true;
  } catch {
    return false;
  }
}

const URL_ = process.env.TURSO_DATABASE_URL || "";
const TOKEN = process.env.TURSO_AUTH_TOKEN || "";

export const hasDatabase = () => Boolean(URL_);
export const databaseHost = () => {
  if (!URL_) return "";
  try {
    return new URL(URL_.replace(/^libsql:/, "https:")).host;
  } catch {
    return "configured";
  }
};

let client = null;

export async function db() {
  if (!hasDatabase()) throw new Error("TURSO_DATABASE_URL is not set");
  if (!client) {
    const { createClient } = await driver();
    client = createClient({ url: URL_, authToken: TOKEN || undefined });
  }
  return client;
}

/* ─────────────────────────────────────────────────────────────── reading */

export async function loadFamily() {
  const c = await db();
  const [people, spouses, meta] = await Promise.all([
    c.execute("select * from people order by rowid"),
    c.execute("select person_id, spouse_id from spouses"),
    c.execute("select key, value from meta"),
  ]);
  return rowsToFamily({
    people: people.rows,
    spouses: spouses.rows,
    meta: meta.rows,
  });
}

export async function counts() {
  const c = await db();
  const res = await c.execute("select count(*) as n from people");
  return Number(res.rows?.[0]?.n || 0);
}

/* ─────────────────────────────────────────────────────────────── writing */

/**
 * Replace the whole family with `data`. One transaction, so a half-written tree is
 * never visible. 450 rows is small enough that a full rewrite is the simplest correct
 * thing; it also means the database always matches the JSON exactly.
 */
export async function replaceFamily(data) {
  const c = await db();
  const { people, spouses, meta } = familyToRows(data);

  const statements = [{ sql: "delete from spouses", args: [] }, { sql: "delete from people", args: [] }];

  for (const row of people) {
    statements.push({
      sql: `insert into people
              (id, given, family, gender, born, died, deceased, place, clan, ipinda, father, mother,
               photo, story, source, placeholder, provisional, updated_at)
            values (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,datetime('now'))`,
      args: [
        row.id,
        row.given,
        row.family,
        row.gender,
        row.born,
        row.died,
        row.deceased,
        row.place,
        row.clan,
        row.ipinda,
        row.father,
        row.mother,
        row.photo,
        row.story,
        row.source,
        row.placeholder,
        row.provisional,
      ],
    });
  }

  for (const [a, b] of spouses) {
    statements.push({ sql: "insert into spouses (person_id, spouse_id) values (?,?)", args: [a, b] });
  }

  for (const [key, value] of meta) {
    statements.push({
      sql: "insert into meta (key, value) values (?,?) on conflict(key) do update set value = excluded.value",
      args: [key, value],
    });
  }

  const result = await c.batch(statements, "write");
  return {
    people: people.length,
    spouses: spouses.length,
    meta: meta.length,
    statements: result.length,
  };
}

export async function ensureSchema() {
  const c = await db();
  const ddl = [
    `create table if not exists people (
      id text primary key, given text not null, family text default '', gender text default 'm',
      born integer, died integer, deceased integer default 0, place text default '', clan text default '',
      ipinda text default '', father text, mother text, photo text default '', story text default '',
      source text default '', placeholder integer default 0, provisional integer default 0,
      updated_at text default (datetime('now')))`,
    `create table if not exists spouses (
      person_id text not null, spouse_id text not null, primary key (person_id, spouse_id))`,
    `create table if not exists meta (key text primary key, value text not null)`,
    `create index if not exists people_father on people (father)`,
    `create index if not exists people_mother on people (mother)`,
    `create index if not exists people_given on people (given)`,
  ];
  await c.batch(ddl, "write");
}
