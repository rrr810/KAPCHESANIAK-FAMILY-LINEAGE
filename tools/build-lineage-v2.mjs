/*
  Builds data/family.json from the 2026 book — pages 1 to 21.

  This replaces the 2020 reading at the family's instruction ("yes it replaces the old
  one"). The old pages stay in records/raw/ and the old transcript stays in
  records/transcription.md, so nothing is lost: this file is only the newer book.

    node tools/build-lineage-v2.mjs

  Source of truth: records/v2/book-a.json (pages 1–11) and records/v2/book-b.json
  (pages 12–21). Those files hold the names exactly as written, including [?] and
  "(late)"; the reading them from the photographs is recorded page by page in
  records/v2/reading-p01-p10.md and reading-p11-p21.md.
*/
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const read = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), "utf8"));

const a = read("records/v2/book-a.json");
const b = read("records/v2/book-b.json");

const FOUNDER = a.founder;
const SURNAME = "Kapchesaniak";
const HOME = "Kapchesaniak, Nandi Hills";

/* ── names ───────────────────────────────────────────────────────────────── */

const slug = (s) =>
  String(s)
    .normalize("NFKD")
    .replace(/\[\?\]/g, "")
    .replace(/[^A-Za-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();

const FEMALE = /^(chep|cheb|kobot|chero|chele|cheru|chemu|chebi|cheri|chept|kosge|sige|tapk|taps|taba|tala|kibo(?!t)|kibu|kipsa?$|salome|mary|alice|emily|dorcas|clara|eliza|angela|esther|grace|martha|julia|rebecca|rose|susan|faith|mercy|gladys|irene|joan|lilian|caroline|tecla|viola|margaret|florence|magdalene|ann|chr|veron|jerot|jerop|jept|sila|dina|dinah|judy|prisc|nancy|joyce|hellen|helen|romana|basiliza|mika)/i;

const inferGender = (name) => (FEMALE.test(name) ? "f" : "m");

/* ── collect everyone ────────────────────────────────────────────────────── */

const notes = new Map(); // name -> { gender, note, page, born, died, doubtful, placeholder }
const order = []; // insertion order, so ids are stable page by page

const notePerson = (name, extra = {}) => {
  const cur = notes.get(name) || {};
  notes.set(name, { ...cur, ...extra });
  if (!order.includes(name)) order.push(name);
};

for (const book of [a, b]) {
  for (const p of book.people || []) {
    notePerson(p.name, {
      gender: p.gender,
      note: p.note,
      page: p.page,
      born: p.born ?? null,
      died: p.died ?? null,
      doubtful: !!p.doubtful,
      placeholder: !!p.placeholder,
    });
  }
  for (const u of book.unions || []) {
    if (u.head) notePerson(u.head, { page: u.page });
    /* the book writes the household as 'head' and 'wife'; where the head is a woman
       the other partner is the husband, and the genders swap with them */
    if (u.wife) {
      const headGender = notes.get(u.head)?.gender || inferGender(u.head || "");
      notePerson(u.wife, { page: u.page, gender: headGender === "f" ? "m" : "f" });
    }
    for (const c of u.children || []) notePerson(c, { page: u.page });
  }
}
notePerson(FOUNDER, { gender: "f", page: "p01" });

/* ── ids ─────────────────────────────────────────────────────────────────── */

const ids = new Map();
const taken = new Set();
for (const name of order) {
  let id = slug(name);
  if (!id) id = "unnamed";
  let n = 2;
  let candidate = id;
  while (taken.has(candidate)) candidate = `${id}-${n++}`;
  taken.add(candidate);
  ids.set(name, candidate);
}

/* ── relations ───────────────────────────────────────────────────────────── */

const father = new Map();
const mother = new Map();
const spouses = new Map();
const place = new Map();
const unionNote = new Map();

const link = (map, child, value) => {
  if (!value) return;
  if (!map.has(child)) map.set(child, value);
};

for (const book of [a, b]) {
  for (const u of book.unions || []) {
    const head = u.head;
    const wife = u.wife;
    const headMale = (notes.get(head)?.gender || inferGender(head)) === "m";

    if (wife) {
      const wifeId = ids.get(wife);
      const headId = ids.get(head);
      if (!spouses.has(headId)) spouses.set(headId, []);
      if (!spouses.get(headId).includes(wifeId)) spouses.get(headId).push(wifeId);
      if (!spouses.has(wifeId)) spouses.set(wifeId, []);
      if (!spouses.get(wifeId).includes(headId)) spouses.get(wifeId).push(headId);
    }

    for (const child of u.children || []) {
      if (headMale) {
        link(father, child, ids.get(head));
        link(mother, child, wife ? ids.get(wife) : null);
      } else {
        link(mother, child, ids.get(head));
        link(father, child, wife ? ids.get(wife) : null);
      }
    }

    const where = /Mulango|Mukundoi|Nambi Hills|Lelwak|Cheptiret|Cherire|Mabenes|Kipkenyo/i.exec(u.note || "");
    if (where) for (const child of u.children || []) if (!place.has(child)) place.set(child, where[0]);
    if (u.note) unionNote.set(`${u.page}|${u.head}|${u.wife || ""}`, u.note);
  }
}

/* ── people ──────────────────────────────────────────────────────────────── */

const people = [];
for (const name of order) {
  const meta = notes.get(name) || {};
  const id = ids.get(name);
  const doubtful = meta.doubtful || /\[\?\]/.test(name);
  const clean = name.replace(/\[\?\]/g, "").trim();

  people.push({
    id,
    given: clean,
    family: name === FOUNDER ? SURNAME : "",
    gender: meta.gender || inferGender(clean),
    born: meta.born ?? null,
    died: meta.died ?? null,
    deceased: /\(late\)|\blate\b/i.test(meta.note || "") || meta.died != null ? true : false,
    place: place.get(name) || "",
    clan: "",
    ipinda: "",
    father: father.get(name) || null,
    mother: mother.get(name) || null,
    spouses: spouses.get(id) || [],
    photo: "",
    story: meta.note || "",
    source: meta.page || "",
    ...(doubtful ? { doubtful: true } : {}),
    ...(meta.placeholder ? { placeholder: true } : {}),
  });
}

/* ── who is a root ───────────────────────────────────────────────────────── */

const byId = new Map(people.map((p) => [p.id, p]));

/* a wife has no parents in the book — she hangs off her husband, not off nothing */
const marriedTo = new Map();
for (const p of people) for (const sp of p.spouses) if (!marriedTo.has(p.id)) marriedTo.set(p.id, sp);

const hasParent = (p) => Boolean(p.father || p.mother);
const roots = people
  .filter((p) => !hasParent(p))
  .filter((p) => {
    /* the wife of a household hangs off her husband, even when the husband is himself
       a root because the book never names his father */
    if (p.gender === "f" && marriedTo.has(p.id)) return false;
    return true;
  })
  .map((p) => p.id)
  .filter((id, i, all) => all.indexOf(id) === i);
const strays = roots.filter((id) => id !== ids.get(FOUNDER));

/* ── generation depth, for the console ───────────────────────────────────── */

const depth = new Map();
const kids = new Map();
for (const p of people) {
  for (const parent of [p.father, p.mother]) {
    if (!parent) continue;
    if (!kids.has(parent)) kids.set(parent, []);
    kids.get(parent).push(p.id);
  }
}
const walk = (id, d) => {
  if (depth.has(id) && depth.get(id) <= d) return;
  depth.set(id, d);
  for (const k of kids.get(id) || []) walk(k, d + 1);
};
walk(ids.get(FOUNDER), 1);

/* whoever the blood line did not reach: take the husband's generation, then give the
   remaining heads their own tree */
let moved = true;
while (moved) {
  moved = false;
  for (const p of people) {
    if (depth.has(p.id)) continue;
    const viaSpouse = p.spouses.map((id) => depth.get(id)).filter((d) => d != null);
    if (viaSpouse.length) {
      depth.set(p.id, Math.min(...viaSpouse));
      moved = true;
    }
  }
}
for (const id of strays) if (!depth.has(id)) walk(id, 1);
for (const p of people) if (!depth.has(p.id)) depth.set(p.id, 1);

const gens = {};
for (const p of people) {
  const d = depth.get(p.id) || 0;
  gens[d] = (gens[d] || 0) + 1;
}

/* ── meta ────────────────────────────────────────────────────────────────── */

const RENAMED = {
  "aron-kipngatiuk-mutai": "aron-kipngetich-mutai",
  "kipkoke": "kipkoker",
  "kipsarmai": "kipsarmat",
};

const data = {
  meta: {
    title: "Kapchesaniak Family Lineage",
    subtitle: "Oret ab Kapchesaniak · from Chesaniak Kogo",
    surname: SURNAME,
    home: HOME,
    dialect: "Nandi",
    updated: new Date().toISOString().slice(0, 10),
    isSample: false,
    homePerson: "felix-kipkorir-mutai",
    source: "2026 notebook, pages 1–21 (see records/v2/)",
    noteShort: `From Chesaniak Kogo to the children of today — ${people.length} people read out of the family's 2026 book.`,
    unplaced: strays.map((id) => {
      const p = byId.get(id);
      const wife = p.spouses.map((sid) => byId.get(sid)).find((sp) => sp && sp.gender === "f");
      return {
        name: p.given,
        page: p.source,
        wife: wife ? wife.given : "",
        note: p.story || "The book gives this house but not whose child it is.",
        children: people.filter((c) => c.father === id || c.mother === id).map((c) => c.given),
      };
    }),
    redirects: RENAMED,
  },
  people,
};

const out = path.join(ROOT, "data", "family.json");
fs.writeFileSync(out, JSON.stringify(data, null, 2) + "\n");

console.log(`wrote data/family.json — ${people.length} people`);
console.log("generations:", Object.entries(gens).sort((x, y) => x[0] - y[0]).map(([d, n]) => `G${d}:${n}`).join(" "));
console.log("roots:", roots.length, strays.length ? `(${strays.length} without a parent: ${strays.map((id) => byId.get(id).given).join(", ")})` : "");
const noGender = people.filter((p) => !notes.get(p.given)?.gender).length;
console.log("people whose gender was inferred from the name:", people.length - [...notes.values()].filter((n) => n.gender).length);
