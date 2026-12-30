/**
 * app.js — the interface around the lineage engine.
 */
import { buildModel, layout, relationTo, defaultHome, GEOM } from "./lineage.js";
import { DIALECTS, KIN, GLOSSARY, NAME_ROOTS, term, explainName, namePattern } from "./lexicon.js";

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const TOKEN_STORE = "kapchesaniak-edit-token";
const STORE = "kapchesaniak.lineage.v2";
/* the last tree that arrived over the network — used only to paint the second
   and later visits instantly while the real one is re-checked. Kept apart from
   STORE, which holds the family's own unsaved edits and must never be confused
   with a cache. */
const CACHE = "kapchesaniak.data-cache.v1";

const GEN_INK = ["#12362a", "#1f4d3a", "#3f6a52", "#6f8f7c", "#8c5a1e", "#b8794f", "#8c3d24", "#5f5340"];

const state = {
  data: null,
  model: null,
  out: null,
  relations: new Map(),
  dialect: "Nandi",
  kal: true,
  homeId: null,
  selectedId: null,
  spotlight: false,
  dataSource: "",
  localCopyWaiting: false,
  localCopyIgnored: 0,
  localExtras: [],
  fromCache: false,
  mode: "map",
  treeFolded: new Set(),
  treeDefaultDone: false,
  chartScrolled: false,
  published: false,
  collapsed: new Set(),
  editing: false,
  view: { x: 0, y: 0, k: 1 },
  glossaryTab: "kin",
  photoTarget: null,
};

/* ─────────────────────────────────────────────────────────── utilities */

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const initials = (p) =>
  String(p.given || "?")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");

const yearsOf = (p) => {
  if (!p.born && !p.died) return "";
  if (!p.died) return `b. ${p.born || "?"}`;
  if (!p.born) return `d. ${p.died}`;
  return `${p.born}–${p.died}`;
};

/** "feb p13" / "mar p1" -> the photograph of that page in records/raw. */
function pageImage(source) {
  if (!source) return "";
  const [month, page] = source.split(/\s+/);
  const prefix = month === "mar" ? "mar" : "feb";
  if (prefix === "feb" && (page === "p8" || page === "p9")) return "records/raw/feb-p08-09.jpg";
  if (/^p[\d-]+$/.test(page)) {
    const num = page.slice(1).split("-").map((n) => n.padStart(2, "0")).join("-");
    return `records/raw/${prefix}-p${num}.jpg`;
  }
  return "";
}

/** "feb p13" -> "Feb p13", for reading. */
const pageLabel = (source) => source.replace(/^(feb|mar)\b/i, (m) => (m.toLowerCase() === "feb" ? "Feb" : "Mar"));

const ageOf = (p) => (p.born && p.died ? p.died - p.born : p.born && !p.died ? new Date().getFullYear() - p.born : null);

const byId = (id) => state.model?.byId.get(id);

const avatarHTML = (p, cls = "avatar") =>
  p.photo
    ? `<span class="${cls}"><img src="${esc(p.photo)}" alt="" loading="lazy" onerror="this.remove()" /></span>`
    : `<span class="${cls}">${esc(initials(p))}</span>`;

function toast(msg, ms = 2600) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("is-on");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove("is-on"), ms);
}

function download(text, filename, type) {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/* ──────────────────────────────────────────────────────── data loading */

/**
 * Where the tree comes from, in order of authority:
 *   1. the database  (/api/family → Turso)   — what the family published
 *   2. the file      (data/family.json)      — what is committed to the repo
 *   3. this browser  (localStorage)          — only as an offline rescue copy
 *
 * The browser copy used to be tried before the file. One stray "Add the first
 * ancestor" click was then saved, re-loaded on every visit, and veiled the real
 * 482-person tree behind an "empty tree" panel. The published tree now always
 * wins; anything saved here is kept, but only offered back by hand
 * (More → "Use this browser's copy").
 */
const FILE_TIMEOUT = 15000;

/* A stalled request used to leave the page sitting on an empty canvas with no
   explanation. Every read is now time-boxed and the header says what is
   happening, in seconds, so a slow line looks slow instead of looking broken. */
function setBootStatus(text) {
  const el = $("#boot-status");
  if (el) el.textContent = text;
}

function fetchJSON(url, { ms = FILE_TIMEOUT, cache = "default" } = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  return fetch(url, { cache, signal: ctrl.signal })
    .then((res) => (res.ok ? res.json() : null))
    .catch(() => null)
    .finally(() => clearTimeout(timer));
}

async function loadData() {
  let stored = null;
  try {
    stored = JSON.parse(localStorage.getItem(STORE) || "null");
  } catch {
    /* ignore a corrupt local copy */
  }
  const storedCount = stored && Array.isArray(stored.people) ? stored.people.length : 0;

  /* One round trip, not two. The live API and the committed file are asked at
     the same moment; on a static host (github.io, Pages, any plain http
     server) there is simply no api/ to answer, and that 404 used to cost a
     full round trip before the real file was even requested. The file is
     fetched with the ordinary HTTP cache — "no-store" here forced every single
     visit to re-download the whole 212 KB tree, which is the real reason the
     second visit was as slow as the first. */
  const api = fetchJSON("api/family", { ms: 8000, cache: "no-store" });
  const file = fetchJSON("data/family.json", { cache: "default" });

  setBootStatus("Reading the notebook …");

  /* Pages serves assets with a ten-minute cache, so a visit ten minutes later
     paid the full download again. With the last tree kept aside, the second
     and later visits draw the whole tree immediately and only re-check it in
     the background. Never used when this browser holds unsaved edits. */
  if (!storedCount) {
    try {
      const cachedRaw = localStorage.getItem(CACHE);
      const cached = cachedRaw ? JSON.parse(cachedRaw) : null;
      if (cached && Array.isArray(cached.people) && cached.people.length) {
        state.data = cached;
        state.dataSource = "this browser (checking for a newer tree …)";
        state.persisted = false;
        state.fromCache = true;
        return;
      }
    } catch {
      /* a corrupt cache is simply ignored */
    }
  }

  const live = await api;
  if (live && Array.isArray(live.people) && live.people.length) {
    state.data = live;
    state.dataSource = "live/database";
    state.localCopyWaiting = Boolean(localStorage.getItem(STORE));
    state.persisted = false;
    return;
  }

  const committed = await file;
  if (committed && Array.isArray(committed.people) && committed.people.length) {
    state.data = committed;
    state.dataSource = "the committed file";
    state.persisted = false;
    if (storedCount) {
      state.localCopyIgnored = storedCount;
      /* name what is only in this browser — "which one?" is the first
         question anyone asks when nothing is shown */
      const liveIds = new Set(committed.people.map((p) => p.id));
      state.localExtras = (stored.people || [])
        .filter((p) => p && p.id && !liveIds.has(p.id))
        .map((p) => `${p.given}${p.family ? " " + p.family : ""}`);
    }
    try {
      localStorage.setItem(CACHE, JSON.stringify(committed));
    } catch {
      /* over quota, private mode — the tree still works without a cache */
    }
    return;
  }

  if (storedCount) {
    state.data = stored;
    state.dataSource = "this browser (offline copy)";
    state.persisted = true;
    return;
  }
  throw new Error("the notebook data did not arrive — the connection either timed out or was cut off");
}

/* Runs after a cached tree has been drawn. Compares the freshly fetched text
   with what was painted and redraws only when the published tree really moved. */
async function quietRefresh() {
  if (localStorage.getItem(STORE)) return; /* someone has edits here — do not touch them */
  const fresh = await fetchJSON("data/family.json", { cache: "default" });
  if (!fresh || !Array.isArray(fresh.people) || !fresh.people.length) return;
  const freshRaw = JSON.stringify(fresh);
  let cachedRaw = null;
  try {
    cachedRaw = localStorage.getItem(CACHE);
  } catch {
    /* ignore */
  }
  if (freshRaw === cachedRaw) {
    /* same tree — no redraw, but stop claiming we are still checking */
    state.dataSource = "this browser and the committed file (identical)";
    state.fromCache = false;
    renderAbout();
    return;
  }
  try {
    localStorage.setItem(CACHE, freshRaw);
  } catch {
    /* ignore */
  }
  const keepId = state.selectedId;
  const keepView = { ...state.view };
  state.data = fresh;
  state.dataSource = "the committed file";
  state.fromCache = false;
  build();
  renderHeader();
  if (keepId && state.model.byId.has(keepId)) select(keepId, { hash: false, spotlight: false });
  state.view = keepView;
  applyView();
  toast("The published tree was refreshed in this browser.", 4000);
}

function persist() {
  try {
    localStorage.setItem(STORE, JSON.stringify(state.data));
    state.persisted = true;
  } catch {
    toast("Could not save locally — the browser storage is full. Export your JSON to keep the work.", 5200);
  }
}

/* ──────────────────────────────────────────────────────────── building */

function build({ keepView = false } = {}) {
  state.model = buildModel(state.data, { collapsed: state.collapsed });
  state.out = layout(state.model);
  if (!state.homeId || !state.model.byId.has(state.homeId)) state.homeId = defaultHome(state.model);
  state.relations = new Map();
  for (const p of state.model.people) state.relations.set(p.id, relationTo(p.id, state.homeId, state.model));
  renderStage();
  renderHeader();
  applySelection();
  if (state.mode === "houses") renderHouses();
  if (state.mode === "tree") renderTree();
  if (!keepView) fitView();
  if (state.selectedId && state.model.byId.has(state.selectedId)) renderDrawer();
  else closeDrawer();
}

function renderHeader() {
  const meta = state.data.meta || {};
  const s = state.model.stats;
  $("#meta-title").textContent = meta.title || "Family Lineage";
  $("#meta-subtitle").textContent = meta.subtitle || (meta.surname ? `Oret ab ${meta.surname}` : "Kalenjin lineage");
  $("#banner-note").innerHTML = meta.noteShort
    ? `<span class="dot"></span>${esc(meta.noteShort)}`
    : `<span class="dot"></span>${s.generations} generations${s.firstBorn ? ` · ${s.firstBorn}–${s.lastBorn}` : ""}`;

  /* a genealogy from a 2020 notebook cannot claim who is alive today, so the
     fourth slot counts what the book actually records instead */
  const pages = new Set(state.model.people.map((p) => p.source).filter(Boolean));
  const pageCount = pages.size + (pages.has("p02-03") ? 1 : 0); // that spread holds two pages
  const wordCount = GLOSSARY.length + Object.keys(KIN).length;
  const stats = [
    [s.people, "people"],
    [s.generations, "generations"],
    [wordCount, "Kalenjin words"],
    [pageCount, "notebook pages"],
  ];
  $("#banner-stats").innerHTML = stats
    .map(([v, k]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`)
    .join("");

  $("#empty-state").hidden = state.model.people.length > 0;
  document.title = `${meta.title || "Family Lineage"}${meta.surname ? " · " + meta.surname : ""}`;
}

/* ──────────────────────────────────────────────────────────── houses
   The canvas lays a generation out as one row: 336 cousins side by side is
   ~85,000px. Readable on a projector it is not, and there is nothing to
   scroll on a cheap phone. This view answers "who are this man's children?"
   in one block, blocks flow in a grid, and the whole tree is one long page. */

/* v2: the keyboard changed shape, so a preference stored against the old
   two-view switch must not keep someone stuck on Houses */
const MODE_STORE = "kapchesaniak.mode.v3";

/* the build this script belongs to; compared against the meta tag in the page
   so a half-cached deploy can say so instead of drawing nothing */
const APP_VERSION = "20261230-1213";

function genWord(g) {
  return `G${g + 1}`;
}

/** One head per couple: prefer the partner who is in the bloodline. */
function isHead(p, model) {
  const kids = model.childrenOf.get(p.id) || [];
  if (!kids.length) return false;
  const spouses = (p.spouses || []).map((id) => model.byId.get(id)).filter(Boolean);
  for (const sp of spouses) {
    const spKids = model.childrenOf.get(sp.id) || [];
    if (!spKids.length) continue;
    const mine = !!(p.father || p.mother);
    const theirs = !!(sp.father || sp.mother);
    if (theirs && !mine) return false;               /* the bloodline partner hosts the block */
    if (mine === theirs && sp.gender === "m" && p.gender !== "m") return false;
    if (mine === theirs && sp.gender === p.gender && sp.id < p.id) return false;
  }
  return true;
}

function housesModel() {
  /* deliberately NOT state.model: that one is folded, and folded people have
     no generation yet — which silently dropped 43 households off this page */
  const model = buildModel(state.data);
  const maxGen = Math.max(...[...model.generationOf.values()]);
  const bands = [];
  for (let g = 0; g <= maxGen; g++) bands.push({ gen: g, heads: [], loose: [] });

  const placed = new Set();
  for (const p of model.people) {
    const g = model.generationOf.get(p.id);
    if (g === undefined) continue;
    if (isHead(p, model)) {
      bands[g].heads.push(p);
      placed.add(p.id);
    }
  }
  /* anyone with no children of their own and no parents in the book would
     otherwise appear nowhere, so park them in their own generation band.
     A wife is not one of them: she is drawn as a chip inside her husband's
     house, and counting her here listed mothers as "no children recorded". */
  for (const p of model.people) {
    const g = model.generationOf.get(p.id);
    if (g === undefined || placed.has(p.id)) continue;
    if (p.father || p.mother) continue;              /* shown as a child of their house */
    if ((model.childrenOf.get(p.id) || []).length) continue;      /* she is a mother — her house has the children */
    if ((p.spouses || []).some((id) => model.byId.has(id))) continue; /* a spouse sits inside the other's house */
    bands[g].loose.push(p);
    placed.add(p.id);
  }
  for (const b of bands) {
    b.heads.sort((a, z) => (a.born || 9999) - (z.born || 9999) || a.given.localeCompare(z.given));
  }
  return { model, bands, maxGen };
}

function kidChip(p) {
  const cls = ["kid", p.died || p.deceased ? "is-dead" : "", p.placeholder ? "is-placeholder" : ""]
    .filter(Boolean)
    .join(" ");
  const label = `${p.given}${p.family && p.family !== state.data.meta?.surname ? " " + p.family : ""}`;
  return `<button type="button" class="${cls}" data-id="${esc(p.id)}" title="${esc(p.source ? "notebook " + p.source : "no page cited")}">
    <span class="dot"></span>${esc(label)}${p.provisional ? " [?]" : ""}</button>`;
}

function houseBlock(p, model) {
  const gen = model.generationOf.get(p.id) ?? 0;
  /* childrenOf holds person objects, not ids */
  const kids = (model.childrenOf.get(p.id) || []).filter((c, i, a) => a.findIndex((q) => q.id === c.id) === i);
  const spouses = (p.spouses || []).map((id) => model.byId.get(id)).filter(Boolean);
  const line = state.relations.get(p.id)?.key;

  const cls = [
    "house",
    p.id === state.selectedId ? "is-selected" : "",
    p.id === state.homeId ? "is-home" : "",
    line && !["self"].includes(line) ? "is-line" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return `<article class="${cls}" data-head="${esc(p.id)}">
    <div class="house-head">
      <button type="button" class="house-name" data-id="${esc(p.id)}">
        <b>${esc(p.given)}${p.family ? " " + esc(p.family) : ""}${p.provisional ? " [?]" : ""}</b>
        <small>${genWord(gen)}${p.born ? " · b. " + p.born : ""}${p.source ? " · " + esc(p.source) : ""}</small>
      </button>
      <span class="house-count">${kids.length}</span>
    </div>
    ${spouses.length ? `<p class="house-spouses"><span class="house-with">${p.gender === "f" ? "with her husband" : "with"}</span>${spouses.map((sp) => `<button type="button" class="kid" data-id="${esc(sp.id)}"><span class="dot"></span>${esc(sp.given)}</button>`).join(" ") || ""}</p>` : ""}
    ${kids.length ? `<div class="house-kids">${kids.map(kidChip).join("")}</div>` : ""}
  </article>`;
}

function renderHouses() {
  const box = $("#houses-inner");
  if (!box || !state.model) return;
  const { model, bands, maxGen } = housesModel();

  const jump = bands
    .map((b) => {
      const n = model.people.filter((p) => model.generationOf.get(p.id) === b.gen).length;
      return `<button type="button" data-goto-gen="${b.gen}">${genWord(b.gen)} · ${n}</button>`;
    })
    .join("");

  const body = bands
    .map((b) => {
      const heads = b.heads.length ? `<div class="house-grid">${b.heads.map((p) => houseBlock(p, model)).join("")}</div>` : "";
      const loose = b.loose.length
        ? `<div class="house"><div class="house-head"><div class="house-name"><b>No children recorded</b><small>${b.loose.length} ${b.loose.length === 1 ? "person" : "people"} at this depth</small></div></div>
           <div class="house-kids">${b.loose.map(kidChip).join("")}</div></div>`
        : "";
      const total = model.people.filter((p) => model.generationOf.get(p.id) === b.gen).length;
      return `<div class="gen-band" id="gen-${b.gen}"><b>${genWord(b.gen)}</b>
        <span>${total} people · ${b.heads.length} ${b.heads.length === 1 ? "house" : "houses"}</span></div>
        ${heads}${loose}`;
    })
    .join("");

  box.innerHTML = `<div class="gen-jump">${jump}</div>${body}`;
}

/** scrollIntoView is not everywhere (and not in every test harness) */
function scrollToEl(el, opts) {
  try {
    el?.scrollIntoView?.(opts);
  } catch {
    /* no scrolling support — the person is still selected */
  }
}

function revealInHouses(id) {
  scrollToEl($(`#houses [data-id="${id}"]`), { block: "center", behavior: "smooth" });
}

const MODES = ["tree", "houses", "map"];
const TREE_FOLD_DEPTH = 3; /* fold from G4 down, open a house to read it */

function setMode(mode, { persist = true } = {}) {
  state.mode = MODES.includes(mode) ? mode : "map";
  const isTree = state.mode === "tree";
  const isHouses = state.mode === "houses";
  $("#app").classList.toggle("is-tree", isTree);
  $("#app").classList.toggle("is-houses", isHouses);
  $("#tree").hidden = !isTree;
  $("#houses").hidden = !isHouses;
  for (const m of MODES) {
    const btn = $("#mode-" + m);
    if (!btn) continue;
    btn.classList.toggle("is-on", state.mode === m);
    btn.setAttribute("aria-pressed", String(state.mode === m));
  }
  if (persist) {
    try {
      localStorage.setItem(MODE_STORE, state.mode);
    } catch {
      /* private mode — the view still works */
    }
  }
  if (isTree) renderTree();
  if (isHouses) renderHouses();
}

/* ──────────────────────────────────────────────────────────── the tree
   An indented descendant chart: nested boxes with a left rule make the
   trunk. Every person appears exactly once — as a child of the parent the
   book files them under, or as a founder if the book records no parents. */

function treeData() {
  const model = buildModel(state.data);
  const kids = new Map();
  const keyParent = (p) =>
    p.father && model.byId.has(p.father) ? p.father : p.mother && model.byId.has(p.mother) ? p.mother : null;

  for (const p of model.people) {
    const k = keyParent(p);
    if (!k) continue;
    if (!kids.has(k)) kids.set(k, []);
    kids.get(k).push(p);
  }
  const byBirthThenName = (a, z) =>
    (a.born || 9999) - (z.born || 9999) || String(a.given).localeCompare(String(z.given));
  for (const list of kids.values()) list.sort(byBirthThenName);

  /* someone who married in and has no parents of their own is shown as a
     spouse chip on their partner's row, not as a separate trunk */
  const marriedIn = (p) => !keyParent(p) && (p.spouses || []).some((sid) => (kids.get(sid) || []).length);

  /* the founding line first, then by weight of family, so the page always
     opens on the ancestress rather than on whoever happens to sort first */
  const weight = new Map();
  const weigh = (p) => {
    if (weight.has(p.id)) return weight.get(p.id);
    weight.set(p.id, 0);
    const n = 1 + (kids.get(p.id) || []).reduce((a, c) => a + weigh(c), 0);
    weight.set(p.id, n);
    return n;
  };
  const roots = model.people
    .filter((p) => !keyParent(p) && !marriedIn(p))
    .sort((a, z) => weigh(z) - weigh(a) || byBirthThenName(a, z));
  return { model, kids, roots, marriedIn };
}

function applyDefaultFold({ model, kids, roots }) {
  if (state.treeDefaultDone) return;
  state.treeDefaultDone = true;
  const walk = (p, depth) => {
    const children = kids.get(p.id) || [];
    if (children.length && depth >= TREE_FOLD_DEPTH) state.treeFolded.add(p.id);
    for (const c of children) walk(c, depth + 1);
  };
  for (const r of roots) walk(r, 0);
}

/* geometry of the chart: one column per generation, one slot per person */
const CHART = { boxW: 176, boxH: 58, colW: 218, rowH: 64, headH: 34, padTop: 40 };

function boxMeta(p, model, marriedIn) {
  const gen = model.generationOf.get(p.id);
  const bits = [];
  if (gen !== undefined) bits.push(`G${gen + 1}`);
  if (p.born) bits.push(`b. ${p.born}`);
  if (p.died) bits.push(`d. ${p.died}`);
  else if (p.deceased) bits.push("late");
  if (p.source) bits.push(p.source);
  const spouses = (p.spouses || []).map((id) => model.byId.get(id)).filter(Boolean).filter(marriedIn);
  const sp = spouses.length ? `⚭ ${spouses.map((x) => x.given).join(", ")} · ` : "";
  return `${sp}${bits.join(" · ")}`;
}

function renderTree() {
  const host = $("#chart-boxes");
  const svg = $("#chart-links");
  const head = $("#chart-head");
  const chart = $("#chart");
  if (!host || !chart || !state.model) return;

  const tree = treeData();
  applyDefaultFold(tree);
  const { model, kids, roots, marriedIn } = tree;

  const boxes = [];
  const links = [];
  let slot = 0;
  let maxDepth = 0;

  /* only a person with nothing shown below them takes a fresh row. A parent
     is then centred exactly on its children, which closes the holes a
     slot-per-person layout leaves in a fan-out this wide. */
  const walk = (p, depth) => {
    if (depth > maxDepth) maxDepth = depth;
    const children = kids.get(p.id) || [];
    const folded = state.treeFolded.has(p.id);
    const shown = folded ? [] : children.map((c) => walk(c, depth + 1));
    const y = shown.length ? (shown[0].y + shown[shown.length - 1].y) / 2 : CHART.rowH * slot++;
    const node = { p, depth, y, children, folded, kids: shown };
    boxes.push(node);
    for (const c of shown) links.push([node, c]);
    return node;
  };
  for (const r of roots) walk(r, 0);

  const width = (maxDepth + 1) * CHART.colW;
  const height = CHART.padTop + slot * CHART.rowH + CHART.boxH + 20;
  const px = (n) => n.depth * CHART.colW;
  const py = (n) => CHART.padTop + n.y;

  chart.style.width = width + "px";
  chart.style.height = height + "px";
  chart.style.paddingTop = "0px";

  /* connectors: out of the parent's right edge, elbow, into the child's left */
  svg.setAttribute("width", String(width));
  svg.setAttribute("height", String(height));
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  svg.style.width = width + "px";
  svg.style.height = height + "px";
  svg.innerHTML = links
    .map(([a, b]) => {
      const ax = px(a) + CHART.boxW;
      const ay = py(a) + CHART.boxH / 2;
      const bx = px(b);
      const by = py(b) + CHART.boxH / 2;
      const mid = ax + (bx - ax) / 2;
      return `<path d="M${ax} ${ay} H${mid} V${by} H${bx}" data-a="${esc(a.p.id)}" data-b="${esc(b.p.id)}" />`;
    })
    .join("");

  /* generation headers, one per column */
  const perGen = new Map();
  for (const p of model.people) {
    const g = model.generationOf.get(p.id);
    if (g === undefined) continue;
    perGen.set(g, (perGen.get(g) || 0) + 1);
  }
  head.innerHTML = [...perGen.keys()]
    .sort((a, b) => a - b)
    .map((g) => `<span style="left:${g * CHART.colW}px"><b>G${g + 1}</b> · ${perGen.get(g)} people</span>`)
    .join("");

  host.innerHTML = boxes
    .map((n) => {
      const p = n.p;
      const cls = [
        "cbox",
        p.id === state.selectedId ? "is-selected" : "",
        p.id === state.homeId ? "is-home" : "",
        p.died || p.deceased ? "is-dead" : "",
        p.provisional ? "is-provisional" : "",
      ]
        .filter(Boolean)
        .join(" ");
      const badge = n.children.length
        ? `<button type="button" class="fold ${n.folded ? "" : "is-open"}" data-fold="${esc(p.id)}" aria-label="${
            n.folded ? "Open" : "Close"
          } ${esc(p.given)}'s house" aria-expanded="${!n.folded}">${n.folded ? n.children.length : "−"}</button>`
        : "";
      return `<div class="${cls}" role="button" tabindex="0" data-id="${esc(p.id)}"
        style="left:${px(n)}px;top:${py(n)}px"
        title="${esc(p.given)}${p.family ? " " + esc(p.family) : ""}${p.source ? " · " + esc(p.source) : ""}">
        <span class="nm">${esc(p.given)}${p.family ? " " + esc(p.family) : ""}</span>
        <span class="mt">${esc(boxMeta(p, model, marriedIn))}</span>
        ${badge}
      </div>`;
    })
    .join("");

  /* the founder sits at the vertical middle of her own descendants, so open
     the page on her rather than on whichever box sorts to the top */
  if (!state.chartScrolled && roots.length) {
    state.chartScrolled = true;
    const first = boxes.find((n) => n.p.id === roots[0].id);
    const scroller = $("#tree");
    if (first && scroller) {
      scroller.scrollTop = Math.max(0, CHART.padTop + first.y - scroller.clientHeight / 2 + 60);
    }
  }
}

function revealInTree(id) {
  scrollToEl($(`#chart-boxes [data-id="${id}"]`), { block: "center", inline: "center", behavior: "smooth" });
}

function foldTree(id) {
  if (state.treeFolded.has(id)) state.treeFolded.delete(id);
  else state.treeFolded.add(id);
  renderTree();
  applySelection();
  const el = $(`#chart-boxes [data-id="${id}"]`);
  scrollToEl(el, { block: "center", inline: "center" });
}

/* ────────────────────────────────────────────────────────────── canvas */

function renderStage() {
  const stage = $("#stage");
  const { cards, edges, width, height, nodes } = state.out;
  stage.style.width = width + "px";
  stage.style.height = height + "px";

  const paths = edges
    .map((e) => {
      const cls = ["edge", e.kind].filter(Boolean).join(" ");
      return `<path class="${cls}" d="${e.d}" data-a="${esc(e.a || "")}" data-b="${esc(e.b || "")}" />`;
    })
    .join("");

  /* brass knuckles where a line turns, and a knot at the middle of a marriage.
     Printed family charts have always had these; they are what stops a web of
     1.5px lines from looking like a wireframe. */
  const seg = (d) => {
    const m = /^M\s*(-?[\d.]+)\s+(-?[\d.]+)\s*L\s*(-?[\d.]+)\s+(-?[\d.]+)/.exec(d || "");
    return m ? [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4])] : null;
  };
  const knuckles = new Map();
  const knots = [];
  for (const e of edges) {
    const g = seg(e.d);
    if (!g) continue;
    const [x1, y1, x2, y2] = g;
    if (e.kind === "drop") knuckles.set(`${x2 | 0},${y2 | 0}`, [x2, y2]);
    else if (e.kind === "sib") knuckles.set(`${x1 | 0},${y1 | 0}`, [x1, y1]);
    else if (e.kind === "union" && Math.abs(y1 - y2) < 0.5 && Math.abs(x1 - x2) > 24) {
      knots.push([(x1 + x2) / 2, y1]);
    }
  }
  const ornaments = `${[...knuckles.values()]
    .map(([x, y]) => `<circle class="joint" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.3" />`)
    .join("")}${knots
    .map(([x, y]) => `<circle class="knot" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.2" />`)
    .join("")}`;

  const depths = [...new Set(nodes.map((n) => n.depth))].sort((a, b) => a - b);
  const labels = depths
    .map((d) => {
      const row = cards.filter((c) => c.depth === d);
      const born = row.map((c) => c.person.born).filter(Number.isFinite);
      const span = born.length ? `${Math.min(...born)}–${Math.max(...born)}` : "";
      return `<div class="gen-label" style="top:${GEOM.pad + d * GEOM.rowPitch + GEOM.cardH / 2}px">
        <b>G${d + 1}</b><span>${esc(span)}</span>
      </div>`;
    })
    .join("");

  /* a soft band behind every generation: the canvas stops being a field of
     floating cards and starts reading as layers of a family */
  const bands = depths
    .map(
      (d) =>
        `<div class="gen-band-canvas ${d % 2 ? "is-odd" : "is-even"}" style="top:${
          GEOM.pad + d * GEOM.rowPitch - 18
        }px;height:${GEOM.cardH + 36}px"></div>`,
    )
    .join("");

  stage.innerHTML = `${bands}<svg class="links" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" aria-hidden="true">${paths}${ornaments}</svg>${labels}${cards
    .map(cardHTML)
    .join("")}`;
}

function cardHTML(c) {
  const p = c.person;
  const rel = state.relations.get(p.id);
  const chip = state.kal ? kinChip(p, rel) : null;
  const accent = GEN_INK[c.depth % GEN_INK.length];
  const sub = p.place || "";
  const dead = p.died || p.deceased;
  const cls = [
    "card",
    dead ? "is-dead" : "",
    p.placeholder ? "is-placeholder" : "",
    p.provisional ? "is-provisional" : "",
    p.id === state.homeId ? "is-home" : "",
  ]
    .filter(Boolean)
    .join(" ");
  const branch = state.model.collapsedInfo.get(p.id);
  const toggle = branch?.collapsed
    ? `<button class="card-toggle" type="button" data-toggle="${esc(p.id)}" data-open="true" title="Show this branch (${branch.hidden} people)">+${branch.hidden}</button>`
    : branch?.children
      ? `<button class="card-toggle" type="button" data-toggle="${esc(p.id)}" data-open="false" title="Fold this branch away">−</button>`
      : "";
  return `<div role="button" tabindex="0" class="${cls}" data-id="${esc(p.id)}" style="left:${c.x}px;top:${c.y}px;width:${c.w}px;height:${c.h}px;--accent:${accent}"
      aria-label="${esc(p.given)} ${esc(p.family || "")}, ${esc(yearsOf(p) || "dates unknown")}">
    <span class="card-body">
      ${avatarHTML(p)}
      <span class="c-lines">
        <span class="c-name">${esc(p.given)}</span>
        ${sub ? `<span class="c-sub">${esc(sub)}</span>` : ""}
      </span>
    </span>
    <span class="c-foot">
      <span class="years">${esc(yearsOf(p))}</span>
      ${p.provisional ? `<span class="tag-provisional" title="Placed by inference — the notebook does not state this link">?</span>` : ""}
      ${
        chip
          ? `<span class="kin-chip" title="${esc(chip.en)} — ${esc(chip.literal || "")}">${esc(chip.word)}</span>`
          : p.clan
            ? `<span class="tag-clan">${esc(p.clan)}</span>`
            : ""
      }
    </span>
    ${toggle}
  </div>`;
}

/* ─────────────────────────────────────────── Kalenjin relationship chip */

function isSiblingOf(a, otherId) {
  const b = byId(otherId);
  if (!a || !b) return false;
  return (a.father && a.father === b.father) || (a.mother && a.mother === b.mother);
}

function kinChip(person, rel) {
  if (!rel) return null;
  const home = byId(state.homeId);
  let key = rel.key;

  if (key === "self") return null;
  if (key === "uncleAunt") {
    if (person.gender === "m" && home && isSiblingOf(person, home.mother)) key = "uncleMotherBrother";
    else if (person.gender === "f" && home && isSiblingOf(person, home.father)) key = "auntFatherSister";
    else return null;
  }
  if (key === "sibling") {
    if (person.gender === "f") key = "sisterToBrother";
    else return null;
  }
  if (key === "wife" || key === "husband") {
    if (person.id !== home?.id) return null; // only the home person's own spouse
  }
  const k = KIN[key];
  if (!k) return null;
  const full = term(key, state.dialect);
  if (!full) return null;
  return { word: full.split("/")[0].trim(), full, en: k.en, literal: k.literal };
}

/* ──────────────────────────────────────────────────── viewport / zoom */

const viewport = $("#viewport");

function applyView() {
  const { x, y, k } = state.view;
  const stage = $("#stage");
  stage.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${k})`;
  $("#zoom-readout").textContent = Math.round(k * 100) + "%";
  /* read from the far side: a face and a place are noise at 50%, a name is not */
  stage.classList.toggle("is-far", k < 0.62);
  stage.classList.toggle("is-huge", k >= 1.35);
}

function fitView(padding = 56) {
  /* in houses mode the canvas is display:none — measuring it would store a
     nonsense pan and the first switch to Map would open on nothing */
  if (!viewport.getBoundingClientRect().width) return;
  if (!state.out) return;
  const r = viewport.getBoundingClientRect();
  if (!r.width) return;
  const k = Math.min((r.width - padding) / state.out.width, (r.height - padding) / state.out.height, 1);
  state.view.k = Math.max(0.06, k);
  state.view.x = (r.width - state.out.width * state.view.k) / 2;
  state.view.y = (r.height - state.out.height * state.view.k) / 2;
  applyView();
}

function zoomAt(clientX, clientY, factor) {
  const r = viewport.getBoundingClientRect();
  const px = clientX - r.left;
  const py = clientY - r.top;
  const k2 = Math.min(2.6, Math.max(0.06, state.view.k * factor));
  const ratio = k2 / state.view.k;
  state.view.x = px - (px - state.view.x) * ratio;
  state.view.y = py - (py - state.view.y) * ratio;
  state.view.k = k2;
  applyView();
}

function focusCard(id, minK = 0.9) {
  const card = state.out.cards.find((c) => c.id === id);
  if (!card) return;
  const r = viewport.getBoundingClientRect();
  state.view.k = Math.max(state.view.k, minK);
  state.view.x = r.width / 2 - (card.x + card.w / 2) * state.view.k;
  state.view.y = r.height / 2 - (card.y + card.h / 2) * state.view.k;
  applyView();
}

let drag = null;
viewport.addEventListener("pointerdown", (e) => {
  if (e.button !== 0 && e.pointerType === "mouse") return;
  /* a press on the canvas is a pan, not the start of a text selection */
  if (e.pointerType === "mouse") e.preventDefault();
  drag = { x: e.clientX, y: e.clientY, vx: state.view.x, vy: state.view.y, moved: false, target: e.target };
  try {
    viewport.setPointerCapture?.(e.pointerId);
  } catch {
    /* a synthetic or already-released pointer — safe to ignore */
  }
});
viewport.addEventListener("pointermove", (e) => {
  if (!drag) return;
  const dx = e.clientX - drag.x;
  const dy = e.clientY - drag.y;
  if (!drag.moved && Math.hypot(dx, dy) > 4) {
    drag.moved = true;
    viewport.classList.add("is-panning");
    /* and drop anything the browser had already highlighted */
    document.getSelection()?.removeAllRanges();
  }
  if (drag.moved) {
    state.view.x = drag.vx + dx;
    state.view.y = drag.vy + dy;
    applyView();
  }
});
viewport.addEventListener("pointerup", (e) => {
  if (!drag) return;
  const d = drag;
  drag = null;
  viewport.classList.remove("is-panning");
  if (d.moved) return;
  const toggle = d.target.closest?.(".card-toggle");
  if (toggle) return toggleBranch(toggle.dataset.toggle, toggle);
  const card = d.target.closest?.(".card");
  if (card) select(card.dataset.id);
  else select(null);
});
viewport.addEventListener("pointercancel", () => {
  drag = null;
  viewport.classList.remove("is-panning");
});
viewport.addEventListener(
  "wheel",
  (e) => {
    e.preventDefault();
    const factor = Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0016));
    zoomAt(e.clientX, e.clientY, factor);
  },
  { passive: false },
);

viewport.addEventListener("keydown", (e) => {
  const step = 90;
  const k = e.key;
  if (k === "ArrowLeft") state.view.x += step;
  else if (k === "ArrowRight") state.view.x -= step;
  else if (k === "ArrowUp") state.view.y += step;
  else if (k === "ArrowDown") state.view.y -= step;
  else if (k === "+" || k === "=") return zoomAt(viewport.getBoundingClientRect().left + viewport.clientWidth / 2, viewport.getBoundingClientRect().top + viewport.clientHeight / 2, 1.2);
  else if (k === "-" || k === "_") return zoomAt(viewport.getBoundingClientRect().left + viewport.clientWidth / 2, viewport.getBoundingClientRect().top + viewport.clientHeight / 2, 1 / 1.2);
  else if (k === "0") return fitView();
  else return;
  e.preventDefault();
  applyView();
});

/* ─────────────────────────────────────────────────────── publishing */

/** Send the whole tree to /api/publish, which needs EDIT_TOKEN to match. */
async function publishToDatabase() {
  let token = sessionStorage.getItem(TOKEN_STORE);
  if (!token) {
    token = window.prompt(
      "Family passphrase for publishing.\n\nThis is the EDIT_TOKEN you set in Vercel — not your Vercel password.",
      "",
    );
    if (!token) return;
  }
  toast("Publishing to the database…", 2600);
  try {
    const res = await fetch("api/publish", {
      method: "POST",
      headers: { "content-type": "application/json", "x-edit-token": token },
      body: JSON.stringify({ data: state.data }),
    });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) {
      sessionStorage.removeItem(TOKEN_STORE);
      toast(out.error ? `${out.error}. ${out.hint || ""}` : `Publishing failed (${res.status}).`, 6500);
      return;
    }
    sessionStorage.setItem(TOKEN_STORE, token);
    state.dataSource = "database";
    state.persisted = false;
    toast(`Published ${out.people} people and ${out.spouses} marriages to the database.`, 5200);
    renderAbout();
  } catch (error) {
    toast(`Could not reach the database: ${error.message}`, 6000);
  }
}

/* ──────────────────────────────────────────────────────── branches */

function toggleBranch(id, el) {
  if (!id) return;
  const open = el?.dataset.open === "true";
  if (open) state.collapsed.delete(id);
  else state.collapsed.add(id);
  build({ keepView: true });
  applySelection();
}

/** Fold every branch except the ones on the direct line down to the home person. */
function collapseDefault(generations = 3) {
  state.collapsed = new Set();
  for (const [id, info] of state.model.collapsedInfo) {
    if (!info.children && !info.collapsed) continue;
    const depth = state.model.generationOf.get(id) ?? 0;
    if (depth >= generations - 1) state.collapsed.add(id);
  }
}

function openLine(homeId) {
  let cur = homeId;
  for (let i = 0; i < 24 && cur; i++) {
    state.collapsed.delete(cur);
    const p = state.model.byId.get(cur);
    cur = p?.father || p?.mother || null;
  }
}

function collapseAll() {
  state.collapsed = new Set();
  for (const p of state.model.people) if ((state.model.childrenOf.get(p.id) || []).length) state.collapsed.add(p.id);
}

$("#stage").addEventListener("keydown", (e) => {
  const card = e.target.closest?.(".card");
  if (!card) return;
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    select(card.dataset.id);
  }
  if (e.key === "ArrowRight" && e.shiftKey) toggleBranch(card.dataset.id, card.querySelector(".card-toggle"));
});

/* ───────────────────────────────────────────────────── selection state */

function select(id, { focus = false, hash = true, spotlight = true } = {}) {
  state.selectedId = id || null;
  state.editing = false;
  state.spotlight = !!id && spotlight;
  applySelection();
  if (id) {
    renderDrawer();
    if (focus) {
      if (state.mode === "houses") revealInHouses(id);
      else if (state.mode === "tree") revealInTree(id);
      else focusCard(id);
    }
    if (hash) history.replaceState(null, "", "#" + encodeURIComponent(id));
  } else {
    closeDrawer();
    if (hash) history.replaceState(null, "", location.pathname + location.search);
  }
}

function closeDrawer() {
  const d = $("#drawer");
  d.hidden = true;
  d.innerHTML = "";
  $("#stage").classList.remove("dimmed");
}

function lineagePath(id) {
  const set = new Set();
  let cur = id;
  let guard = 0;
  while (cur && guard++ < 40) {
    set.add(cur);
    const p = byId(cur);
    if (!p) break;
    cur = p.father && byId(p.father) ? p.father : p.mother && byId(p.mother) ? p.mother : null;
  }
  return set;
}

function applySelection() {
  const stage = $("#stage");
  const sel = state.selectedId;
  const spot = !!sel && state.spotlight;
  stage.classList.toggle("dimmed", spot);
  const path = sel ? lineagePath(sel) : new Set();

  $$(".card", stage).forEach((el) => {
    const id = el.dataset.id;
    el.classList.toggle("is-selected", id === sel);
    el.classList.toggle("is-home", id === state.homeId);
    el.classList.toggle("is-line", spot && path.has(id) && id !== sel);
    el.classList.toggle("is-dim", spot && !path.has(id) && id !== state.homeId);
  });
  $$("#houses .house").forEach((el) => {
    const id = el.dataset.head;
    el.classList.toggle("is-selected", id === sel);
    el.classList.toggle("is-home", id === state.homeId);
    el.classList.toggle("is-line", spot && path.has(id) && id !== sel);
  });
  $$("#chart-boxes .cbox").forEach((el) => {
    const id = el.dataset.id;
    el.classList.toggle("is-selected", id === sel);
    el.classList.toggle("is-home", id === state.homeId);
    el.classList.toggle("is-on-line", spot && path.has(id) && id !== sel);
  });
  $$("#chart-links path").forEach((path2) => {
    const a = path2.dataset.a;
    const b = path2.dataset.b;
    path2.classList.toggle("on-line", spot && path.has(a) && path.has(b));
  });
  $$("#houses [data-id]").forEach((el) => {
    el.classList.toggle("is-selected", el.dataset.id === sel);
    el.classList.toggle("is-home", el.dataset.id === state.homeId);
  });
  $$(".links path", stage).forEach((p) => {
    const a = p.dataset.a;
    const b = p.dataset.b;
    p.classList.toggle("on-path", spot && path.has(a) && (!b || path.has(b)));
  });
}

/* ───────────────────────────────────────────────────────────── drawer */

function relationSentence(person, rel) {
  if (!rel) return "";
  const home = byId(state.homeId);
  const kin = KIN[rel.key];
  const word = kin ? term(rel.key, state.dialect) : "";
  const english = kin ? kin.en : rel.en;
  const shared = rel.sharedAncestor ? byId(rel.sharedAncestor) : null;
  const direct = !shared && (rel.chain || []).length > 2;
  const names = (rel.chain || []).map((id) => byId(id)?.given).filter(Boolean);
  const chainNames = direct
    ? names.length > 4
      ? [names[0], "…", ...names.slice(-2)].join(" › ")
      : names.join(" › ")
    : "";
  return `<div class="rel">
      <div>
        <div class="english">${esc(english)}${home && person.id !== state.homeId && !shared ? " of " + esc(home.given) : ""}</div>
        ${word ? `<div class="word">${esc(word)}</div>` : ""}
        ${kin?.note ? `<div class="chain" style="margin-top:6px;display:block">${esc(kin.note)}</div>` : ""}
        ${shared ? `<div class="chain">Both descend from <b>${esc(shared.given)}${shared.born ? ` (${shared.born})` : ""}</b></div>` : ""}
        ${chainNames ? `<div class="chain"><b>${esc(chainNames)}</b></div>` : ""}
      </div>
    </div>`;
}

function chipList(people, roleOf) {
  if (!people.length) return `<span class="empty-line">not recorded</span>`;
  return `<div class="chips">${people
    .map(
      (p) => `<button type="button" class="chip" data-goto="${esc(p.id)}">
        ${avatarHTML(p, "mini-av")}
        <span>${esc(p.given)}</span>
        <span class="role">${esc(roleOf(p))}</span>
      </button>`,
    )
    .join("")}</div>`;
}

function renderDrawer() {
  const drawer = $("#drawer");
  const p = byId(state.selectedId);
  if (!p) return closeDrawer();

  const rel = state.relations.get(p.id);
  const read = explainName(p.given);
  const father = p.father ? byId(p.father) : null;
  const mother = p.mother ? byId(p.mother) : null;
  const spouses = (p.spouses || []).map(byId).filter(Boolean);
  const children = (state.model.childrenOf.get(p.id) || []).filter((c, i, a) => a.indexOf(c) === i);
  const siblings = state.model.people.filter(
    (q) => q.id !== p.id && ((p.father && q.father === p.father) || (p.mother && q.mother === p.mother)),
  );
  const gen = state.model.generationOf.get(p.id);
  const age = ageOf(p);

  const patronym = father
    ? `<p class="patronym">${esc(p.given)} ${p.gender === "f" ? "chepto ap" : "arap"} ${esc(father.given)}</p>`
    : `<p class="patronym">${esc(p.given)}${p.family ? " · " + esc(p.family) : ""}</p>`;

  const clans = [p.clan, p.ipinda].filter(Boolean);

  drawer.innerHTML = `
    <div class="drawer-head">
      <div class="hero"><img src="assets/img/hero.jpg" alt="" /></div>
      <button class="close" type="button" data-act="close" aria-label="Close">✕</button>
      <div class="drawer-id">
        <div class="portrait" data-act="photo" role="button" tabindex="0" title="Add or change photo">
          ${p.photo ? `<img src="${esc(p.photo)}" alt="" onerror="this.remove()" />` : esc(initials(p))}
          <span class="add-photo">${p.photo ? "change" : "add photo"}</span>
        </div>
        <div class="drawer-title">
          <h2>${esc(p.given)}${p.family ? ` <span style="opacity:.62;font-size:.62em">${esc(p.family)}</span>` : ""}</h2>
          ${patronym}
          <div class="clanline">
            ${clans.length ? `<span class="pill">oreet · ${esc(clans[0])}</span>` : ""}
            ${gen !== undefined ? `<span class="pill">G${gen + 1}</span>` : ""}
            ${p.id === state.homeId ? `<span class="pill gold">home person</span>` : ""}
          </div>
        </div>
      </div>
    </div>

    <div class="drawer-body">
      ${p.id === state.homeId ? "" : relationSentence(p, rel)}

      <div class="block">
        <h3>The name</h3>
        <div class="namecard">
          ${
            read
              ? `<p class="meaning">${esc(read.prefix ? read.prefix + " " + read.stem : read.stem)}</p>
                 <p class="rule">${esc(read.meaning)}.</p>`
              : `<p class="meaning">${esc(p.given)}</p>
                 <p class="rule">No Kalenjin birth-circumstance reading on file for this name yet.</p>`
          }
          <p class="rule">${esc(namePattern(p.gender))}</p>
        </div>
      </div>

      <div class="block">
        <h3>Life</h3>
        <dl class="facts">
          ${p.born ? `<dt>Born</dt><dd>${esc(p.born)}</dd>` : ""}
          ${p.died ? `<dt>Died</dt><dd>${esc(p.died)}</dd>` : p.born ? `<dt>Age</dt><dd>${age} (living)</dd>` : ""}
          ${p.place ? `<dt>Home</dt><dd>${esc(p.place)}</dd>` : ""}
          ${p.clan ? `<dt>Oreet</dt><dd>${esc(p.clan)}</dd>` : ""}
          ${p.ipinda ? `<dt>Ibinda</dt><dd>${esc(p.ipinda)}</dd>` : ""}
          ${
            p.source
              ? `<dt>Recorded</dt><dd>${
                  pageImage(p.source)
                    ? `<a href="${esc(pageImage(p.source))}" target="_blank" rel="noopener"
                        title="Open the photograph of this page">2020 notebook, ${esc(pageLabel(p.source))} ↗</a>`
                    : `2020 notebook, ${esc(pageLabel(p.source))}`
                }</dd>`
              : ""
          }
        </dl>
        ${p.story ? `<p class="story" style="margin-top:12px">${esc(p.story)}</p>` : ""}
      </div>

      <div class="block">
        <h3>Parents</h3>
        ${chipList([father, mother].filter(Boolean), (q) => (q.id === p.father ? "father" : "mother"))}
      </div>

      <div class="block">
        <h3>${!spouses.length ? "Married to" : spouses.every((q) => q.gender === "f") ? "Wives" : spouses.every((q) => q.gender === "m") ? "Husbands" : "Wives / husbands"}</h3>
        ${chipList(spouses, (q) => (q.gender === "f" ? "wife" : "husband"))}
      </div>

      <div class="block">
        <h3>Children</h3>
        ${chipList(children, (q) => (q.gender === "f" ? "daughter" : "son"))}
      </div>

      <div class="block">
        <h3>Siblings</h3>
        ${chipList(siblings, (q) => (q.gender === "f" ? "sister" : "brother"))}
      </div>

      ${
        state.editing
          ? editFormHTML(p)
          : `<div class="drawer-actions">
              <button class="btn" type="button" data-act="edit">Edit this person</button>
              ${
                p.id === state.homeId
                  ? ""
                  : `<button class="btn ghost" type="button" data-act="home">Set as home person</button>`
              }
              <button class="btn ghost" type="button" data-act="add-child">+ Child</button>
              <button class="btn ghost" type="button" data-act="add-spouse">+ Spouse</button>
              <button class="btn ghost" type="button" data-act="add-parent">+ Parent</button>
              <button class="btn ghost" type="button" data-act="link">Copy link</button>
            </div>`
      }
    </div>`;
  drawer.hidden = false;
  drawer.scrollTop = 0;
}

function editFormHTML(p) {
  const options = (selected) =>
    [`<option value="">— none —</option>`]
      .concat(
        state.model.people
          .filter((q) => q.id !== p.id && !(q.born && p.born && q.born > p.born))
          .sort((a, b) => (a.born || 9999) - (b.born || 9999))
          .map(
            (q) =>
              `<option value="${esc(q.id)}" ${q.id === selected ? "selected" : ""}>${esc(q.given)} ${esc(
                q.born ? "(" + q.born + ")" : "",
              )}</option>`,
          ),
      )
      .join("");

  return `<form class="edit-form" id="edit-form">
      <label>Given name<input name="given" value="${esc(p.given)}" required /></label>
      <div class="row2">
        <label>Family name<input name="family" value="${esc(p.family || "")}" /></label>
        <label>Gender
          <select name="gender">
            <option value="m" ${p.gender !== "f" ? "selected" : ""}>male</option>
            <option value="f" ${p.gender === "f" ? "selected" : ""}>female</option>
          </select>
        </label>
      </div>
      <div class="row3">
        <label>Born<input name="born" type="number" min="1700" max="2100" value="${p.born ?? ""}" /></label>
        <label>Died<input name="died" type="number" min="1700" max="2100" value="${p.died ?? ""}" /></label>
        <label>Ibinda<input name="ipinda" value="${esc(p.ipinda || "")}" /></label>
      </div>
      <div class="row2">
        <label>Place<input name="place" value="${esc(p.place || "")}" /></label>
        <label>Oreet (clan)<input name="clan" value="${esc(p.clan || "")}" /></label>
      </div>
      <div class="row2">
        <label>Father<select name="father">${options(p.father)}</select></label>
        <label>Mother<select name="mother">${options(p.mother)}</select></label>
      </div>
      <label>Story / notes<textarea name="story" rows="3">${esc(p.story || "")}</textarea></label>
      <div class="drawer-actions" style="border:0;padding:4px 0 0">
        <button class="btn" type="submit">Save</button>
        <button class="btn ghost" type="button" data-act="cancel-edit">Cancel</button>
        <button class="btn ghost" type="button" data-act="photo">Photo…</button>
        <button class="btn danger" type="button" data-act="delete">Remove from tree</button>
      </div>
    </form>`;
}

/* drawer interactions (delegated) */
$("#drawer").addEventListener("click", (e) => {
  const target = e.target.closest("[data-act], [data-goto]");
  if (!target) return;
  if (target.dataset.goto) return select(target.dataset.goto, { focus: true });

  const p = byId(state.selectedId);
  switch (target.dataset.act) {
    case "close":
      return select(null);
    case "edit":
      state.editing = true;
      renderDrawer();
      return $("#edit-form input")?.focus();
    case "cancel-edit":
      state.editing = false;
      return renderDrawer();
    case "home":
      state.homeId = p.id;
      state.relations = new Map(state.model.people.map((q) => [q.id, relationTo(q.id, state.homeId, state.model)]));
      persistHome();
      build({ keepView: true });
      return toast(`${p.given} is now the home person — every Kalenjin term is measured from them.`, 3600);
    case "photo":
      return pickPhoto(p.id);
    case "add-child":
      return addRelative("child", p);
    case "add-spouse":
      return addRelative("spouse", p);
    case "add-parent":
      return addRelative("parent", p);
    case "link":
      return navigator.clipboard
        ?.writeText(location.href)
        .then(() => toast("Link copied — it opens straight on this person."))
        .catch(() => toast(location.href));
    case "delete": {
      if (!confirm(`Remove ${p.given} from the tree? Their children will be kept and re-attached as roots.`)) return;
      state.data.people = state.data.people.filter((q) => q.id !== p.id);
      for (const q of state.data.people) {
        if (q.father === p.id) q.father = null;
        if (q.mother === p.id) q.mother = null;
        q.spouses = (q.spouses || []).filter((id) => id !== p.id);
      }
      persist();
      state.selectedId = null;
      state.editing = false;
      build({ keepView: true });
      return toast(`${p.given} removed.`);
    }
  }
});

$("#drawer").addEventListener("submit", (e) => {
  if (e.target.id !== "edit-form") return;
  e.preventDefault();
  const p = byId(state.selectedId);
  const f = new FormData(e.target);
  const num = (v) => (v === "" || v === null ? null : Number(v));
  Object.assign(p, {
    given: String(f.get("given") || "").trim() || "Unnamed",
    family: String(f.get("family") || "").trim(),
    gender: f.get("gender") === "f" ? "f" : "m",
    born: num(f.get("born")),
    died: num(f.get("died")),
    place: String(f.get("place") || "").trim(),
    clan: String(f.get("clan") || "").trim(),
    ipinda: String(f.get("ipinda") || "").trim(),
    father: f.get("father") || null,
    mother: f.get("mother") || null,
    story: String(f.get("story") || "").trim(),
  });
  persist();
  state.editing = false;
  build({ keepView: true });
  toast("Saved.");
});

/* ──────────────────────────────────────────────────── editing helpers */

function slug(s) {
  return String(s || "person")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function newId(given) {
  const base = slug(given);
  let id = base;
  let n = 2;
  while (state.model.byId.has(id)) id = `${base}-${n++}`;
  return id;
}

function addRelative(kind, p) {
  const surname = state.data.meta?.surname || "";
  if (kind === "child") {
    const other = (p.spouses || []).map(byId).find(Boolean);
    const father = p.gender === "m" ? p.id : other?.id || null;
    const mother = p.gender === "f" ? p.id : other?.id || null;
    const person = {
      id: newId("new-child"),
      given: "New child",
      family: surname,
      gender: "m",
      born: null,
      died: null,
      place: p.place || "",
      clan: p.clan || "",
      father,
      mother,
      spouses: [],
      photo: "",
      story: "",
    };
    state.data.people.push(person);
    persist();
    build({ keepView: true });
    state.selectedId = person.id;
    state.editing = true;
    renderDrawer();
    return toast("Child added — fill in the details and press Save.");
  }

  if (kind === "spouse") {
    const gender = p.gender === "f" ? "m" : "f";
    const person = {
      id: newId("new-spouse"),
      given: "New spouse",
      family: "",
      gender,
      born: p.born ? p.born + 2 : null,
      died: null,
      place: p.place || "",
      clan: "",
      father: null,
      mother: null,
      spouses: [p.id],
      photo: "",
      story: "",
    };
    state.data.people.push(person);
    p.spouses = [...(p.spouses || []), person.id];
    persist();
    build({ keepView: true });
    state.selectedId = person.id;
    state.editing = true;
    renderDrawer();
    return toast("Spouse added — give them a name and press Save.");
  }

  if (kind === "parent") {
    const needFather = !p.father;
    const person = {
      id: newId(needFather ? "new-father" : "new-mother"),
      given: needFather ? "New father" : "New mother",
      family: surname,
      gender: needFather ? "m" : "f",
      born: p.born ? p.born - 28 : null,
      died: null,
      place: p.place || "",
      clan: p.clan || "",
      father: null,
      mother: null,
      spouses: [],
      photo: "",
      story: "",
    };
    state.data.people.push(person);
    if (needFather) p.father = person.id;
    else p.mother = person.id;
    persist();
    build({ keepView: true });
    state.selectedId = person.id;
    state.editing = true;
    renderDrawer();
    return toast("Parent added — fill in the details and press Save.");
  }
}

function patchPerson(id, patch) {
  const p = byId(id);
  if (!p) return;
  Object.assign(p, patch);
  persist();
  build({ keepView: true });
}

function pickPhoto(id) {
  state.photoTarget = id;
  const input = $("#file-photo");
  input.value = "";
  input.click();
}

$("#file-photo").addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file || !state.photoTarget) return;
  try {
    const dataUrl = await shrinkImage(file, 460);
    patchPerson(state.photoTarget, { photo: dataUrl });
    toast("Photo saved to this browser. Remember to Export JSON to keep it with your records.");
  } catch {
    toast("That image could not be read.");
  }
});

function shrinkImage(file, max) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const cv = document.createElement("canvas");
      cv.width = w;
      cv.height = h;
      cv.getContext("2d").drawImage(img, 0, 0, w, h);
      resolve(cv.toDataURL("image/jpeg", 0.86));
      URL.revokeObjectURL(img.src);
    };
    img.onerror = () => {
      URL.revokeObjectURL(img.src);
      reject(new Error("bad image"));
    };
    img.src = URL.createObjectURL(file);
  });
}

function persistHome() {
  state.data.meta = state.data.meta || {};
  state.data.meta.homePerson = state.homeId;
  persist();
}

/* ────────────────────────────────────────────────────────────── search */

const searchInput = $("#search");
const results = $("#results");

function runSearch(q) {
  const query = q.trim().toLowerCase();
  if (!query) {
    results.hidden = true;
    results.innerHTML = "";
    return;
  }
  const scored = [];
  for (const p of state.model.people) {
    const hay = [p.given, p.family, p.place, p.clan, p.story, p.ipinda].filter(Boolean).join(" ").toLowerCase();
    if (!hay.includes(query)) continue;
    const nameHit = [p.given, p.family].filter(Boolean).join(" ").toLowerCase();
    scored.push({ p, score: nameHit.startsWith(query) ? 0 : nameHit.includes(query) ? 1 : 2 });
  }
  scored.sort((a, b) => a.score - b.score || (a.p.born || 9999) - (b.p.born || 9999));
  const top = scored.slice(0, 9);

  results.innerHTML = top.length
    ? top
        .map(
          ({ p }) => `<li><button type="button" data-id="${esc(p.id)}">
            ${avatarHTML(p, "mini-av")}
            <span class="r-name">${esc(p.given)}${p.family ? " " + esc(p.family) : ""}</span>
            <span class="r-meta">${esc(yearsOf(p) || p.clan || "")}</span>
          </button></li>`,
        )
        .join("")
    : `<li class="empty">Nobody by that name. Try a place or a clan.</li>`;
  results.hidden = false;
}

searchInput.addEventListener("input", (e) => runSearch(e.target.value));
searchInput.addEventListener("focus", (e) => e.target.value && runSearch(e.target.value));
searchInput.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    results.hidden = true;
    searchInput.blur();
  }
  if (e.key === "Enter") {
    const first = results.querySelector("button[data-id]");
    if (first) first.click();
  }
});
results.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-id]");
  if (!btn) return;
  results.hidden = true;
  searchInput.value = "";
  const id = btn.dataset.id;
  const card = state.out.cards.find((c) => c.id === id);
  if (card) {
    state.view.k = Math.max(state.view.k, 0.75);
    const r = viewport.getBoundingClientRect();
    state.view.x = r.width / 2 - (card.x + card.w / 2) * state.view.k;
    state.view.y = r.height / 2 - (card.y + card.h / 2) * state.view.k;
    applyView();
  }
  select(id);
});
document.addEventListener("pointerdown", (e) => {
  if (!results.hidden && !e.target.closest(".search")) results.hidden = true;
});

/* ────────────────────────────────────────────────────────────── toolbar */

function fillDialects() {
  const sel = $("#dialect");
  sel.innerHTML = DIALECTS.map((d) => `<option value="${d}">${d}</option>`).join("");
  const preferred = state.data?.meta?.dialect;
  sel.value = DIALECTS.includes(preferred) ? preferred : "Nandi";
  state.dialect = sel.value;
  sel.onchange = () => {
    state.dialect = sel.value;
    state.data.meta = state.data.meta || {};
    state.data.meta.dialect = state.dialect;
    persist();
    build({ keepView: true });
    if (state.selectedId) renderDrawer();
  };
}

$("#kal-toggle").addEventListener("change", (e) => {
  state.kal = e.target.checked;
  renderStage();
  applySelection();
});

$("#zoom-in").addEventListener("click", () => {
  const r = viewport.getBoundingClientRect();
  zoomAt(r.left + r.width / 2, r.top + r.height / 2, 1.25);
});
$("#zoom-out").addEventListener("click", () => {
  const r = viewport.getBoundingClientRect();
  zoomAt(r.left + r.width / 2, r.top + r.height / 2, 1 / 1.25);
});
$("#zoom-fit").addEventListener("click", () => fitView());
$("#zoom-readout").addEventListener("click", () => {
  state.view.k = 1;
  applyView();
});
$("#btn-more").addEventListener("click", (e) => {
  const menu = $("#more-menu");
  menu.hidden = !menu.hidden;
  e.currentTarget.setAttribute("aria-expanded", String(!menu.hidden));
});
document.addEventListener("pointerdown", (e) => {
  if (!e.target.closest(".menu")) {
    $("#more-menu").hidden = true;
    $("#btn-more").setAttribute("aria-expanded", "false");
  }
});

$("#more-menu").addEventListener("click", async (e) => {
  const act = e.target.closest("button")?.dataset.act;
  if (!act) return;
  $("#more-menu").hidden = true;
  $("#btn-more").setAttribute("aria-expanded", "false");

  if (act === "publish") return publishToDatabase();
  if (act === "restore-local") {
    try {
      const stored = JSON.parse(localStorage.getItem(STORE) || "null");
      if (stored?.people?.length) {
        state.data = stored;
        state.dataSource = "this browser";
        state.collapsed = new Set();
        build();
        toast(`Showing this browser's copy — ${stored.people.length} people, not published.`, 5000);
      }
    } catch {
      toast("No usable copy in this browser.", 3600);
    }
    return;
  }
  if (act === "root") {
    const root = state.model.forest.find((n) => n.head)?.cards?.[0]?.person
      || state.model.people.find((p) => !p.father && !p.mother);
    if (root) {
      select(root.id);
      focusCard(root.id, 0.95);
    }
  }
  if (act === "three-gens") {
    collapseDefault(3);
    openLine(state.homeId);
    build({ keepView: true });
    toast("Showing the first three generations — every +N opens a house.", 3400);
  }
  if (act === "expand-all") {
    state.collapsed = new Set();
    build({ keepView: true });
    toast("Every branch open — this is the whole lineage: " + state.model.stats.people + " people.");
  }
  if (act === "collapse-all") {
    collapseAll();
    build({ keepView: true });
    toast("Every branch folded. The +N on a card says how many are hidden behind it.");
  }
  if (act === "export") {
    const name = slug(state.data.meta?.surname || "family") + "-lineage.json";
    download(JSON.stringify(state.data, null, 2), name, "application/json");
    toast("Exported. Drop this over data/family.json to publish it.");
  }
  if (act === "import") $("#file-json").click();
  if (act === "svg") exportSVG();
  if (act === "reset") {
    if (!confirm("Throw away local edits and reload the published family.json file?")) return;
    localStorage.removeItem(STORE);
    location.reload();
  }
  if (act === "about") $("#about").showModal();
});

$("#file-json").addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    if (!Array.isArray(parsed.people)) throw new Error("no people array");
    state.data = parsed;
    state.homeId = null;
    state.selectedId = null;
    persist();
    build();
    fillDialects();
    toast(`Imported ${parsed.people.length} people.`);
  } catch (err) {
    toast("That file is not a lineage export — it needs a people array.");
  }
});

/* ────────────────────────────────────────────────────────── SVG poster */

/** Split a name into at most two SVG lines that fit a poster card. */
function wrapName(name, budget = 18) {
  const words = String(name).split(/\s+/);
  const lines = [""];
  for (const word of words) {
    const line = lines[lines.length - 1];
    if (!line.length) lines[lines.length - 1] = word;
    else if ((line + " " + word).length <= budget) lines[lines.length - 1] = line + " " + word;
    else lines.push(word);
  }
  if (lines.length <= 2) return lines;
  return [lines[0], lines.slice(1).join(" ").slice(0, budget - 1) + "…"];
}

function exportSVG() {
  const { cards, edges, width, height } = state.out;
  const surname = state.data.meta?.surname || "";
  const head = 96;
  const W = width;
  const H = height + head;

  const truncate = (s, n) => (String(s).length > n ? String(s).slice(0, n - 1) + "…" : String(s));

  const paths = edges
    .map((e) => `<path d="${e.d}" fill="none" stroke="${e.kind === "union" ? "#b9a685" : "#cbbba0"}" stroke-width="${e.kind === "union" ? 2 : 1.5}" stroke-linecap="round"/>`)
    .join("");

  const nodes = cards
    .map((c) => {
      const p = c.person;
      const y = c.y + head;
      const rel = state.relations.get(p.id);
      const chip = state.kal ? kinChip(p, rel) : null;
      const accent = GEN_INK[c.depth % GEN_INK.length];
      const photo = p.photo && p.photo.startsWith("data:") ? `<image href="${p.photo}" x="${c.x + 12}" y="${y + 12}" width="40" height="40" clip-path="circle(20px at 20px 20px)" preserveAspectRatio="xMidYMid slice"/>` : "";
      return `<g>
        <rect x="${c.x}" y="${y}" width="${c.w}" height="${c.h}" rx="12" fill="#ffffff" stroke="#c9d3c6"/>
        <rect x="${c.x}" y="${y}" width="4" height="${c.h}" rx="2" fill="${accent}"/>
        ${photo || `<circle cx="${c.x + 32}" cy="${y + 32}" r="20" fill="#eceadf" stroke="#c9d3c6"/>`}
        ${photo ? "" : `<text x="${c.x + 32}" y="${y + 37}" text-anchor="middle" font-family="Georgia,serif" font-size="14" fill="#7a6b52">${esc(initials(p))}</text>`}
        <text x="${c.x + 62}" y="${y + 30}" font-family="Georgia,serif" font-size="15" fill="#23201a">${wrapName(p.given)
          .map((line, i) => `<tspan x="${c.x + 62}" dy="${i ? 17 : 0}">${esc(line)}</tspan>`)
          .join("")}${p.died || p.deceased ? " †" : ""}</text>
        <text x="${c.x + 62}" y="${y + 66}" font-family="Helvetica,Arial,sans-serif" font-size="10.5" fill="#63756b">${esc(truncate(p.place || p.family || "", 22))}</text>
        <text x="${c.x + 16}" y="${y + 96}" font-family="Helvetica,Arial,sans-serif" font-size="11" fill="#4c463a">${esc(yearsOf(p))}</text>
        ${chip ? `<rect x="${c.x + c.w - 78}" y="${y + 82}" width="64" height="17" rx="8.5" fill="#fdf2d6" stroke="#ecd49c"/><text x="${c.x + c.w - 46}" y="${y + 94}" text-anchor="middle" font-family="Helvetica,Arial,sans-serif" font-size="9.5" fill="#6b4d13">${esc(truncate(chip.word, 11))}</text>` : ""}
      </g>`;
    })
    .join("");

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
    <rect width="${W}" height="${H}" fill="#f4f1e6"/>
    <rect width="${W}" height="${head - 28}" fill="#12362a"/>
    <text x="44" y="46" font-family="Georgia,serif" font-size="26" fill="#f7faf5">${esc(state.data.meta?.title || "Family lineage")}</text>
    <text x="44" y="66" font-family="Helvetica,Arial,sans-serif" font-size="11" letter-spacing="3" fill="#e3cf9e">${esc((state.data.meta?.subtitle || "Oret ab " + surname).toUpperCase())}</text>
    <text x="${W - 44}" y="60" text-anchor="end" font-family="Helvetica,Arial,sans-serif" font-size="11" fill="#cfe0d4">${state.model.stats.people} people · ${state.model.stats.generations} generations · printed ${new Date().toISOString().slice(0, 10)}</text>
    ${paths}
    ${nodes}
  </svg>`;

  download(svg, slug(surname || "family") + "-lineage.svg", "image/svg+xml");
  toast("Tree downloaded as SVG — open it, or send it to a printer for a wall copy.");
}

/* ────────────────────────────────────────────────────────── glossary */

function renderGlossary() {
  const q = $("#glossary-search").value.trim().toLowerCase();
  const body = $("#glossary-body");

  if (state.glossaryTab === "kin") {
    const kin = Object.entries(KIN).map(([key, v]) => ({
      term: term(key, state.dialect),
      gloss: v.en,
      cat: "Kinship",
      note: v.note,
      dialects: Object.entries(v.terms).map(([d, w]) => (d === state.dialect ? `<span><b>${esc(d)}</b>: ${esc(w)}</span>` : `<span>${esc(d)}: ${esc(w)}</span>`)),
    }));
    const custom = GLOSSARY.map((g) => ({ ...g, dialects: [] }));
    const rows = [...kin, ...custom].filter((r) => !q || (r.term + " " + r.gloss + " " + (r.note || "")).toLowerCase().includes(q));
    body.innerHTML = rows
      .map(
        (r) => `<div class="term">
          <div><b>${esc(r.term)}</b><span class="gloss">${esc(r.gloss)}</span><span class="cat">${esc(r.cat)}</span></div>
          <div><p class="note">${esc(r.note || "")}</p>${r.dialects.length ? `<div class="dialects">${r.dialects.join("")}</div>` : ""}</div>
        </div>`,
      )
      .join("");
    $("#glossary-foot").textContent =
      "Kalenjin is a family of dialects and every homestead uses these words a little differently. The dialect column shows the forms recorded for each section — Nandi, Kipsigis, Keiyo, Marakwet, Sabaot. Correct anything that does not match how your family speaks.";
  } else {
    const rows = NAME_ROOTS.filter((r) => !q || (r.root + " " + r.en).toLowerCase().includes(q));
    body.innerHTML = rows
      .map(
        (r) => `<div class="term">
          <div><b>…${esc(r.root)}</b><span class="cat">birth name</span></div>
          <div><p class="note">${esc(r.en)}.</p></div>
        </div>`,
      )
      .join("");
    $("#glossary-foot").textContent =
      "A Kalenjin name is a small record of the morning someone was born: Kiplotgot for a boy born at sunset, Chelagat for a girl. Strip the prefix — Kip-, Ki-, Chep-, Che- — and the root tells the story.";
  }
}

$("#btn-glossary").addEventListener("click", () => {
  renderGlossary();
  $("#glossary").showModal();
});
$("#glossary-tabs").addEventListener("click", (e) => {
  const tab = e.target.closest(".tab");
  if (!tab) return;
  state.glossaryTab = tab.dataset.tab;
  $$(".tab").forEach((t) => t.classList.toggle("is-on", t === tab));
  renderGlossary();
});
$("#glossary-search").addEventListener("input", renderGlossary);
$("#btn-poster").addEventListener("click", exportSVG);

/* ── houses ⟷ map ─────────────────────────────────────────────────────── */
$("#mode-tree").addEventListener("click", () => {
  setMode("tree");
  if (!state.selectedId) return;
  revealInTree(state.selectedId);
  applySelection();
});
$("#mode-houses").addEventListener("click", () => setMode("houses"));
$("#mode-map").addEventListener("click", () => {
  setMode("map");
  applyView();
  if (!state.selectedId) return;
  if (state.out?.cards?.length) focusCard(state.selectedId, 0.9);
});

$("#tree").addEventListener("click", (e) => {
  const fold = e.target.closest("[data-fold]");
  if (fold) {
    e.stopPropagation();
    return foldTree(fold.dataset.fold);
  }
  const el = e.target.closest("[data-id]");
  if (el?.dataset.id) select(el.dataset.id, { focus: false });
});

$("#tree").addEventListener("keydown", (e) => {
  if (e.key !== "Enter" && e.key !== " ") return;
  const el = e.target.closest?.("[data-id]");
  if (!el) return;
  e.preventDefault();
  select(el.dataset.id, { focus: false });
});

$("#tree-expand").addEventListener("click", () => {
  state.treeFolded = new Set();
  renderTree();
  applySelection();
});

$("#tree-fold").addEventListener("click", () => {
  state.treeFolded = new Set();
  state.treeDefaultDone = false;
  renderTree();
  applySelection();
});

$("#houses").addEventListener("click", (e) => {
  const goto = e.target.closest("[data-goto-gen]");
  if (goto) {
    scrollToEl($("#gen-" + goto.dataset.gotoGen), { behavior: "smooth", block: "start" });
    return;
  }
  const el = e.target.closest("[data-id]");
  if (el?.dataset.id) select(el.dataset.id, { focus: false });
});

/* remember the choice: a big screen wants houses, a phone wants houses too */
try {
  const remembered = localStorage.getItem(MODE_STORE);
  if (MODES.includes(remembered)) state.mode = remembered;
} catch {
  /* ignore */
}

/* ───────────────────────────────────────────────────────────── about */

function renderAbout() {
  $("#about-body").innerHTML = `
    <h3>Where these names come from</h3>
    <p>Every person here was read out of <b>a handwritten 2020 diary</b> kept by the family. Twenty pages have
    been photographed and transcribed so far — from the opening paragraph about Chesaniak Kogo to the
    households of today. Nothing is invented, and nothing has been tidied up: where the handwriting is doubtful
    the name keeps its <b>[?]</b> and the person's panel says so.</p>
    <ul>
      <li>Each person's panel ends with <b>Recorded — 2020 notebook, p13</b>. That page is a photograph in
      <code>records/raw/</code>, so any name can be checked against the ink.</li>
      <li>The diary restarts its page numbers every month, so a page is cited as <b>Feb p13</b> or <b>Mar p3</b>.</li>
      <li>Pages still missing: February <b>1, 4–7, 16, 23</b> and after 29; March <b>2</b> and <b>8</b>. The early
      February pages matter most — that is where Chesaniak Kogo's own parents would be.</li>
      <li>Phone numbers written in the book are deliberately left out: they belong to living people.</li>
    </ul>

    <h3>Names re-read against the ink</h3>
    <p>On 26 December 2026 every name on pages <b>13, 19, 27 and 28</b> was re-read from the photographs at
    <b>eight times magnification</b>, and ${Object.keys(state.data.meta?.redirects || {}).length} corrections were made:
    <i>Abel Koting</i> was <i>Abel Letting</i>; <i>Kipkor arap Rugut</i> was <i>Kiberen arap Rugut</i>; <i>Musa</i> was
    <i>Milka</i>; <i>Sarah Kibi</i> was <i>Sarah Kilel</i>. The full list, page by page, is in
    <code>records/transcription.md</code> under <b>Corrections log</b>. Nothing was changed without that re-read, and
    every old link still resolves.</p>

    ${
      (state.data.meta?.unplaced || []).length
        ? `<h3>Recorded, but not yet placed</h3>
    <p>These households are written in the notebook, but the page never says whose children they are — so they are
    held out of the tree rather than guessed into it.</p>
    <ul>
      ${(state.data.meta.unplaced || [])
        .map(
          (u) =>
            `<li><b>${esc(u.name)}</b> — wife ${esc(u.wife)}; ${u.children.length} children. Notebook ${esc(
              pageLabel(u.page),
            )}. <span style="opacity:.75">${esc(u.note || "")}</span></li>`,
        )
        .join("")}
    </ul>`
        : ""
    }

    <h3>Whose eyes the tree is read through</h3>
    <p>Every Kalenjin word on a card — <i>apa</i>, <i>ama</i>, <i>kugu</i>, <i>kogo</i>, <i>makigat</i> — is the word
    <b>that person would use for the one they point at</b>, measured from a single “home person”: currently
    <b>${esc(state.model.byId.get(state.homeId)?.given || "—")}</b>. Open anyone and press
    <b>Set as home person</b> to measure the whole tree from them instead. The choice is saved with the tree.</p>

    <h3>Where this page is reading from</h3>
    <p id="storage-line"></p>

    <p>This is a single-page family archive: no accounts, no server. The tree is drawn from one JSON file —
    <code>data/family.json</code> — by a small layout engine that keeps parents centred over their children and
    never lets cousins overlap.</p>

    <h3>Putting your own family in</h3>
    <ul>
      <li>Click any person → <b>Edit this person</b> to rewrite their record. <b>+ Child</b>, <b>+ Spouse</b> and
      <b>+ Parent</b> grow the tree.</li>
      <li>Edits live in this browser. <b>More → Export JSON</b> gives you the file to keep, share, or drop back into
      <code>data/family.json</code> to publish it for everyone.</li>
      <li>Already have records in a spreadsheet? Save them as JSON with the same fields and use <b>Import JSON</b>.</li>
    </ul>

    <h3>Photos</h3>
    <ul>
      <li>Open a person and click their portrait to upload a picture. Images are shrunk to 460&nbsp;px and stored with
      the record.</li>
      <li>For the published tree, drop files into <code>photos/</code> named after the person's id —
      <code>photos/kipsang-1852.jpg</code> — and set <code>"photo": "photos/kipsang-1852.jpg"</code>.</li>
    </ul>

    <h3>The Kalenjin layer</h3>
    <ul>
      <li><b>Kalenjin words</b> on each card is that person's kinship term, measured from the home person: apa,
      ama, kugo, kogo, makigat, mochogoret.</li>
      <li>The <b>dialect</b> menu switches between the recorded forms — Nandi, Kipsigis, Keiyo, Marakwet, Sabaot.
      They genuinely differ: a grandmother is <i>kogo</i> in Nandi, <i>patiem</i> in Kipsigis, <i>kooko</i> in Sabaot.</li>
      <li>Every birth name is read through its root: Kipkoech was born at daybreak; Chepkorir just before dawn.</li>
    </ul>

    <h3>Reading the words honestly</h3>
    <p>The vocabulary here is drawn from published work on Kalenjin kinship and naming (the 2018 comparative study of
    the Kalenjin dialects; Everyculture; Cheison on Nandi clans; Daniels' Kipsigis field notes; World Athletics on
    birth names). It is a starting point, not an authority — a family's own usage always wins. Everything is in
    <code>assets/js/lexicon.js</code> if you want to correct it.</p>

    <h3>A note on the name</h3>
    <p>The old prefix <i>kaap-</i> means <i>the place of</i> — Kaapkuugoo, grandfather's home, is still what Kalenjin
    speakers call Mount Elgon. A name beginning Kap- reads as a homestead: the home of the Kapchesaniak.</p>
  `;
  storageLine();
}

function storageLine() {
  const el = $("#storage-line");
  if (!el) return;
  const source = state.dataSource || "the committed file";
  const map = {
    turso: "Live database (Turso). Everything you see was read from the family's database, so every device sees the same tree.",
    database:
      "Live database (Turso). Everything you see was read from the family's database, so every device sees the same tree.",
    "this browser":
      "This browser only. These are edits that were never published — other devices cannot see them. Use <b>More → Publish to the database</b> to send them.",
    "the committed file":
      "The committed file, <code>data/family.json</code>. Either this deployment has no database configured yet, or the page is being served as a plain static site.",
  };
  el.innerHTML = `${map[source] || `Source: ${esc(source)}.`}
    ${
      state.localCopyWaiting
        ? `<br /><br /><b>There is also an unpublished copy in this browser.</b> Reach it with <b>More → Use this browser's copy</b>, or export it to keep the work.`
        : ""
    }`;
}

/* ───────────────────────────────────────────────────────── keyboard */

document.addEventListener("keydown", (e) => {
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
  if (e.key === "/" && !typing) {
    e.preventDefault();
    searchInput.focus();
  }
  if (e.key === "Escape") {
    if ($("#drawer").hidden === false) select(null);
    results.hidden = true;
  }
});

/* ─────────────────────────────────────────────────────── empty state */

$("#btn-first").addEventListener("click", () => {
  const person = {
    id: newId("first-ancestor"),
    given: "First ancestor",
    family: state.data.meta?.surname || "",
    gender: "m",
    born: null,
    died: null,
    place: state.data.meta?.home || "",
    clan: "",
    father: null,
    mother: null,
    spouses: [],
    photo: "",
    story: "",
  };
  state.data.people.push(person);
  state.data.meta = { ...(state.data.meta || {}), isSample: false };
  persist();
  state.homeId = person.id;
  build();
  select(person.id, { spotlight: false, focus: true });
  state.editing = true;
  renderDrawer();
  setTimeout(() => $("#edit-form input")?.focus(), 60);
});

/* ──────────────────────────────────────────────────────────── legend */

function renderLegend() {
  $("#legend").innerHTML = [
    `<span class="key"><span class="swatch" style="background:#c08a2e"></span>home person</span>`,
    `<span class="key"><span class="swatch" style="background:#e3cf9e"></span>direct line</span>`,
    `<span class="key"><span class="swatch" style="background:#12362a"></span>older generation</span>`,
    `<span class="key"><span class="swatch" style="background:#8c3d24"></span>younger generation</span>`,
  ].join("");
}

/* ─────────────────────────────────────────────────────────────── boot */

/** A half-cached deploy is a blank page with no explanation. This says it. */
function checkBuildMatch() {
  const expected = $('meta[name="app-version"]')?.getAttribute("content");
  if (!expected || expected === APP_VERSION) return;
  toast(
    `This page is from build ${expected} but the script running it is ${APP_VERSION} — your browser kept an old copy. ` +
      `Hard-refresh (Ctrl/Cmd + Shift + R) to load the matching one.`,
    12000,
  );
}

async function boot() {
  checkBuildMatch();
  renderLegend();
  const t0 = Date.now();
  const ticker = setInterval(() => {
    const s = Math.round((Date.now() - t0) / 1000);
    if (s >= 2) setBootStatus(`Still reading the notebook … ${s}s`);
  }, 1000);

  try {
    await loadData();
  } catch (err) {
    clearInterval(ticker);
    $("#bootbar").hidden = true;
    document.body.innerHTML = `<div style="padding:40px;font-family:system-ui;max-width:640px;margin:auto">
      <h1 style="font-family:Georgia,serif">The tree could not load</h1>
      <p>${esc(err.message)}</p>
      <p><button onclick="location.reload()" style="font:inherit;padding:10px 16px;border:1px solid #ccc;border-radius:8px;background:#fff;cursor:pointer">Try again</button></p>
      <p style="color:#777">If you opened this file straight from disk, serve the folder over http instead
      (for example <code>python3 -m http.server</code>) — browsers block local JSON reads from <code>file://</code>.</p>
    </div>`;
    return;
  }
  clearInterval(ticker);
  $("#bootbar").hidden = true;
  $("#banner-note").classList.remove("is-loading");
  const fromCache = state.fromCache;
  fillDialects();
  $("#kal-toggle").checked = state.kal;
  setMode(state.mode, { persist: false });
  build();
  collapseDefault(3);
  openLine(state.homeId);
  build();
  renderAbout();

  /* the copy in this browser was left alone; say so rather than show it silently */
  if (state.localCopyIgnored) {
    const extras = state.localExtras || [];
    const named = extras.length
      ? ` Only in this browser: ${extras.slice(0, 3).join(", ")}${extras.length > 3 ? ` +${extras.length - 3} more` : ""}.`
      : "";
    toast(
      `${state.localCopyIgnored} people were saved in this browser and are not being shown — the published tree is newer.${named} ` +
        `More → “Use this browser's copy” to bring them back.`,
      11000,
    );
  }

  /* the ancestress, not an arbitrary leaf: this is where the line starts */
  const rootId =
    state.model.forest.find((n) => n.cards?.length)?.cards[0]?.person?.id ||
    state.model.people.find((p) => !p.father && !p.mother)?.id ||
    state.homeId;

  const hash = decodeURIComponent(location.hash.replace(/^#/, ""));
  const redirects = (state.data && state.data.meta && state.data.meta.redirects) || {};
  const wanted = state.model.byId.has(hash) ? hash : redirects[hash];
  if (wanted && state.model.byId.has(wanted)) {
    select(wanted, { focus: true, hash: false });
  } else {
    /* no panel over the canvas on arrival — the tree is the thing to look at */
    state.selectedId = null;
    state.spotlight = false;
    closeDrawer();
    applySelection();
  }

  /* the opening view: every generation row on screen at once, anchored on the
     ancestress. Fitting the whole canvas would mean 2% zoom; dropping straight
     onto one card hides the shape. This shows five bands and a place to start. */
  const r = viewport.getBoundingClientRect();
  if (r.width > 320) {
    const byHeight = (r.height - 96) / state.out.height;
    const k = Math.max(0.4, Math.min(1, byHeight));
    const anchorId = state.selectedId || state.homeId || rootId;
    const anchor = state.out.cards.find((c) => c.id === anchorId) || state.out.cards[0];
    state.view.k = k;
    state.view.x = 26 - (anchor ? anchor.x : 0) * k;
    state.view.y = Math.max(18, (r.height - state.out.height * k) / 2);
    applyView();
  } else {
    fitView();
  }

  const ro = new ResizeObserver(() => applyView());
  ro.observe(viewport);

  /* the cached tree is on screen; find out whether a newer one was published */
  if (fromCache) quietRefresh();

  window.addEventListener("hashchange", () => {
    const id = decodeURIComponent(location.hash.replace(/^#/, ""));
    if (id && state.model.byId.has(id) && id !== state.selectedId) select(id, { focus: true, hash: false });
  });
}

boot();
