/**
 * lexicon.js — Kalenjin words used across the site.
 *
 * Sourcing note (keep this honest — it is a heritage document, not a claim of
 * authority): terms below are drawn from published sources on Nandi / Kipsigis /
 * Keiyo / Marakwet / Tugen / Sabaot kinship vocabulary and on Kalenjin naming:
 *
 *   • Naibei Faith K., "A Comparative Study of the Kalenjin Dialects" (2018) —
 *     dialect-by-dialect tables for father / grandfather / grandmother.
 *   • Everyculture.com, "Kalenjin" — chamge greeting, kugo / kogo address.
 *   • Wikipedia, "Kalenjin name" & "Traditional Kalenjin society" — Kip-/Chep-/
 *     Tap- prefixes, arap, oreet (clan), kokwet, ipinda, kaap- ("place of").
 *   • Cheison, S. C., Oratinwek ab Nandi (Nandi clans) — oreet / oratinwek.
 *   • Kutinyon, "Speak fluent Kalenjin — using correct names" — respect names
 *     (makigat, tilya, umama, senge, iyoo, batiem, bomori, akui ...).
 *   • Daniels Anthropology field notes, "Kipsigis Names"; World Athletics,
 *     "Kenya's Special Ks" — birth-name meanings.
 *
 * Kalenjin is a family of dialects, and every family uses these words a little
 * differently. Everything here is editable — correct the file, and the whole
 * site follows.
 */

export const DIALECTS = ["Nandi", "Kipsigis", "Keiyo", "Marakwet", "Tugen", "Sabaot"];

/**
 * Core kinship terms. `terms` is keyed by dialect; a missing dialect falls back
 * to Nandi. `literal` is the plain-English sense, `note` is the cultural gloss.
 */
export const KIN = {
  father: {
    en: "Father",
    terms: {
      Nandi: "Apa / Baaba",
      Kipsigis: "Aboiyo",
      Keiyo: "Baaba / Aboo",
      Marakwet: "Aboo",
      Sabaot: "Baaba / Abaiya",
      Tugen: "Apa",
    },
    literal: "father",
    note: "A son may also address his father with the respect name Bamongo or Aboiyon.",
  },
  mother: {
    en: "Mother",
    terms: {
      Nandi: "Ama / Kamet",
      Kipsigis: "Ama / Kamet",
      Keiyo: "Ama",
      Marakwet: "Ama",
      Sabaot: "Ama",
      Tugen: "Ama",
    },
    literal: "mother",
    note: "Kametab — 'mother of …' — joins a mother's name to her child's.",
  },
  grandfather: {
    en: "Grandfather",
    terms: {
      Nandi: "Kugo / Akui",
      Kipsigis: "Bomori",
      Keiyo: "Kuuko",
      Marakwet: "Kuuko",
      Sabaot: "Kuuko",
      Tugen: "Kugo",
    },
    literal: "grandfather",
    note: "Batany is the grandfather on your father's side; Bokwo or Botich on your mother's side.",
  },
  grandmother: {
    en: "Grandmother",
    terms: {
      Nandi: "Kogo / Batiem",
      Kipsigis: "Patiem",
      Keiyo: "Kogo",
      Marakwet: "Kogo",
      Sabaot: "Kooko",
      Tugen: "Kogo",
    },
    literal: "grandmother",
    note: "A young person greets an elder of this generation: chamge kogo.",
  },
  greatGrandparent: {
    en: "Great-grandparent",
    terms: {
      Nandi: "Makigat",
      Kipsigis: "Makigat",
      Keiyo: "Makigat",
      Marakwet: "Makigat",
      Sabaot: "Makigat",
      Tugen: "Makigat",
    },
    literal: "the one far above",
    note: "A respect name for a great-grandparent of either sex.",
  },
  grandchild: {
    en: "Grandchild",
    terms: {
      Nandi: "Mochogoret",
      Kipsigis: "Mochogoret",
      Keiyo: "Mochogoret",
      Marakwet: "Mochogoret",
      Sabaot: "Mochogoret",
      Tugen: "Mochogoret",
    },
    literal: "the one who carries the name on",
    note: "The name a grandparent uses for a grandchild — the grandparent may not use the child's everyday name.",
  },
  son: {
    en: "Son",
    terms: { Nandi: "Werit", Kipsigis: "Werit", Keiyo: "Werit", Marakwet: "Werit", Sabaot: "Werit", Tugen: "Werit" },
    literal: "child / son",
    note: "Arap, from werit ap — 'son of' — links a man to his father.",
  },
  daughter: {
    en: "Daughter",
    terms: { Nandi: "Chepto", Kipsigis: "Chepto", Keiyo: "Chepto", Marakwet: "Chepto", Sabaot: "Chepto", Tugen: "Chepto" },
    literal: "girl / daughter",
    note: "Chepto ap, worn down to chebo — 'daughter of' — as in Chebo Kipsoi.",
  },
  sonInLaw: {
    en: "Son-in-law",
    terms: { Nandi: "Kapyugoi", Kipsigis: "Kapyugoi", Keiyo: "Kapyugoi", Marakwet: "Kapyugoi", Sabaot: "Kapyugoi", Tugen: "Kapyugoi" },
    literal: "the one brought in",
    note: "The name a father-in-law gives his daughter's husband. A brother-in-law calls him Sandanin.",
  },
  fatherInLaw: {
    en: "Father-in-law",
    terms: { Nandi: "Botoiten", Kipsigis: "Botoiten", Keiyo: "Botoiten", Marakwet: "Botoiten", Sabaot: "Botoiten", Tugen: "Botoiten" },
    literal: "the respected one",
    note: "What a son-in-law calls his wife's father.",
  },
  motherInLaw: {
    en: "Mother-in-law",
    terms: { Nandi: "Iyoo", Kipsigis: "Iyoo", Keiyo: "Iyoo", Marakwet: "Iyoo", Sabaot: "Iyoo", Tugen: "Iyoo" },
    literal: "mother of my wife",
    note: "A daughter-in-law calls her husband's mother Iyoo; the mother-in-law may be Bogine (goat) or Boger (sheep), by the dowry asked.",
  },
  uncleMotherBrother: {
    en: "Uncle (mother's brother)",
    terms: { Nandi: "Umama", Kipsigis: "Umama", Keiyo: "Umama", Marakwet: "Umama", Sabaot: "Umama", Tugen: "Umama" },
    literal: "mother's brother",
    note: "Her male cousins are Abule. The mother's brother holds a special, affectionate place.",
  },
  auntFatherSister: {
    en: "Aunt (father's sister)",
    terms: { Nandi: "Senge", Kipsigis: "Senge", Keiyo: "Senge", Marakwet: "Senge", Sabaot: "Senge", Tugen: "Senge" },
    literal: "father's sister",
    note: "A respect name used by a father's sister toward her brother's children.",
  },
  sisterToBrother: {
    en: "Sister (to a brother)",
    terms: { Nandi: "Mbojo", Kipsigis: "Mbojo", Keiyo: "Mbojo", Marakwet: "Mbojo", Sabaot: "Mbojo", Tugen: "Mbojo" },
    literal: "my sister",
    note: "Brothers and sisters address one another by this name, not by birth name.",
  },
  clanKin: {
    en: "Clan relative",
    terms: { Nandi: "Tilya", Kipsigis: "Tilya", Keiyo: "Tilya", Marakwet: "Tilya", Sabaot: "Tilya", Tugen: "Tilya" },
    literal: "one of my clan",
    note: "Manyun for close clan kin, Ornyon for the distant ones, Konyiteniot for a close relative of another clan.",
  },
  wife: {
    en: "Wife",
    terms: { Nandi: "Kanyun", Kipsigis: "Kanyun", Keiyo: "Kanyun", Marakwet: "Kanyun", Sabaot: "Kanyun", Tugen: "Kanyun" },
    literal: "my wife",
    note: "A second wife is Kwondo; the first senior wife Osotiot.",
  },
  husband: {
    en: "Husband",
    terms: { Nandi: "Kwanin", Kipsigis: "Kwanin", Keiyo: "Kwanin", Marakwet: "Kwanin", Sabaot: "Kwanin", Tugen: "Kwanin" },
    literal: "my man",
    note: "A wife refers to her husband through their child: Obot Kipkoech, 'mother of Kipkoech'.",
  },
};

/** Glossary shown in the side panel. */
export const GLOSSARY = [
  { term: "Kalenjin", gloss: "“I tell you”", cat: "People", note: "From kale, to speak. Adopted in the 1940s–50s as the common name for the Nandi-speaking peoples." },
  { term: "chamge", gloss: "greeting / peace", cat: "Everyday", note: "The everyday greeting. Reply chamge, sometimes more than once. Chamge kogo, chamge kugo to an elder." },
  { term: "mising", gloss: "very much; close friend", cat: "Everyday", note: "Added to a greeting when you mean it." },
  { term: "oreet", gloss: "clan", cat: "Clan & land", note: "Plural oratinwek. A clan is defined by its totem — tiondo. The clan decides who you may marry." },
  { term: "kokwet", gloss: "neighbourhood; its council", cat: "Clan & land", note: "Kokwotinwek in the plural. The elders' council that settled land, disputes and ceremony." },
  { term: "bororiet", gloss: "wider council of kokwotinwek", cat: "Clan & land", note: "The Nandi level above the kokwet; its council was made of elders from the senior age grades." },
  { term: "poiyot ap kokwet", gloss: "spokesman of the kokwet", cat: "Clan & land", note: "Chosen for wisdom and powers of speech; he expressed the council's mind rather than his own." },
  { term: "kaap-", gloss: "the place of, the home of", cat: "Clan & land", note: "Kaapkuugoo — 'grandfather's home' — is what the old Kalenjin still call Mount Elgon. Many family names carry it." },
  { term: "ipinda", gloss: "age set", cat: "Time & ceremony", note: "All boys circumcised together. Age sets were how the Kalenjin counted years." },
  { term: "tumdo", gloss: "initiation", cat: "Time & ceremony", note: "The rite that moved a boy or girl into adulthood; a new name came with it." },
  { term: "muren", gloss: "warrior", cat: "Time & ceremony", note: "The grade a young man entered after initiation, before he became an elder." },
  { term: "arap", gloss: "son of", cat: "Names", note: "From werit ap. Toroitich arap Moi — Toroitich, son of Moi." },
  { term: "Kip-", gloss: "male name prefix", cat: "Names", note: "Kipkoech, Kipsang, Kiplagat. Ki- and Kib- are the worn-down forms." },
  { term: "Chep- / Che-", gloss: "female name prefix", cat: "Names", note: "Chepkoech, Chebet, Chelegat. Tap- belongs to a special class of women's names." },
  { term: "obot", gloss: "mother of …", cat: "Names", note: "A woman is commonly known by her child: Obot Kiplang'at." },
  { term: "chebo", gloss: "daughter of", cat: "Names", note: "From chepto ap — Chebo Kipsoi, daughter of Kipsoi." },
  { term: "kwondo", gloss: "second wife", cat: "Marriage", note: "Osotiot is the senior first wife. Kanyun — my wife." },
  { term: "kapyugoi", gloss: "son-in-law (to father-in-law)", cat: "Marriage", note: "The respectful name given to the man who marries your daughter." },
  { term: "bogine / boger", gloss: "mother-in-law of the goat / of the sheep", cat: "Marriage", note: "Which animal the dowry conversation asked for gives her the name." },
  { term: "makigat", gloss: "great-grandparent", cat: "Respect names", note: "A respect name for the generation three above you." },
  { term: "mochogoret", gloss: "grandchild (to a grandparent)", cat: "Respect names", note: "A grandparent uses this instead of the child's own name." },
  { term: "tilya", gloss: "clan relative", cat: "Respect names", note: "Used between people of the same clan — a bond as strong as blood." },
  { term: "konyiteniot", gloss: "close kin of another clan", cat: "Respect names", note: "The name kept for relatives who married in." },
  { term: "umama", gloss: "mother's brother", cat: "Respect names", note: "A favourite uncle; Abule for the mother's male cousins." },
  { term: "senge", gloss: "father's sister", cat: "Respect names", note: "The aunt's own respect name, used toward her brother's children." },
  { term: "mbojo", gloss: "sister, to her brother", cat: "Respect names", note: "Brothers and sisters use this for one another." },
  { term: "kalenjok", gloss: "“I tell you” (plural)", cat: "People", note: "The form broadcast on wartime radio that helped the name Kalenjin spread." },
  { term: "sirikali", gloss: "government", cat: "Everyday", note: "Borrowed from Swahili, as many Kalenjin everyday words are." },
];

/**
 * Kalenjin birth-name roots. Names are given for the circumstance of the birth,
 * so a name is a small record of what was happening that morning.
 */
export const NAME_ROOTS = [
  { root: "korir", en: "born around dawn, just before the sun" },
  { root: "koech", en: "born at daybreak, about five or six in the morning" },
  { root: "chebii", en: "born in the early morning" },
  { root: "ngeno", en: "born about half past eight, when the goats are waking" },
  { root: "mutai", en: "born in the mid-morning" },
  { root: "bet", en: "born at midday" },
  { root: "ngetich", en: "born as the cattle go out to pasture after milking" },
  { root: "limo", en: "born among the grazing cattle" },
  { root: "ngeny", en: "born when the cattle are at the salt lick" },
  { root: "lagat", en: "born at sunset" },
  { root: "legat", en: "born at sunset" },
  { root: "rono", en: "born at dusk, about five or six in the evening" },
  { root: "rotich", en: "born as the cattle came home for the evening milking" },
  { root: "kirui", en: "born shortly after dark, as people are falling asleep" },
  { root: "kemboi", en: "born in the night" },
  { root: "choge", en: "born near the grain store" },
  { root: "sang", en: "born outdoors" },
  { root: "too", en: "born when there were visitors in the homestead" },
  { root: "keter", en: "born on the verandah" },
  { root: "kurgat", en: "born by the door" },
  { root: "bitok", en: "born on the father's side of the hut" },
  { root: "tum", en: "born during the circumcision ceremonies" },
  { root: "maiyo", en: "born while millet beer was being brewed" },
  { root: "ruto", en: "born away from home, on a journey" },
  { root: "chumba", en: "born near a hospital or town — in the old phrase, 'near the white men'" },
  { root: "kemei", en: "born in a dry season, in drought" },
  { root: "rugut", en: "born during a famine" },
  { root: "talam", en: "born during a swarm of locusts" },
  { root: "sigei", en: "born with no one's help — the mother delivered alone" },
  { root: "kosgei", en: "born after a long labour, or after a long gap between children" },
  { root: "chirchir", en: "born in a hurry, after a short labour" },
  { root: "tanui", en: "did not cry or breathe at birth, then came back" },
  { root: "kitur", en: "born after the parents had given up hoping" },
  { root: "kigen", en: "a long-awaited son, usually after several daughters" },
  { root: "chepngeno", en: "born when the goats are waking" },
];

const PREFIXES = ["chep", "cher", "kip", "kib", "kim", "che", "jep", "je", "ki", "tap", "ka"];

const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z]/g, "");

const ROOT_INDEX = (() => {
  const m = new Map();
  for (const r of NAME_ROOTS) m.set(norm(r.root), r);
  // spelling variants seen in real records
  const alias = {
    chemei: "kemei", chemutai: "mutai", jelagat: "lagat",
    chelagat: "legat", chelegat: "legat", jerono: "rono", cherono: "rono",
    cheruiyot: "kirui", chepkirui: "kirui", chepkoech: "koech",
    chepkorir: "korir", kipkoech: "koech", kipkorir: "korir",
    ngetich: "ngetich", ngeno: "ngeno",
  };
  for (const [k, v] of Object.entries(alias)) {
    if (m.has(v)) m.set(k, m.get(v));
  }
  return m;
})();

/** Special whole-name readings that the prefix rule cannot reach. */
const SPECIAL = {
  cheruiyot: "born when everyone in the homestead was asleep",
};

/**
 * explainName("Chepkorir") ->
 *   { prefix: "Chep-", stem: "korir", meaning: "born around dawn…" }
 * Returns null when nothing is known.
 */
export function explainName(given) {
  const n = norm(given);
  if (!n) return null;
  if (SPECIAL[n]) return { prefix: "", stem: String(given), meaning: SPECIAL[n] };
  if (ROOT_INDEX.has(n)) {
    const r = ROOT_INDEX.get(n);
    return { prefix: prefixOf(given), stem: r.root, meaning: r.en };
  }
  for (const p of PREFIXES) {
    if (!n.startsWith(p) || n.length <= p.length + 2) continue;
    const stem = n.slice(p.length);
    if (ROOT_INDEX.has(stem)) {
      return { prefix: capitalizedPrefix(given, p), stem: ROOT_INDEX.get(stem).root, meaning: ROOT_INDEX.get(stem).en };
    }
  }
  return null;
}

function prefixOf(given) {
  const n = norm(given);
  for (const p of PREFIXES) if (n.startsWith(p) && n.length > p.length + 2) return capitalizedPrefix(given, p);
  return "";
}

function capitalizedPrefix(given, p) {
  const head = String(given).slice(0, p.length);
  return head.charAt(0).toUpperCase() + head.slice(1).toLowerCase() + "-";
}

/** "Kip-" for men, "Chep-" for women, used to explain the naming rule. */
export function namePattern(gender) {
  return gender === "f"
    ? "Chep- / Che- marks a woman's birth name — Chepkorir, Chebet, Chelegat."
    : "Kip- / Ki- marks a man's birth name — Kipkoech, Kipsang, Kiplagat.";
}

/** Term lookup with dialect fallback. */
export function term(key, dialect = "Nandi") {
  const k = KIN[key];
  if (!k) return "";
  return k.terms[dialect] || k.terms.Nandi || "";
}

export function termInfo(key, dialect = "Nandi") {
  const k = KIN[key];
  if (!k) return null;
  return { ...k, word: term(key, dialect), dialect };
}
