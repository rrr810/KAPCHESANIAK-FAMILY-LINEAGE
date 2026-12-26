/**
 * lineage.js — turns a list of people into a laid-out family tree.
 *
 * Pure data in, geometry out: no DOM, no libraries. That means it can be
 * tested headlessly (see tools/validate.mjs) and re-used for the print poster.
 *
 * Model
 *   A "family" is one household: a head person plus the partners married to
 *   them, plus their children (each child is its own family further down).
 *   Households are measured bottom-up, then placed top-down as tidy blocks, so
 *   parents always sit centred over their children and cousins never overlap.
 */

export const GEOM = {
  cardW: 208,
  cardH: 116,
  gap: 10, // between a head and their partner
  sib: 46, // between sibling households
  rowPitch: 176, // between generations
  rootGap: 150, // between separate founding households
  pad: 116,
};

const byBirth = (a, b) => (a.born || 9999) - (b.born || 9999);

export function buildModel(data, opts = {}) {
  const collapsed = opts.collapsed instanceof Set ? opts.collapsed : new Set(opts.collapsed || []);
  const people = (data.people || []).filter((p) => p && p.id);
  const byId = new Map(people.map((p) => [p.id, p]));
  const meta = data.meta || {};
  const surname = String(meta.surname || "").toLowerCase();

  const parentsOf = (p) => [p.father, p.mother].filter((id) => id && byId.has(id));
  const spouseIds = (p) => (p.spouses || []).filter((id) => id && id !== p.id && byId.has(id));

  /* ---- children index ------------------------------------------------ */
  const childrenOf = new Map();
  for (const p of people) {
    for (const pid of parentsOf(p)) {
      if (!childrenOf.has(pid)) childrenOf.set(pid, []);
      childrenOf.get(pid).push(p);
    }
  }
  for (const list of childrenOf.values()) list.sort(byBirth);

  /* ---- couples, and which side carries the line ----------------------- */
  const couples = new Map();
  for (const p of people) {
    for (const sid of spouseIds(p)) {
      const key = [p.id, sid].sort().join("|");
      if (!couples.has(key)) couples.set(key, [p, byId.get(sid)]);
    }
  }

  const designated = new Map(); // personId -> [partner persons]
  const partnerSet = new Set();

  for (const [a, b] of couples.values()) {
    const aRoot = parentsOf(a).length > 0;
    const bRoot = parentsOf(b).length > 0;
    let head;
    if (aRoot !== bRoot) {
      head = aRoot ? a : b;
    } else {
      const aMatch = surname && String(a.family || "").toLowerCase() === surname;
      const bMatch = surname && String(b.family || "").toLowerCase() === surname;
      if (aMatch !== bMatch) head = aMatch ? a : b;
      else if (a.gender !== b.gender) head = a.gender === "m" ? a : b;
      else head = a;
    }
    const partner = head === a ? b : a;
    if (!designated.has(head.id)) designated.set(head.id, []);
    designated.get(head.id).push(partner);
    partnerSet.add(partner.id);
  }
  const isPartner = (id) => partnerSet.has(id);

  /* ---- build the household forest ------------------------------------ */
  const collapsedInfo = new Map();
  const visited = new Set();
  const generationOf = new Map();
  let guard = 0;

  function familyFor(person, depth, lineage) {
    if (guard++ > 100000) throw new Error("lineage: runaway recursion");
    visited.add(person.id);
    generationOf.set(person.id, depth);

    const node = {
      id: "fam:" + person.id,
      head: person,
      partners: (designated.get(person.id) || []).filter((p) => !visited.has(p.id)),
      children: [],
      depth,
      lineage,
    };
    for (const partner of node.partners) {
      visited.add(partner.id);
      if (!generationOf.has(partner.id)) generationOf.set(partner.id, depth);
    }

    // every child of this household, whichever side of the couple bore them
    const kin = [person, ...node.partners].map((p) => p.id);
    const kids = new Map();
    for (const pid of kin) for (const c of childrenOf.get(pid) || []) kids.set(c.id, c);
    const list = [...kids.values()].filter((c) => !kin.includes(c.id)).sort(byBirth);

    if (collapsed.has(person.id) && list.length) {
      node.collapsed = true;
      node.hidden = 0;
      for (const child of list) {
        if (visited.has(child.id)) continue;
        visited.add(child.id);
        node.hidden += 1 + hideSubtree(child);
      }
      collapsedInfo.set(person.id, { collapsed: true, hidden: node.hidden });
      return node;
    }

    const descend = person.lineage !== false;
    for (const child of list) {
      if (visited.has(child.id)) continue;
      if (isPartner(child.id)) {
        // this child married into another household already drawn elsewhere;
        // show them once, as a leaf, so the parents' house still looks whole
        node.children.push(leafFamily(child, depth + 1, lineage));
        visited.add(child.id);
        generationOf.set(child.id, depth + 1);
        continue;
      }
      if (!descend) {
        node.children.push(leafFamily(child, depth + 1, lineage));
        visited.add(child.id);
        generationOf.set(child.id, depth + 1);
        continue;
      }
      node.children.push(familyFor(child, depth + 1, lineage));
    }
    return node;
  }

  function hideSubtree(person) {
    let n = 0;
    const stack = [person.id];
    while (stack.length) {
      const id = stack.pop();
      for (const c of childrenOf.get(id) || []) {
        if (visited.has(c.id)) continue;
        visited.add(c.id);
        n++;
        stack.push(c.id);
      }
      for (const sid of byId.get(id)?.spouses || []) {
        if (visited.has(sid)) continue;
        visited.add(sid);
        stack.push(sid);
      }
    }
    return n;
  }

  function leafFamily(person, depth, lineage) {
    const partners = (designated.get(person.id) || []).filter(
      (p) => !visited.has(p.id) && !isPartner(person.id),
    );
    for (const p of partners) {
      visited.add(p.id);
      generationOf.set(p.id, depth);
    }
    return {
      id: "fam:" + person.id,
      head: person,
      partners: partners.slice(0, 1),
      children: [],
      depth,
      lineage,
      marriedOut: partners.length > 0 && familyDifferent(person, partners[0]),
    };
  }

  const familyDifferent = (a, b) =>
    String(a.family || "").toLowerCase() !== String(b.family || "").toLowerCase();

  const roots = people
    .filter((p) => parentsOf(p).length === 0 && !isPartner(p.id))
    .sort(byBirth);

  const forest = roots.map((r) => familyFor(r, 0, r.lineage !== false));

  // safety net: anyone unreachable (a partner whose head was never drawn, or a
  // record stuck in a parent cycle) gets their own household rather than
  // vanishing — and is checked again in case an earlier stray drew them.
  for (const p of people) {
    if (!visited.has(p.id)) forest.push(familyFor(p, 0, false));
  }

  for (const p of people) {
    const kids = new Set();
    for (const pid of [p.id, ...(p.spouses || [])]) {
      for (const c of childrenOf.get(pid) || []) kids.add(c.id);
    }
    if (kids.size && !collapsedInfo.has(p.id)) collapsedInfo.set(p.id, { collapsed: false, hidden: 0, children: kids.size });
  }

  return {
    meta,
    people,
    byId,
    childrenOf,
    spouseIds,
    forest,
    generationOf,
    collapsedInfo,
    stats: statsOf(people, generationOf, meta),
  };
}

function statsOf(people, generationOf, meta) {
  const gens = [...new Set([...generationOf.values()])].filter((n) => Number.isFinite(n));
  const years = people.map((p) => p.born).filter((y) => Number.isFinite(y));
  const deaths = people.map((p) => p.died).filter((y) => Number.isFinite(y));
  const clans = [...new Set(people.map((p) => p.clan).filter(Boolean))];
  return {
    people: people.length,
    generations: gens.length ? Math.max(...gens) + 1 : 0,
    firstBorn: years.length ? Math.min(...years) : null,
    lastBorn: years.length ? Math.max(...years) : null,
    lastDeath: deaths.length ? Math.max(...deaths) : null,
    living: people.filter((p) => !p.died).length,
    clans,
    surname: meta.surname || "",
  };
}

/* ------------------------------------------------------------------ layout */

export function layout(model, opts = {}) {
  const G = { ...GEOM, ...(opts.geom || {}) };
  let cursor = 0;

  function measure(node) {
    const n = 1 + node.partners.length;
    node.coupleW = n * G.cardW + (n - 1) * G.gap;
    if (!node.children.length) {
      node.blockW = node.coupleW;
      return;
    }
    let kidsW = 0;
    node.children.forEach((k, i) => {
      measure(k);
      kidsW += k.blockW;
      if (i) kidsW += G.sib;
    });
    node.blockW = Math.max(node.coupleW, kidsW);
  }

  function place(node, left, depth) {
    node.left = left;
    node.depth = depth;
    node.y = G.pad + depth * G.rowPitch;

    if (!node.children.length) {
      node.coupleLeft = left + (node.blockW - node.coupleW) / 2;
    } else {
      let kidsW = 0;
      node.children.forEach((k, i) => {
        kidsW += k.blockW;
        if (i) kidsW += G.sib;
      });
      let x = left + (node.blockW - kidsW) / 2;
      for (const kid of node.children) {
        place(kid, x, depth + 1);
        x += kid.blockW + G.sib;
      }
      const first = node.children[0];
      const last = node.children[node.children.length - 1];
      const kidCenter = (centerX(first) + centerX(last)) / 2;
      node.coupleLeft = kidCenter - node.coupleW / 2;
    }
    const min = left;
    const max = left + node.blockW - node.coupleW;
    node.coupleLeft = Math.min(Math.max(node.coupleLeft, min), max);

    node.cards = [node.head, ...node.partners].map((person, i) => ({
      person,
      id: person.id,
      x: node.coupleLeft + i * (G.cardW + G.gap),
      y: node.y,
      w: G.cardW,
      h: G.cardH,
      depth,
      isHead: i === 0,
    }));
  }

  const centerX = (n) => n.coupleLeft + n.coupleW / 2;

  for (const root of model.forest) {
    measure(root);
    place(root, cursor + G.pad, 0);
    cursor += root.blockW + G.rootGap;
  }

  /* ---------------------------------------------------------- connectors */
  const edges = [];
  const cards = [];
  const nodes = [];

  const walk = (node) => {
    nodes.push(node);
    cards.push(...node.cards);

    if (node.partners.length) {
      const head = node.cards[0];
      const barY = node.y + G.cardH + 18;
      const xs = node.cards.map((c) => c.x + c.w / 2);
      // stubs from every card down to the household bar
      node.cards.forEach((c) => {
        edges.push({
          d: `M ${c.x + c.w / 2} ${node.y + G.cardH} L ${c.x + c.w / 2} ${barY}`,
          kind: "union",
          a: node.head.id,
          b: c.person.id,
        });
      });
      edges.push({
        d: `M ${Math.min(...xs)} ${barY} L ${Math.max(...xs)} ${barY}`,
        kind: "union",
        a: node.head.id,
        b: node.partners[0] ? node.partners[0].id : node.head.id,
      });
      node.barY = barY;
    }

    if (node.children.length) {
      const barY = node.barY ?? node.y + G.cardH + 18;
      if (!node.partners.length) {
        edges.push({
          d: `M ${node.cards[0].x + G.cardW / 2} ${node.y + G.cardH} L ${node.cards[0].x + G.cardW / 2} ${barY}`,
          kind: "union",
          a: node.head.id,
          b: node.head.id,
        });
        node.barY = barY;
      }
      const childTopY = node.y + G.rowPitch;
      const busY = childTopY - 26;

      // group children by which mother they came from, so co-wives each get
      // their own drop-line off the household bar
      const groups = new Map();
      for (const kid of node.children) {
        const motherId = kid.head.mother || kid.head.father || "unknown";
        if (!groups.has(motherId)) groups.set(motherId, []);
        groups.get(motherId).push(kid);
      }

      for (const [motherId, group] of groups) {
        const headCenter = node.cards[0].x + G.cardW / 2;
        const motherCard = node.cards.find((c) => c.person.id === motherId);
        const dropX = motherCard ? (headCenter + motherCard.x + G.cardW / 2) / 2 : headCenter;
        const kidXs = group.map((k) => k.cards[0].x + k.cards[0].w / 2);
        const minX = Math.min(dropX, ...kidXs);
        const maxX = Math.max(dropX, ...kidXs);

        edges.push({ d: `M ${dropX} ${barY} L ${dropX} ${busY}`, kind: "drop", a: node.head.id, b: node.head.id });
        if (maxX - minX > 0.5) {
          edges.push({ d: `M ${minX} ${busY} L ${maxX} ${busY}`, kind: "bus", a: node.head.id, b: node.head.id });
        }
        group.forEach((kid, i) => {
          edges.push({ d: `M ${kidXs[i]} ${busY} L ${kidXs[i]} ${childTopY}`, kind: "sib", a: node.head.id, b: kid.head.id });
        });
      }
    }

    node.children.forEach(walk);
  };
  model.forest.forEach(walk);

  const width = Math.max(1, ...cards.map((c) => c.x + c.w)) + G.pad;
  const height = Math.max(1, ...cards.map((c) => c.y + c.h)) + G.pad;

  return { nodes, cards, edges, width, height, geom: G, generations: maxDepth(nodes) + 1 };
}

function maxDepth(nodes) {
  return nodes.reduce((m, n) => Math.max(m, n.depth), 0);
}

/* ------------------------------------------------------------- relations */

const UP = { father: "father", mother: "mother" };

function ancestors(id, model, max = 8) {
  const out = new Map();
  let frontier = [{ id, depth: 0 }];
  while (frontier.length) {
    const next = [];
    for (const { id: pid, depth } of frontier) {
      if (depth >= max) continue;
      const p = model.byId.get(pid);
      if (!p) continue;
      for (const key of ["father", "mother"]) {
        const aid = p[key];
        if (!aid || !model.byId.has(aid) || out.has(aid)) continue;
        out.set(aid, { depth: depth + 1, via: key });
        next.push({ id: aid, depth: depth + 1 });
      }
    }
    frontier = next;
  }
  return out;
}

/**
 * How is `personId` related to `homeId`? Returns an object with an English
 * label, a Kalenjin term key (when we have one) and the chain between them.
 */
export function relationTo(personId, homeId, model) {
  if (!personId || !homeId) return null;
  if (personId === homeId) return { key: "self", en: "This is you", chain: [personId] };

  const person = model.byId.get(personId);
  const home = model.byId.get(homeId);
  if (!person || !home) return null;

  if (model.spouseIds(home).includes(personId)) {
    return {
      key: person.gender === "f" ? "wife" : "husband",
      en: person.gender === "f" ? "Wife" : "Husband",
      chain: [homeId, personId],
    };
  }

  const upPerson = ancestors(personId, model);
  const upHome = ancestors(homeId, model);

  // person is an ancestor of home
  if (upHome.has(personId)) {
    const { depth } = upHome.get(personId);
    const key =
      depth === 1
        ? person.gender === "f"
          ? "mother"
          : "father"
        : depth === 2
          ? person.gender === "f"
            ? "grandmother"
            : "grandfather"
          : "greatGrandparent";
    return { key, en: kinEnglish(key), chain: chainHomeTo(homeId, personId, model) };
  }

  // person is a descendant of home
  if (upPerson.has(homeId)) {
    const { depth } = upPerson.get(homeId);
    if (depth === 1) return { key: person.gender === "f" ? "daughter" : "son", en: person.gender === "f" ? "Daughter" : "Son", chain: [homeId, personId] };
    if (depth === 2) return { key: "grandchild", en: person.gender === "f" ? "Granddaughter" : "Grandson", chain: [homeId, personId] };
    return { key: "descendant", en: "Descendant", chain: [homeId, personId] };
  }

  // nearest common ancestor
  let best = null;
  for (const [aid, info] of upPerson) {
    if (!upHome.has(aid)) continue;
    const total = info.depth + upHome.get(aid).depth;
    if (!best || total < best.total) best = { id: aid, a: info.depth, b: upHome.get(aid).depth, total };
  }
  if (best) {
    const a = best.a; // steps from person up to the shared ancestor
    const b = best.b; // steps from home up to the shared ancestor
    const shared = { sharedAncestor: best.id, up: a, down: b, chain: [personId, best.id, homeId] };
    if (a === 1 && b === 1) return { key: "sibling", en: siblingEn(person, home), ...shared };
    if (a === 1 && b === 2) return { key: "uncleAunt", en: "Aunt" === "" ? "" : uncleAuntEn(person), ...shared };
    if (a === 2 && b === 1) return { key: "nieceNephew", en: nieceNephewEn(person), ...shared };
    if (a === 2 && b === 2) return { key: "cousin", en: "First cousin", ...shared };
    if (a >= 2 && b >= 2) {
      const degree = Math.min(a, b) - 1;
      const removed = Math.abs(a - b);
      return { key: "cousin", en: `${ORDINAL(degree)} cousin${removed ? `, ${removed}× removed` : ""}`, ...shared };
    }
    // one side is an uncle/aunt or niece/nephew two or more generations off
    if (b >= 3 && a <= 2) {
      const label = (person.gender === "f" ? "Great-aunt" : "Great-uncle") + (b > 3 ? " (older)" : "");
      return { key: "uncleAunt", en: label, ...shared };
    }
    if (a >= 3 && b <= 2) return { key: "nieceNephew", en: (person.gender === "f" ? "Great-niece" : "Great-nephew"), ...shared };
    return { key: "kin", en: "Kin", ...shared };
  }

  // married to a blood relative
  for (const sid of model.spouseIds(personId)) {
    const r = relationTo(sid, homeId, model);
    if (r && r.key !== "kin") return { key: "byMarriage", en: "By marriage", chain: [personId, sid, ...r.chain] };
  }

  if (person.clan && home.clan && person.clan === home.clan) {
    return { key: "clanKin", en: "Clan relative", chain: [personId, homeId] };
  }
  return { key: "kin", en: "Relative", chain: [personId, homeId] };
}

function chainHomeTo(homeId, targetId, model) {
  const out = [homeId];
  let cur = homeId;
  for (let i = 0; i < 10; i++) {
    const p = model.byId.get(cur);
    if (!p) break;
    if (p.father && isAncestor(p.father, targetId, model)) cur = p.father;
    else if (p.mother && isAncestor(p.mother, targetId, model)) cur = p.mother;
    else break;
    out.push(cur);
    if (cur === targetId) break;
  }
  return out;
}

function isAncestor(candidate, targetId, model) {
  if (candidate === targetId) return true;
  const p = model.byId.get(candidate);
  if (!p) return true; // unknown parent: assume the line continues
  return [p.father, p.mother].some((id) => (id ? isAncestor(id, targetId, model) : true));
}

function kinEnglish(key) {
  const m = {
    father: "Father",
    mother: "Mother",
    grandfather: "Grandfather",
    grandmother: "Grandmother",
    greatGrandparent: "Great-grandparent",
    grandchild: "Grandchild",
    son: "Son",
    daughter: "Daughter",
    wife: "Wife",
    husband: "Husband",
  };
  return m[key] || key;
}

function siblingEn(person, home) {
  const half = !!(person.father && home.father && person.father !== home.father) || !!(person.mother && home.mother && person.mother !== home.mother);
  const base = person.gender === "f" ? "Sister" : "Brother";
  return half ? base + " (half)" : base;
}

const ORDINAL = (n) => ["", "First", "Second", "Third", "Fourth", "Fifth", "Sixth", "Seventh"][n] || `${n}th`;

function uncleAuntEn(person) {
  return person.gender === "f" ? "Aunt" : "Uncle";
}

function nieceNephewEn(person) {
  return person.gender === "f" ? "Niece" : "Nephew";
}

/**
 * The "home person" — the viewpoint every kinship word is measured from.
 * Prefer an explicit meta.homePerson, then the deepest living adult, so that
 * apa / kugo / kogo read the way a person actually speaks about their family.
 */
export function defaultHome(model) {
  if (model.meta.homePerson && model.byId.has(model.meta.homePerson)) return model.meta.homePerson;
  const now = new Date().getFullYear();
  const adults = model.people.filter((p) => !p.died && (!p.born || p.born <= now - 18));
  const living = model.people.filter((p) => !p.died);
  const pool = adults.length ? adults : living.length ? living : model.people;
  const depth = (p) => model.generationOf.get(p.id) ?? 0;
  return (
    [...pool].sort((a, b) => depth(b) - depth(a) || (b.born || 0) - (a.born || 0))[0]?.id || null
  );
}
