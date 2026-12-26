/**
 * mapping.mjs — the only place that knows both shapes.
 *
 *   data/family.json  <──►  rows in Turso (people + spouses + meta)
 *
 * Pure functions, no network and no database, so they can be tested on their own:
 *
 *   node tools/test-db.mjs
 */

const PERSON_FIELDS = [
  "id",
  "given",
  "family",
  "gender",
  "born",
  "died",
  "deceased",
  "place",
  "clan",
  "ipinda",
  "father",
  "mother",
  "photo",
  "story",
  "source",
  "placeholder",
  "provisional",
];

const toInt = (v) => (v === null || v === undefined || v === "" ? null : Number(v) || null);
const toBool = (v) => (v ? 1 : 0);

/* ─────────────────────────────────────────────────────────── person → row */

export function personToRow(p) {
  return {
    id: String(p.id),
    given: String(p.given ?? ""),
    family: p.family ?? "",
    gender: p.gender === "f" ? "f" : "m",
    born: toInt(p.born),
    died: toInt(p.died),
    deceased: toBool(p.died || p.deceased),
    place: p.place ?? "",
    clan: p.clan ?? "",
    ipinda: p.ipinda ?? "",
    father: p.father || null,
    mother: p.mother || null,
    photo: p.photo ?? "",
    story: p.story ?? "",
    source: p.source ?? "",
    placeholder: toBool(p.placeholder),
    provisional: toBool(p.provisional),
  };
}

/* ─────────────────────────────────────────────────────────── row → person */

export function rowToPerson(row) {
  const person = {
    id: row.id,
    given: row.given,
    family: row.family || "",
    gender: row.gender === "f" ? "f" : "m",
    born: row.born === null || row.born === undefined ? null : Number(row.born),
    died: row.died === null || row.died === undefined ? null : Number(row.died),
    place: row.place || "",
    clan: row.clan || "",
    ipinda: row.ipinda || "",
    father: row.father || null,
    mother: row.mother || null,
    spouses: [],
    photo: row.photo || "",
    story: row.story || "",
    source: row.source || "",
  };
  if (Number(row.deceased)) person.deceased = true;
  if (Number(row.placeholder)) person.placeholder = true;
  if (Number(row.provisional)) person.provisional = true;
  return person;
}

/* ────────────────────────────────────────────────── whole file ⇄ rows */

export function familyToRows(data) {
  const people = (data.people || []).map(personToRow);
  const seen = new Set();
  const spouses = [];
  for (const p of data.people || []) {
    for (const sid of p.spouses || []) {
      const a = String(p.id);
      const b = String(sid);
      if (!a || !b || a === b) continue;
      const key = a < b ? `${a}\u0000${b}` : `${b}\u0000${a}`;
      if (seen.has(key)) continue;
      seen.add(key);
      spouses.push(a < b ? [a, b] : [b, a]);
    }
  }
  const meta = Object.entries(data.meta || {}).map(([key, value]) => [key, JSON.stringify(value ?? null)]);
  return { people, spouses, meta };
}

export function rowsToFamily({ people = [], spouses = [], meta = [] }) {
  const byId = new Map();
  for (const row of people) byId.set(row.id, rowToPerson(row));
  for (const link of spouses) {
    const a = byId.get(link[0] ?? link.person_id);
    const b = byId.get(link[1] ?? link.spouse_id);
    if (!a || !b) continue;
    if (!a.spouses.includes(b.id)) a.spouses.push(b.id);
    if (!b.spouses.includes(a.id)) b.spouses.push(a.id);
  }
  const metaObj = {};
  for (const entry of meta) {
    const key = entry[0] ?? entry.key;
    const raw = entry[1] ?? entry.value;
    try {
      metaObj[key] = JSON.parse(raw);
    } catch {
      metaObj[key] = raw;
    }
  }
  return { meta: metaObj, people: [...byId.values()] };
}

/* ────────────────────────────────────────────────────────── validation */

export function validateFamily(data) {
  const errors = [];
  const warnings = [];
  if (!data || typeof data !== "object") return { ok: false, errors: ["not an object"], warnings };
  if (!Array.isArray(data.people)) errors.push("people must be an array");
  if (errors.length) return { ok: false, errors, warnings };

  if (data.people.length > 5000) errors.push(`too many people for one publish (${data.people.length} > 5000)`);

  const ids = new Set();
  for (const p of data.people) {
    if (!p || typeof p !== "object") {
      errors.push("a person is not an object");
      continue;
    }
    if (!p.id) errors.push("a person has no id");
    else if (ids.has(p.id)) errors.push(`duplicate id: ${p.id}`);
    else ids.add(p.id);
    if (!p.given) warnings.push(`${p.id || "?"}: no name`);
  }

  for (const p of data.people) {
    for (const key of ["father", "mother"]) {
      const ref = p?.[key];
      if (ref && !ids.has(ref)) errors.push(`${p.id}.${key} points at a missing person: ${ref}`);
    }
    for (const ref of p?.spouses || []) {
      if (!ids.has(ref)) errors.push(`${p.id} is married to a missing person: ${ref}`);
    }
  }

  return { ok: errors.length === 0, errors, warnings };
}
