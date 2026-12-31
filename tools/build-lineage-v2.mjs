/*
  Builds data/family.json from the 2026 book — pages 1 to 28.

  This replaces the 2020 reading at the family's instruction ("yes it replaces the old
  one"). The old pages stay in records/raw/ and the old transcript stays in
  records/transcription.md, so nothing is lost: this file is only the newer book.

    node tools/build-lineage-v2.mjs

  Sources, all read page by page in records/v2/reading-*.md:
    records/v2/book-a.json   pages 1–11
    records/v2/book-b.json   pages 12–21
    records/v2/book-c.json   pages 22–28 (the daughters' wing and the grand-children)

  A note on names. The book repeats common ones — Chebet, Chepkoech, Kiprono, Judy —
  under different houses, and they are different people. A person here is therefore
  identified by name *and* parents: a child whose name is already taken by somebody
  with parents of their own becomes a second person of that name rather than being
  folded into the first. The name on the card stays exactly as the book wrote it.
*/
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const read = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), "utf8"));

const books = [
  read("records/v2/book-a.json"),
  read("records/v2/book-b.json"),
  read("records/v2/book-c.json"),
];

const FOUNDER = books[0].founder;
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

const FEMALE =
  /^(chep|cheb|kobot|chero|chele|cheru|chemu|chebi|cheri|chept|kosge|sige|tapk|taps|taba|tala|kibu|salome|mary|alice|emily|dorcas|clara|eliza|angela|esther|grace|martha|julia|rebecca|rose|susan|faith|mercy|gladys|irene|joan|lilian|tecla|viola|margaret|florence|magdalene|ann|chr|veron|jerot|jerop|jept|sila|dina|dinah|judy|prisc|nancy|joyce|hellen|helen|romana|basiliza|mika|agnes|beatrice|caroline|zipora|ruth|hosea|norah|flora|sally|nell|jackline|phila|baula|chilee|josephina|regina|scolastica|esther|juliana|diana|roseline|kilele)/i;

const inferGender = (name) => (FEMALE.test(name) ? "f" : "m");

/* ── people, by key ──────────────────────────────────────────────────────── */

/* key -> { name, gender, note, page, born, died, doubtful, placeholder } */
const registry = new Map();
const order = [];
const byName = new Map(); // display name -> [keys]

function addPerson(name, extra = {}, key = name) {
  const cur = registry.get(key) || { name };
  registry.set(key, { ...cur, ...extra, name });
  if (!order.includes(key)) order.push(key);
  const list = byName.get(name) || [];
  if (!list.includes(key)) list.push(key);
  byName.set(name, list);
  return key;
}

for (const book of books) {
  for (const p of book.people || []) {
    addPerson(p.name, {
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
    if (u.head) addPerson(u.head, { page: u.page });
    if (u.wife) {
      const headGender = registry.get(u.head)?.gender || inferGender(u.head || "");
      addPerson(u.wife, { page: u.page, gender: headGender === "f" ? "m" : "f" });
    }
    for (const c of u.children || []) addPerson(c, { page: u.page });
  }
}
addPerson(FOUNDER, { gender: "f", page: "p01" });

/* a child whose name is already used by somebody who has parents of their own is a
   different person: give them their own key, and keep the name as the book wrote it */
let twinSeq = 0;
const resolveChild = (name) => {
  const candidates = byName.get(name) || [];
  for (const key of candidates) {
    const p = registry.get(key);
    if (!father.has(key) && !mother.has(key)) return key;
  }
  twinSeq += 1;
  return addPerson(name, { page: registry.get(candidates[0])?.page }, `${name}\u0001${twinSeq}`);
};

/* ── ids ─────────────────────────────────────────────────────────────────── */

const ids = new Map();
const taken = new Set();
for (const key of order) {
  const name = registry.get(key).name;
  let id = slug(name);
  if (!id) id = "unnamed";
  let n = 2;
  let candidate = id;
  while (taken.has(candidate)) candidate = `${id}-${n++}`;
  taken.add(candidate);
  ids.set(key, candidate);
}

/* ── relations ───────────────────────────────────────────────────────────── */

const father = new Map();
const mother = new Map();
const spouses = new Map();
const place = new Map();

const link = (map, child, value) => {
  if (!value) return;
  if (!map.has(child)) map.set(child, value);
};

for (const book of books) {
  for (const u of book.unions || []) {
    const headKey = (byName.get(u.head) || [])[0] || addPerson(u.head, {});
    const wifeKey = u.wife ? (byName.get(u.wife) || [])[0] || addPerson(u.wife, {}) : null;
    const headMale = (registry.get(headKey)?.gender || inferGender(u.head || "")) === "m";

    if (wifeKey) {
      const a = ids.get(headKey);
      const b = ids.get(wifeKey);
      if (!spouses.has(a)) spouses.set(a, []);
      if (!spouses.get(a).includes(b)) spouses.get(a).push(b);
      if (!spouses.has(b)) spouses.set(b, []);
      if (!spouses.get(b).includes(a)) spouses.get(b).push(a);
    }

    for (const child of u.children || []) {
      const ck = resolveChild(child);
      if (headMale) {
        link(father, ck, ids.get(headKey));
        link(mother, ck, wifeKey ? ids.get(wifeKey) : null);
      } else {
        link(mother, ck, ids.get(headKey));
        link(father, ck, wifeKey ? ids.get(wifeKey) : null);
      }
      const where = /Mulango|Mukundoi|Nambi Hills|Lelwak|Cheptiret|Cherire|Kipkenyo|Kitale|Kobujoi|Mogoon|Kesses|Kapsabet|Chebrangany|Emdin|Cheptiret/i.exec(u.note || "");
      if (where && !place.has(ck)) place.set(ck, where[0]);
    }
  }
}

/* ── people ──────────────────────────────────────────────────────────────── */

const people = [];
for (const key of order) {
  const meta = registry.get(key) || {};
  const name = meta.name;
  const id = ids.get(key);
  const clean = name.replace(/\[\?\]/g, "").trim();

  people.push({
    id,
    given: clean,
    family: name === FOUNDER ? SURNAME : "",
    gender: meta.gender || inferGender(clean),
    born: meta.born ?? null,
    died: meta.died ?? null,
    deceased: /\(late\)|\blate\b/i.test(meta.note || "") || meta.died != null,
    place: place.get(key) || "",
    clan: "",
    ipinda: "",
    father: father.get(key) || null,
    mother: mother.get(key) || null,
    spouses: spouses.get(id) || [],
    photo: "",
    story: meta.note || "",
    source: meta.page || "",
    ...(meta.doubtful || /\[\?\]/.test(name) ? { doubtful: true } : {}),
    ...(meta.placeholder ? { placeholder: true } : {}),
  });
}

/* ── who is a root ───────────────────────────────────────────────────────── */

const byId = new Map(people.map((p) => [p.id, p]));
const marriedTo = new Map();
for (const p of people) for (const sp of p.spouses) if (!marriedTo.has(p.id)) marriedTo.set(p.id, sp);

const hasParent = (p) => Boolean(p.father || p.mother);
const roots = people
  .filter((p) => !hasParent(p))
  .filter((p) => {
    /* a husband who married into the family hangs off his wife's line, and a wife off
       her husband's — neither is a root of their own */
    const sp = marriedTo.get(p.id);
    return !(sp && hasParent(byId.get(sp) || {}));
  })
  .map((p) => p.id)
  .filter((id, i, all) => all.indexOf(id) === i);
const founderId = ids.get(FOUNDER);
const strays = roots.filter((id) => id !== founderId);

/* ── generation depth ────────────────────────────────────────────────────── */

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
walk(founderId, 1);

/* a married-in husband or wife takes the generation of the partner who carries the line */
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
for (const id of roots) if (!depth.has(id)) walk(id, 1);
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
  "clara-tarus": "clara-tanui",
  "jacinta-chogo": "jacinta-chuge",
  "alice-chephirony": "alice-chepketer",
  "georgina-chepkiorit": "georgina-chepkorir",
  "ritha-chumo": "ritha-tapkeron-chumo",
  "catherine-setienei": "catherina-senge-sitienei",
  "reuben-chelegui": "reuben-cheluguy",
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
    source: "2026 notebook, pages 1–28 (see records/v2/)",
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
console.log(
  "generations:",
  Object.entries(gens)
    .sort((x, y) => x[0] - y[0])
    .map(([d, n]) => `G${d}:${n}`)
    .join(" ")
);
console.log("roots:", roots.length, strays.length ? `(${strays.length} without a parent)` : "");
const dupes = [...byName.entries()].filter(([, list]) => list.length > 1);
console.log("names carried by more than one person:", dupes.length);
