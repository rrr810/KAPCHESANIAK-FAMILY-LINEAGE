/**
 * build-lineage.mjs — builds data/family.json from the 2020 notebook.
 *
 *   node tools/build-lineage.mjs
 *
 * Every person carries `source: "p13"` — the page of the notebook they were read from, photograph at
 * records/raw/p13.jpg. Uncertain readings are written as they appear with [?] in the note, never silently
 * corrected. Where a person was attached to a parent by reasoning rather than by a line on the page
 * (a patronym like "arap Bett", or a page that groups families by residence), the note says so.
 *
 * Phone numbers written on the pages are deliberately NOT copied here: they belong to living people and
 * this file is published. They remain on the original photographs.
 */

import fs from "node:fs";
import path from "node:path";

const SURNAME = "Kapchesaniak";
const HOME = "Kapchesaniak, Nandi Hills";

/* ─────────────────────────────────────────────── tiny authoring helpers */
const p = (name, o = {}, kids = []) => ({ name, ...o, kids });
const w = (name, o = {}, kids = []) => ({ name, wife: true, ...o, kids });

const FEMALE = /^(chep|che|kobot|tap|jep)/i;
const MALE = /^(kip|kib|ki|arap|kap|maina|seroney|muren|barsirian|kobilo)/i;
const FEMALE_NAMES = new Set(
  `elizabeth mary anna annah ruth catherine cathering magdaline salome alice emily dorcas clara jacinta georgina
   dinah rebecca rebeca benina rose lydia esther francisca rachel grace marcella agatha veronika tecla rosebella
   rosaline pauline patrice gertrude leah adah joyce martha helen jane joan magret margaret lillian sarah peris
   violet cordely christina julia nelly rosemary dorathy suzanne susan selina salina agnes beatrice caroline diana
   faith florence gladys hannah irene janet lucy millicent nancy purity teresia winifred mercy naomi tabitha zipporah
   cherop chebet chepkoech chepkemoi chepkirui chelangat chepngetich cherotich chepkosgei chepchirchir chepkorir
   priscillah sally magret flora agnes milka regine josephine damaris zibora marcy nelly jackline angela angelle
   diana juliana scolastica beula phila stella vibiah ambia nusubah judy chelagat chelimo chemeli chebichiy
   chepkemboi cherutol cheptoo chebwambok chepkemei chepkwait kipngetich`
    .split(/\s+/)
    .filter(Boolean),
);
const MALE_NAMES = new Set(
  `philip lucas julius joseph jonathan john simon peter david daniel samuel sammy william christopher moses victor
   brian reuben paul abraham naftali johana gabriel kiprotich thomas elias james george stephen evans amos alexander
   henry isaac ben ezikiel ezekiel philemon daudi job shadrack meshack esau abedy amon michael nicholas sylvester
   pius augustine jacobo barnaba charles robert richard jimmy martin martind noel kiptoo petro kipsang maina seroney
   mathew mark luke ernest benard dennis elijah fredrick gerald harrison innocent josephat kevin lawrence nixon oscar
   patrick raymond sospeter timothy vincent wesley zachariah kipkemboi kipchirchir kipkoech kimutai kibet kiplagat
   kiprono kipsarmai kipkeiyo kibelio kipkoke kiberen gabi kapkoget`
    .split(/\s+/)
    .filter(Boolean),
);

function inferGender(name) {
  const first = String(name).split(/\s+/)[0].replace(/[^A-Za-z']/g, "");
  const low = first.toLowerCase();
  if (FEMALE_NAMES.has(low)) return "f";
  if (MALE_NAMES.has(low)) return "m";
  if (FEMALE.test(first)) return "f";
  if (MALE.test(first)) return "m";
  return "m";
}

/** "p13" is a February page; March is written "mar p4" — the diary restarts numbering each month. */
const normSource = (src) => {
  if (!src) return "";
  const t = String(src).trim();
  return /^(feb|mar)\s/i.test(t) ? t.replace(/\s+/g, " ") : `feb ${t}`;
};

const cleanName = (name) => String(name).replace(/\[\?\]/g, "").replace(/\s+/g, " ").trim();

const slug = (s) =>
  String(s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/* ─────────────────────────────────────────────────────────── the lineage */
/* Chesaniak Kogo — the ancestress the house is named for.                       */
const ROOT = p(
  "Chesaniak Kogo",
  {
    g: "f",
    page: "p8",
    note:
      "The ancestress the house is named for: kaap-chesaniak, 'the home of Chesaniak'. Written: “Chesaniak Kogo hailed[?] from Kinyo[?], a clan known as Sandi[?]. She migrated to Nandi[?], then to Sogola around 17th century.” Her own parents are not recorded.",
  },
  [
    p(
      "Kiboror",
      {
        page: "p9",
        note:
          "Eldest son of Chesaniak Kogo. Had four wives; the page for the second wife is missing from the photographed book.",
      },
      [
        /* ── first wife ─────────────────────────────────────────────── */
      ],
    ),
    p("Kipsarmai", { page: "p9", note: "Son of Chesaniak Kogo. Nothing further recorded yet." }),
    p("Kipkeiyo", { page: "p9", note: "Son of Chesaniak Kogo. Nothing further recorded yet." }),
    p("Kibelio", { page: "p9", note: "Son of Chesaniak Kogo. Nothing further recorded yet." }),
    p("Kipkoke", { page: "p9", note: "Son of Chesaniak Kogo. Nothing further recorded yet." }),
  ],
);

/* Kiboror's four houses. */
ROOT.kids[0].wives = [
  w(
    "Cheptoloe[?]",
    { page: "p9", note: "First wife of Kiboror." },
    [
      p(
        "Chemirmir",
        {
          page: "p11",
          note:
            "Eldest of the first house. His wife is not named on the page, only '1st wife'; a daughter is listed without a name. Left unnamed here rather than guessed.",
        },
        [
          p(
            "Kipsun[?] Chemirmir",
            { page: "p21", note: "Wife: Angany[?]." },
            [
              p("Chebosio[?]", { page: "p21" }),
              p("Cherono Kobot Siarga", { g: "f", page: "p21", note: "Arap Moyo." }),
              p("Christopher Sum", { page: "p21" }),
              p("Jacobo Kiplagat", { page: "p21" }),
              p("Barnaba Kipkimdo[?]", { page: "p21" }),
              p("Charles Kipserem", { page: "p21" }),
              p("Cherugut", { page: "p21", note: "'to Tapngisirei[?]'." }),
              p("Thomas arap Sum", { page: "p21" }),
              p("Cherchangoi", { page: "p21", note: "'to Kapkima[?]'." }),
            ],
          ),
          p(
            "Kipchumba Antony Maina",
            { page: "p21", note: "Wife: Chemagut Kobot …ekwe[?]." },
            [
              p("Augustine", { page: "p21" }),
              p("Anna", { g: "f", page: "p21" }),
              p("Nicholas Chumba", { page: "p21" }),
              p("Sylvester Chumba", { page: "p21" }),
              p("Pius Chumba", { page: "p21" }),
              p("Rosemary Adoi[?]", { g: "f", page: "p21" }),
              p("Dorathy", { g: "f", page: "p21" }),
              p("Kimabusi[?] Chumba", { page: "p21" }),
            ],
          ),

        ],
      ),
      p("Kiprantich", {
        page: "p11",
        note: "Written plainly: “No wife. No children.” The line ends here.",
      }),
    ],
  ),
  w(
    "Tapkeron",
    { page: "p10", note: "Second wife of Kiboror. The page is headed “2nd wife: Tapkeron: siblings” (p10, reread at 8×)." },
    [
      p(
        "Kimanyo Boror",
        { page: "p12", note: "Three wives. Also written Kamanyo and Manyo — his children are the 'arap Manyo'." },
        [
        ],
      ),
      p("Chepngok[?]", { page: "p13", note: "Written: “never had children”." }),
      p(
        "Maina arap Kogo",
        { page: "p13", note: "Wife: Kobot Chemoso[?] Kogo." },
        [
          p("Lea[?] Chemoso", { g: "f", page: "p13" }),
          p("Senge[?] Kobot Kipkurgot Chesainet[?]", { g: "f", page: "p13" }),
        ],
      ),
      p(
        "Kibot Boror",
        {
          page: "p10",
          note:
            "Written 'Kibot Boror' here and 'Kibet Boror' on page 13, where his descendants are listed — hence the many 'arap Bett'.",
        },
        [
        ],
      ),
      p(
        "Arap Boror Agui Lelmokwo[?]",
        { page: "p13", note: "Wife: Tapkurgot[?] Kogo." },
        [
          p("Kobot Chematig[?]", { g: "f", page: "p13" }),
          p("Chelel", { page: "p13" }),
          p("Kiptanui arap Maritim[?]", { page: "p13" }),
        ],
      ),
      p("Kimugun", {
        page: "p10",
        note:
          "Listed here as a son of Kiboror. A different man, 'Kimugun arap Kirwa', appears on page 12 as a son of Kimanyo — kept separate rather than merged.",
      }),
      p("Kobot Chebichiny[?]", {
        g: "f",
        page: "p13",
        note: "Her page is headed but left blank: “1) — 2) —”. A known unknown.",
      }),
      p("Tapnyolei", { g: "f", page: "p14", note: "Heading only — no descendants written yet." }),
      p("Seroney", { page: "p14", note: "Heading only — no descendants written yet." }),
    ],
  ),
  w(
    "Chebutindoi[?]",
    {
      page: "p10",
      note:
        "Third wife. Her name is written twice on the same line, “chebutindoi / chebotoituk” — two spellings of one name, not two women.",
    },
    [
      p(
        "Tabwoko",
        { page: "p14", note: "Wife: Kapkoget[?]. Written *Tabwoko* on both p10 and the p11 summary." },
        [
          p("Kobot Chegambu[?]", { g: "f", page: "p14" }),
          p("Kobot Kipkelgo[?]", { g: "f", page: "p14", note: "Written 'koru' after her name." }),
          p("Kobot Sewerek[?]", { g: "f", page: "p14", note: "Written 'lesses' after her name." }),
          p("Chebangoke[?]", { page: "p14", note: "Written 'koru' after her name." }),
          p("Kiplagat A.", { page: "p14", note: "Recorded as adopted." }),
        ],
      ),
      p("Tabusombu", {
        page: "p14",
        note:
          "Written *Tabusombu* on p10 and in the p11 summary. Wife (or husband?): Kapchemotari[?]. Her house is placed here by the page order, not by an explicit statement.",
      }, [
        p("Simon Kosu[?]", { page: "p14" }),
        p("Catherine Senge", { g: "f", page: "p14" }),
      ]),
      p("Tabusombu[?]", { page: "p10", note: "Second reading of the same name — the p10 list and the p11 summary each write Tabusombu once, so this may be the woman above rather than a second one. Kept separate until the family says; no descendants recorded." }),
      p(
        "Kiprop Cheleguy Boror",
        { page: "p14", note: "Two wives. His children are the 'Cheluguy'." },
        [
          p(
            "Cheptoo Kobot Agui[?] Kapkerter[?]",
            { g: "f", page: "p15" },
            [
              p("Abraham Sang", { page: "p15" }),
              p("John Sang", { page: "p15" }),
              p("Simion Sang", { page: "p15" }),
            ],
          ),
          p(
            "Francisca Sochoi",
            { g: "f", page: "p15", note: "Married to Kirwa." },
            [
              p("Jimmy Kirwa", { page: "p15", late: true }),
              p("Richard Kirwa", { page: "p15" }),
            ],
          ),
          p(
            "Esther Chemuut",
            { g: "f", page: "p17", note: "Married to Philip Chemuut." },
            [p("Annah Chemuut", { g: "f", page: "p17" })],
          ),
          p(
            "Reuben Cheluguy",
            {
              page: "p17",
              note:
                "Two wives. Twelve children by Jane Chesang, two by Ruth Chepngotich — the largest single house in the book.",
            },
            [],
          ),
          p(
            "Mary Tapkheron",
            { g: "f", page: "p18", note: "Married to Sapkenn[?]. Her children were not written down." },
          ),
          p("Paul Kipkurgat Rop", {
            page: "p18",
            note: "Deceased. Written plainly: “never married”. The line ends here.",
          }),
        ],
      ),
      p(
        "Kiprugut Boror Petro arap Tuga",
        {
          page: "p19",
          note:
            "Four wives; died before February 1998. The family is known after him as the 'arap Rugut' — his sons are 'arap Rugut', his grandsons were born Rugut.",
        },
        [],
      ),
      p("Kobot Cheptenges", { g: "f", page: "p13", note: "Nothing further recorded." }),
    ],
  ),
  /* fourth wife — the page is not in the photographed book */
  w("[fourth wife — page missing]", {
    page: "",
    placeholder: true,
    note:
      "Kiboror is recorded as having four wives. Pages 8–10 give the first three; the page naming the fourth was not among the photographs, so her house is empty here rather than invented.",
  }),
];

/* ── Kimanyo's three houses (p12) */
ROOT.kids[0].wives[1].kids[0].wives = [
  w("Tabololei", { page: "p12" }, [
    p("Kaptich arap Manyo", { page: "p22", note: "Two wives. The largest of Kimanyo's houses." }, []),
    p("Kimugun arap Kirwa", {
      page: "p12",
      note: "Also written 'Kimusun arap Kirwa' (p24). Two wives. Not the same man as Kimugun son of Kiboror.",
    }, []),
  ]),
  w("Kobot Kipchebong", { page: "p12" }, [
    p("Kipchebong arap Manyo", { page: "p25", note: "Wife: Kobot Nyaliel[?]." }, [
      p("Dinah Chepngetich", { g: "f", page: "p25" }),
      p("Peris Chepkemboi", { g: "f", page: "p25" }),
      p("Sarah Cherugut", { g: "f", page: "p25" }),
      p("Violet Chepchirchir", { g: "f", page: "p25" }),
    ]),
    p("Kobot Kongoei[?]", { g: "f", page: "p12" }),
  ]),
  w("Tabarno[?]", { page: "p12" }, [
    p("Johana arap Manyo", { page: "p25", note: "Two wives." }, []),
    p("Naftali arap Kirwa", { page: "p25", note: "Wife: Martha Manyo." }, [
      p("Stephen Kirwa", { page: "p25" }),
      p("Jula[?] Cherono", { g: "f", page: "p25" }),
      p("Nelly Sigei", { g: "f", page: "p25" }),
      p("Joyce Chepchirchir", { g: "f", page: "p25" }),
      p("Kinely Metto[?]", { page: "p25" }),
      p("Evans Koech", { page: "p25" }),
    ]),
    p("Chebile[?]", { page: "p12" }),
  ]),
];

/* ── Kubet/Kipet Boror's house — the 'arap Bett' (p13) */
const kipet = ROOT.kids[0].wives[1].kids[3];
kipet.wives = [
  w(
    "Tameresei Kogo[?]",
    { page: "p13" },
    [
      p("Kiptoo Barkudel[?] Bett", {
        page: "p26",
        place: "Kipkenyo",
        note:
          "Written 'Barkudel' on p13 and 'Barkewei' on p26 — the same man. Two wives. His house is at Kipkenyo.",
      }, []),
      p("Kipkorit[?] arap Mugun[?]", { page: "p13" }),
      p("Kobot Chebutindoi[?]", { g: "f", page: "p13" }),
      p("Sani[?] arap Sang", { page: "p13" }),
      p("Petro Kipleting Bett", {
        page: "p27",
        place: "Kipkenyo",
        note: "Written 'Petro Kipleting arap Bett' on both p13 and p27. House at Kipkenyo.",
      }, []),
      p("Kobot Chepsiror[?]", { g: "f", page: "p13" }),
      p("Malakwen Singoei Bett", {
        page: "p28",
        place: "Kiboror",
        note: "Written 'arap Singoei' on both p13 and p28. Two wives; twenty-seven children between them.",
      }, []),
      p("Dorcas Cherop", { g: "f", page: "p13" }),
      p("Arap Kogo", { page: "p13", late: true }),
      p("Gabi arap Bett", {
        page: "p27",
        place: "Kipkenyo",
        note:
          "Not in the list of Kibet Boror's children on p13, but recorded as 'arap Bett' and grouped with his brothers at Kipkenyo. Placed here by the patronymic — needs confirming.",
      }, []),
    ],
  ),
];

/* ── Kiprugut Boror Petro's four houses (p19, p20) */
const kiprugut = ROOT.kids[0].wives[2].kids[4];
kiprugut.wives = [
  w(
    "Chebungei",
    { page: "p19", note: "First wife of Kiprugut (Petro)." },
    [
      p("Salome Chepkerine Lagat", { g: "f", page: "p19" }),
      p("Alice", { g: "f", page: "p19", note: "Surname not recorded." }),
      p("Emily Chesang", { g: "f", page: "p19" }),
      p("Dorcas Chepkinyor", { g: "f", page: "p19" }),
    ],
  ),
  w("Tapsiroroi[?]", {
    page: "p19",
    note: "Second wife. Written: “10 yrs no issues” — ten years, no children.",
  }),
  w(
    "Taptumei Kogo",
    { page: "p19", note: "Third wife; married 1?/12/88." },
    [
      p("Clara Tanui", { g: "f", page: "p19", late: true }),
      p("Mary Rop", { g: "f", page: "p20" }),
      p("John Mokoros Rugut", {
        page: "p02-03",
        place: "Nandi Hills",
        note: "Wife: Magdaline Chenabip Rugut (19?4–2025). House recorded as 'Nandi Hills resident'.",
      }, []),
      p("Simon Kipkemei Kosut", {
        page: "p02-03",
        place: "Nandi Hills",
        note: "Wife: Pauline Kosut (1952–202?).",
      }, []),
      p("Jacinta Choge", { g: "f", page: "p20" }),
      p("Georgina Chepkorir", { g: "f", page: "p19" }),
      p("Peter Kimutai Rugut", { page: "p20" }),
      p("Dinah Chebosukul", { g: "f", page: "p20" }),
    ],
  ),
  w(
    "Cheptabut Kobot Chepkogen",
    { page: "p20", note: "Fourth wife, " + "married up to July 2010." },
    [
      p("Philip Kipchering Rugut", { page: "p20", late: true }),
      p("Lucas Maina Too", { page: "p20" }),
      p("Ruth Tapkeron Chumo", { g: "f", page: "p20", late: true }),
      p("Catherine Senge Sitienei", { g: "f", page: "p20" }),
      p("Julius Kipketer Rugut", { page: "p20" }),
      p("Joseph Kipserem Rugut", { page: "p20" }),
      p("Jonathan Malakwen Rugut", { page: "p20" }),
      p("Agatha Chepkolech Sum", { g: "f", page: "p20" }),
      p("Marcella Chepkogei", { g: "f", page: "p20" }),
      p("Grace Cherotich Koech", { g: "f", page: "p20" }),
    ],
  ),
];

/* ── Reuben Cheluguy (p17) */
const reuben = ROOT.kids[0].wives[2].kids[3].kids[3];
reuben.wives = [
  w(
    "Jane Chesang",
    { page: "p17", note: "First wife of Reuben Cheluguy." },
    [
      p("Rachel Chelimo", { g: "f", page: "p17" }),
      p("Rebecca Cherotich", { g: "f", page: "p17" }),
      p("Benina Cheruto", { g: "f", page: "p17" }),
      p("Joel Kipchirchir", { page: "p17" }),
      p("Daniel Kimutai", { page: "p17" }),
      p("David Kipkoech", { page: "p17" }),
      p("Rose Chebet", { g: "f", page: "p17" }),
      p("Sammy Kipkosgei", { page: "p17" }),
      p("William Bill Kiprusei[?]", { page: "p17" }),
      p("Christopher Kibiluot[?] Bo", { page: "p17" }),
      p("Moses Kiptoo", { page: "p17" }),
      p("Lydia Chepchumba", { g: "f", page: "p17" }),
    ],
  ),
  w("Ruth Chepngotich[?]", { page: "p17", note: "Second wife of Reuben Cheluguy." }, [
    p("Victor Kibet", { page: "p17" }),
    p("Brian Kiprop", { page: "p17" }),
  ]),
];

/* ── Kaptich arap Manyo (p22, p24) */
const kaptich = ROOT.kids[0].wives[1].kids[0].wives[0].kids[0];
kaptich.wives = [
  w("Tabaraimo[?]", { page: "p22" }, [
    p("Cherwon Kaptich", { page: "p22" }),
    p("Kinyor Kaptich", { page: "p22" }),
    p("Kipkeny Kaptich", { page: "p22", born: 1940, died: 2020, note: "1940–2020." }),
    p("Chepkoigei", { g: "f", page: "p22" }),
    p("Veronika Chebarias", { g: "f", page: "p22" }),
    p("Tapmenei", { g: "f", page: "p22" }),
    p("Tapkeron", { g: "f", page: "p22" }),
    p("Joseph Kimingeny", { page: "p22" }),
  ]),
  w("Taprantich", { page: "p22" }, [
    p("Taptalai", { g: "f", page: "p22" }),
    p("Gabriel Kaptich", { page: "p22" }),
    p("Kiprotich Kaptich", { page: "p22" }),
    p("Kimerso[?] Kaptich", { page: "p22", note: "Written 'Chepkurgat' and 'Kimerso' on the same line." }),
    p("Thomas Malakwen Kimiso", { page: "p24", born: 1947, died: 2022, late: true, note: "1947–2022." }),
    p("David Kipsang'a Kaptich", { page: "p22" }),
    p("Elizabeth", { g: "f", page: "p22", note: "Surname not recorded." }),
    p("Mary", { g: "f", page: "p22", note: "Surname not recorded." }),
  ]),
];

/* ── Kimugun/Kimusun arap Kirwa (p24) */
const kimusun = ROOT.kids[0].wives[1].kids[0].wives[0].kids[1];
kimusun.wives = [
  w("Chelel", { page: "p24" }, [
    p("Chelel", { page: "p24", note: "Written with the same name as his mother." }),
    p("Christine Senge", { g: "f", page: "p24" }),
  ]),
  w("Kobot Amsei[?]", { page: "p24", note: "Same name as Kiprop Cheluguy's second wife — possibly two women, possibly one." }, [
    p("Amsei arap Mugun[?]", { page: "p24" }),
    p("Chepkuto", { page: "p24" }),
    p("Nyongo Samoei", { page: "p24" }),
    p("John arap Sang", { page: "p24" }),
    p("Kimingeny", { page: "p24" }),
    p("Peter[?]", { page: "p24", note: "Read with difficulty; no surname recorded." }),
    p("Jane Tabee[?]", { g: "f", page: "p24" }),
    p("Lydian Cherotich", { g: "f", page: "p24" }),
  ]),
];

/* ── Johana arap Manyo (p25) */
const johana = ROOT.kids[0].wives[1].kids[0].wives[2].kids[0];
johana.wives = [
  w("Christina Manyo", { page: "p25" }, [
    p("Shadrack Metto", { page: "p25" }),
    p("Johnathan Metto", { page: "p25" }),
    p("Esau Metto", { page: "p25", late: true }),
    p("Abraham Metto", { page: "p25" }),
  ]),
  w("Cordely Manyo", { page: "p25" }, [
    p("Michael Kipkenabo", { page: "p25" }),
    p("Chepchirchir Zich[?]", { g: "f", page: "p25" }),
    p("Obedy Cherono", { g: "f", page: "p25" }),
    p("Amon Kibet", { page: "p25" }),
  ]),
];

/* ── Kiptoo Barkewei arap Bett (p26) */
const kiptooBett = ROOT.kids[0].wives[1].kids[3].wives[0].kids[0];
kiptooBett.wives = [
  w("Kobot Nyaliel[?]", { page: "p26" }, [
    p("Rosebella", { g: "f", page: "p26", note: "Surname not recorded." }),
    p("Kipserem", { page: "p26" }),
    p("Chemalia", { page: "p26" }),
    p("Barnaba Kipkurgat", { page: "p26" }),
    p("Sigei", { page: "p26" }),
    p("Chepkosgei", { g: "f", page: "p26" }),
    p("Tecla", { g: "f", page: "p26" }),
  ]),
  w("Kobot Chemesunde", { page: "p26" }, [
    p("Chemesunde", { page: "p26" }),
    p("Kipsoimo", { page: "p26" }),
    p("Paul", { page: "p26", note: "Surname not recorded." }),
    p("Rosaline", { g: "f", page: "p26" }),
    p("Pauline", { g: "f", page: "p26" }),
    p("Patrice", { g: "f", page: "p26" }),
  ]),
];

/* ── Petro Kipleting arap Bett (p27) */
const petroBett = ROOT.kids[0].wives[1].kids[3].wives[0].kids[4];
petroBett.wives = [
  w("Salome Cheruto", { page: "p27" }, [
    p("Julia Simatei", { g: "f", page: "p27" }),
    p("Philip Letting", { page: "p27", born: 1958, note: "2/8/1958 – 16/12/2024[?]. The death date sits in a crowded hand; it reads 16/12/2024 but may be 19/12/2021. Awaiting the family's word." }),
    p("Loah Tanui", { g: "f", page: "p27" }),
    p("Daniel Rotich", { page: "p27" }),
    p("Dinah Letting", { g: "f", page: "p27" }),
    p("Abel Letting", { page: "p27", late: true }),
    p("Emily Chepkwiyot", { g: "f", page: "p27" }),
    p("Martha Chelimo", { g: "f", page: "p27" }),
    p("Helen Serem", { g: "f", page: "p27" }),
  ]),
];

/* ── Malakwen Singoei Bett (p28, p29) */
const malakwen = ROOT.kids[0].wives[1].kids[3].wives[0].kids[6];
malakwen.wives = [
  w("Jane Singoei", { page: "p28", note: "Written '(Esilings?)' after her name." }, [
    p("Esther Temutai", { g: "f", page: "p28" }),
    p("Christine Chebaskwony", { g: "f", page: "p28" }),
    p("Sarah Kilel", { g: "f", page: "p28" }),
    p("Joseph Cheruiyot", { page: "p28" }),
    p("Elud[?] Chepkwony", { page: "p28" }),
    p("Rosy Chemwor", { g: "f", page: "p28" }),
    p("Shadrack Chepkwony", { page: "p28" }),
    p("Meshack Chepkwony", { page: "p28" }),
    p("Silah Bett", { page: "p28" }),
    p("Peter Kiprop", { page: "p28" }),
    p("Job Kimurgor", { page: "p28" }),
    p("Jepketer Bore", { page: "p28" }),
    p("Jerotich", { g: "f", page: "p28" }),
  ]),
  w("Rebeca Singoei", { page: "p28" }, [
    p("Elizabeth Mitei", { g: "f", page: "p28" }),
    p("Daudi Kosgei", { page: "p28", note: "Written 'Mwalimu' — teacher." }),
    p("Lydia Chepkoiya[?]", { g: "f", page: "p28" }),
    p("Philemon Singoei", { page: "p28" }),
    p("Ben Kosgei", { page: "p28" }),
    p("Isaac Kosgei", { page: "p28" }),
    p("Henry Cheruiyot", { page: "p28" }),
    p("Selina Naibei", { g: "f", page: "p28" }),
    p("Emily Singoei", { g: "f", page: "p28" }),
    p("Samwel Too", { page: "p28" }),
    p("John Kosgei", { page: "p28" }),
    p("Sosthen Cheruiyot", { page: "p28" }),
    p("Ezekiel Kanus", { page: "p28" }),
    p("Peres Bett", { page: "p28" }),
  ]),
];

/* ── Gabi arap Bett (p27) */
const gabi = ROOT.kids[0].wives[1].kids[3].wives[0].kids[9];
gabi.wives = [
  w("Lydia Sang", { page: "p27" }, [
    p("Kiprugut Kebenei Sang", { page: "p27" }),
    p("Susana Cheruto Rutich[?]", { g: "f", page: "p27" }),
  ]),
  w("Hellena Sang", { page: "p27" }, [
    p("Chebet Sang", { g: "f", page: "p27" }),
    p("Kibungei Sang", { page: "p27" }),
  ]),
  w("Eunice Sang", { page: "p27" }, [
    p("Kipchumba Sang Nicholas", { page: "p27" }),
    p("Kipkoech Sang Cornelius", { page: "p27" }),
    p("Milka Chebet Sang", { page: "p27" }),
  ]),
];

/* ── John Mokoros Rugut (p02-03) */
const mokoros = kiprugut.wives[2].kids[2];
mokoros.wives = [
  w("Magdaline Chenabip Rugut", { page: "p02-03", note: "Born 19?4, died 2025 — the decade digit is not legible." }, [
    p("Gertrude Chepkemboi", { g: "f", page: "p02-03" }),
    p("Leah Cherono", { g: "f", page: "p02-03" }),
    p("Abraham Kipchumba", { page: "p02-03" }),
    p("Amos Kiprop", { page: "p02-03" }),
    p("Adah Chepkoech", { g: "f", page: "p02-03" }),
    p("Rose Chebichiy", { g: "f", page: "p02-03" }),
    p("Ruth Chelagat", { g: "f", page: "p02-03" }),
  ]),
];

/* ── Simon Kipkemei Kosut (p02-03) */
const kosut = kiprugut.wives[2].kids[3];
kosut.wives = [
  w("Pauline Kosut", { page: "p02-03", note: "1952–202?." }, [
    p("Alexander Kiptarbai[?]", { page: "p02-03" }),
    p("Victor Kiplagat", { page: "p02-03" }),
    p("Paul Kimurgor", { page: "p02-03" }),
    p("Henry Kibet", { page: "p02-03" }),
    p("Magret Chiri[?]", { g: "f", page: "p02-03" }),
    p("Joyce Cherobon", { g: "f", page: "p02-03" }),
  ]),
];

/* ── Kiberen arap Rugut (p02-03) — attached by patronymic */
const kiberen = p(
  "Kiberen arap Rugut",
  {
    page: "p02-03",
    note:
      "Recorded twice in the book: in the Rugut house list (feb p2–3) and among the children of Arap Boror (feb p13, reread at 8×). Treated as one man and hung from Arap Boror, who is a son of Kiboror — so Kiberen is a great-grandson of Kiboror's line, not a son of Kiprugut. If the family says he was Kiprugut's son, one line in the builder moves the whole household.",
  },
  [],
);
kiberen.wives = [
  w("Besilisa Rugut", { page: "p02-03" }, [
    p("Martind[?] Cherobon", { page: "p02-03" }),
    p("Simon Kibet", { page: "p02-03" }),
    p("Noel Kimanyo[?]", { page: "p02-03" }),
    p("Ann Sigei", { g: "f", page: "p02-03" }),
    p("Rose Kiri[?]", { g: "f", page: "p02-03" }),
    p("Lillian Chelimo", { g: "f", page: "p02-03" }),
    p("Jane Chepkemei", { g: "f", page: "p02-03" }),
    p("Joan Chepkosgei", { g: "f", page: "p02-03" }),
    p("Magret Cheburombor[?]", { g: "f", page: "p02-03" }),
  ]),
];


/* ══════════════════════════════════════════════════════════════════════════════
   MARCH PAGES — the diary restarts its numbering each month, so these are
   "mar p1", "mar p4" … and are NOT the February pages of the same number.
   Photographs: records/raw/mar-p01.jpg … mar-p12.jpg (missing: mar p2, mar p8).
   ══════════════════════════════════════════════════════════════════════════════ */

const index = new Map();
(function walk(node) {
  if (!node) return;
  if (node.name && !index.has(cleanName(node.name))) index.set(cleanName(node.name), node);
  for (const wife of node.wives || []) walk(wife);
  for (const kid of node.kids || []) walk(kid);
})(ROOT);

const at = (name) => {
  const node = index.get(cleanName(name));
  if (!node) throw new Error(`build-lineage: no such person in the tree — "${name}"`);
  return node;
};

/* Kiberen arap Rugut belongs to Arap Boror's household, not Kiprugut's (feb p13). */
index.get(cleanName("Arap Boror Agui Lelmokwo[?]")).kids.push(kiberen);

/* mar p1 · MUKUNDOI RESIDENTS — Kibet Boror's second son, written in full at last */
at("Kipkorit arap Mugun").place = "Mukundoi";
at("Kipkorit arap Mugun").note =
  "Written 'Kipkorir arap Mugun Bett' on mar p1, where his house at Mukundoi is recorded. Second son of Kibet Boror (feb p13).";
at("Kipkorit arap Mugun").wives = [
  w("Rebecca Mugun", { page: "mar p1" }, [
    p("Samuel Kimeli Korir", { page: "mar p1" }),
    p("Thomas Kiplagat", { page: "mar p1" }),
    p("Willy Kipkoech", { page: "mar p1" }),
    p("Priscillah", { g: "f", page: "mar p1" }),
    p("Jacob Kipiel", { page: "mar p1" }),
    p("Benjamin Kipyego", { page: "mar p1" }),
    p("David Kipkurgat", { page: "mar p1" }),
    p("Dorcas Cherop", { g: "f", page: "mar p1" }),
  ]),
];

/* mar p1 · LELWAK RESIDENTS — Arap Boror's son */
at("Kiptanui arap Maritim").place = "Lelwak";
at("Kiptanui arap Maritim").wives = [
  w("Anna Cheptabut", { page: "mar p1" }, [
    p("Jackson Kiprono", { page: "mar p1" }),
    p("Vincent Kiptum", { page: "mar p1" }),
    p("Sally Cherotich", { g: "f", page: "mar p1" }),
    p("Esau Kimisik", { page: "mar p1" }),
    p("Sylvester Kipchumba", { page: "mar p1" }),
    p("David Kipkemboi", { page: "mar p1" }),
    p("Evangeline[?] Chepkoech", { g: "f", page: "mar p1" }),
    p("Rose Chepkogei", { g: "f", page: "mar p1" }),
  ]),
];

/* ─────────────────────────── mar p3 · the sons of Kiprugut and their children */

at("Peter Kimutai Rugut").wives = [
  w("Rosebella Rugut", { page: "mar p3" }, [
    p("Felix Kipkorir Mutai", { page: "mar p3" }),
    p("Esther Chemesunde", { g: "f", page: "mar p3" }),
    p("Aron Kipngetich Mutai", {
      page: "mar p3",
      note: "The book writes 'Kipngatiuk' on mar p3 but 'Aron Kipngetich' at No. 37 in the mar p12 summary and again in the mar summary list — and the family confirms Kipngetich. Primary spelling follows the two clear readings. Aron on every page, not Aaron.",
    }),
    p("Albert[?] Kipkosgei Rugut", {
      page: "mar p3",
      note: "Read as 'Adgeth Kiplkosgei Rugut' on mar p3, but the mar p12 summary lists 'Albert Kipkosgei'. The summary is probably right.",
    }),
    p("Anna Cheruto", { g: "f", page: "mar p3" }),
    p("Franco Mutai", { page: "mar p3" }),
  ]),
];

at("Philip Kipchering Rugut").wives = [
  w("Romana", { page: "mar p3" }, [
    p("Joyce Chebwambok", { g: "f", page: "mar p3" }),
    p("Kipngetich", { page: "mar p3" }),
    p("Mary", { g: "f", page: "mar p3" }),
    p("Angelle Chepkoech", { g: "f", page: "mar p3" }),
    p("Chebet", { g: "f", page: "mar p3", note: "Written 'Chebel' on mar p3, 'Chebet' on mar p12." }),
  ]),
];

at("Lucas Maina Too").wives = [
  w("Rosebella Too", { page: "mar p3" }, [
    p("Irene Chepkoech", { g: "f", page: "mar p3" }),
    p("Abraham Kipleting", { page: "mar p3" }),
    p("Solomon Kipruto", { page: "mar p3" }),
    p("John Tom Kipkorir", { page: "mar p3" }),
    p("Dorcas Chebet", { g: "f", page: "mar p3" }),
    p("Damaris Chemutai", { g: "f", page: "mar p3" }),
  ]),
];

at("Julius Kipketer Rugut").wives = [
  w("Ann Chepkosgei Rugut", { page: "mar p3" }, [
    p("Aron Kipruto Ketter", { page: "mar p3" }),
    p("Susan Chepkoech", { g: "f", page: "mar p3" }),
    p("Faith Chemurgor", { g: "f", page: "mar p3" }),
    p("Abraham Kiplimo Ketter", { page: "mar p3" }),
  ]),
];

/* ─────────────────────────── mar p4 */
at("Joseph Kipserem Rugut").wives = [
  w("Esther Rugut", { page: "mar p4" }, [
    p("Judy Chepkoech", { g: "f", page: "mar p4" }),
    p("Priscillah Chepleting", { g: "f", page: "mar p4" }),
    p("Silas Kipkorir", { page: "mar p4" }),
    p("Alice Chepngetich", { g: "f", page: "mar p4" }),
    p("Samson Kiptoo", { page: "mar p4" }),
  ]),
];

at("Jonathan Malakwen Rugut").wives = [
  w("Susane Rugut", { page: "mar p4" }, [
    p("Robert Kipchumba Kidur", { page: "mar p4" }),
    p("Irene Cherono", { g: "f", page: "mar p4" }),
    p("Gladys Cherop", { g: "f", page: "mar p4" }),
    p("Isaac Kipkosgei", { page: "mar p4" }),
    p("Mercy Chepkemoi", { g: "f", page: "mar p4" }),
    p("Emmanuel Kiplagat", { page: "mar p4" }),
    p("Deni[?] Kimutai", { page: "mar p4" }),
  ]),
];

/* ═══════════════════════════════════════════════ the daughters' wing, mar p6–11
   Each daughter is already a child of Kiprugut; here she gets her husband (named
   only as "married to X" on the page) and her own children. */

at("Salome Chepkerine Lagat").place = "Chepkorgaiye";
at("Salome Chepkerine Lagat").partner = "Lagat";
at("Salome Chepkerine Lagat").partnerNote =
  "Married in. The page writes her as 'Salome Chepkerine Lagat (Chebaskwony)' with residence at Chepkorgaiye.";
at("Salome Chepkerine Lagat").kids = [
  p("Kiprotich", { page: "mar p6", late: true }),
  p("Priscillah Chesimo", { g: "f", page: "mar p6" }),
  p("Philimon Kiplimo", { page: "mar p6" }),
  p("Rosaline Chepkemei", { g: "f", page: "mar p6" }),
];

at("Alice").place = "Kitale";
at("Alice").partner = "Chemiron";
at("Alice").note = "Written 'Alice Chepkolel Chemiron = Kitale' on mar p6 — she married into a family at Kitale.";
at("Alice").kids = [
  p("Vibiah Cheptoo", { g: "f", page: "mar p6" }),
  p("Isaac Kiprop", { page: "mar p6" }),
  p("Ambia Chepkwech", { g: "f", page: "mar p6" }),
  p("Nicholas Kipchirchir", { page: "mar p6" }),
  p("Chebet", { g: "f", page: "mar p6" }),
];

at("Emily Chesang").partner = "Stanley Barmoko Egoyo";
at("Emily Chesang").partnerNote = "Recorded as 'married to Stanley Barmoko Egoyo — Border'.";
at("Emily Chesang").kids = [
  p("Chelagat", { g: "f", page: "mar p6" }),
  p("Nusubah[?] Cheruto Bue", { g: "f", page: "mar p6", late: true }),
  p("Benjamin", { page: "mar p6" }),
  p("David", { page: "mar p6" }),
  p("Elind[?]", { page: "mar p6" }),
  p("Kiptoo", { page: "mar p6" }),
];

at("Dorcas Chepkinyor").partner = "Arap Misoi";
at("Dorcas Chepkinyor").partnerNote =
  "Recorded as 'married to Arap Misoi' — that is 'son of Misoi', so his own name is not written.";
at("Dorcas Chepkinyor").kids = [
  p("Kiprotich", { page: "mar p6" }),
  p("Nulah", { g: "f", page: "mar p6" }),
  p("Chepkemboi", { g: "f", page: "mar p6" }),
  p("Cheruto", { g: "f", page: "mar p6" }),
  p("Alfred Kipkimo", { page: "mar p6" }),
  p("Kipketing", { page: "mar p6" }),
  p("Chepkosgei", { g: "f", page: "mar p6" }),
  p("Chepkwait[?]", { g: "f", page: "mar p6", note: "Written over the calendar strip; the last name is not certain." }),
];

at("Clara Tanui").partner = "Alexander Tanui";
at("Clara Tanui").kids = [
  p("Julius", { page: "mar p7" }),
  p("Angela", { g: "f", page: "mar p7" }),
  p("Stephen Lel", { page: "mar p7" }),
  p("Jane Lel", { g: "f", page: "mar p7" }),
  p("Alfred Lel", { page: "mar p7" }),
  p("Leah Lel", { g: "f", page: "mar p7" }),
  p("Agatha", { g: "f", page: "mar p7", note: "Written 'Agatha sister' — possibly a sister of the house rather than a daughter." }),
  p("Lucy", { g: "f", page: "mar p7" }),
  p("Vaschalis[?] Lel", { g: "f", page: "mar p7" }),
  p("Francis Lel", { page: "mar p7", late: true }),
  p("Mathias Lel", { page: "mar p7", late: true }),
  p("Jacob Lel", { page: "mar p7", note: "One of twins." }),
  p("Mike Lel", { page: "mar p7", note: "One of twins." }),
  p("Zacharia Lel", { page: "mar p7" }),
];

at("Mary Rop").partner = "Simon Rop";
at("Mary Rop").partnerBorn = 1933;
at("Mary Rop").partnerDied = 2025;
at("Mary Rop").kids = [
  p("Esther Chemeli", { g: "f", page: "mar p7" }),
  p("David Sang", { page: "mar p7" }),
  p("Rosa Rop", { g: "f", page: "mar p7" }),
  p("Juliana Sawe", { g: "f", page: "mar p7" }),
  p("Solomon Sang", { page: "mar p7" }),
  p("Cornelious Lel[?]", { page: "mar p7" }),
  p("Abraham Tuwei", { page: "mar p7" }),
  p("Susan Kurgat", { g: "f", page: "mar p7", note: "Written 'Dr.' after her name." }),
  p("Ambrose Sang", { page: "mar p7" }),
  p("Elizabeth Sang", { g: "f", page: "mar p7" }),
  p("John Sang", { page: "mar p7" }),
  p("Julius Sang", { page: "mar p7" }),
  p("Diana Sang", { g: "f", page: "mar p7" }),
];

at("Jacinta Choge").partner = "Dominic Choge";
at("Jacinta Choge").kids = [
  p("Scolastica Chebet", { g: "f", page: "mar p9" }),
  p("Pascal Kipkorir", { page: "mar p9" }),
  p("Roberth Kipchumba", { page: "mar p9" }),
  p("Kipmutai Kipiel", { page: "mar p9" }),
  p("Alfred Kipyego Too", { page: "mar p9" }),
  p("Julius Too", { page: "mar p9" }),
  p("Januarius Too", { page: "mar p9" }),
  p("Susan Surian[?]", { g: "f", page: "mar p9" }),
];

at("Georgina Chepkorir").note =
  "Written 'Georgina Chepkorir sister' on mar p9 — the word 'sister' is on the page and its meaning is not certain.";
at("Georgina Chepkorir").kids = [
  p("Chebulei", { g: "f", page: "mar p9" }),
  p("Kibet", { page: "mar p9" }),
  p("Kilele", { page: "mar p9" }),
];

at("Dinah Chebosukul").partner = "Busienei";
at("Dinah Chebosukul").partnerNote = "Recorded as 'married to Busienei' — a family name only.";
at("Dinah Chebosukul").kids = [
  p("Chesang", { page: "mar p9" }),
  p("Denis Kiprono", { page: "mar p9" }),
  p("Chepchirchir", { g: "f", page: "mar p9" }),
  p("Chebwot", { g: "f", page: "mar p9" }),
  p("Judy", { g: "f", page: "mar p9" }),
];

at("Ruth Tapkeron Chumo").place = "Tikiroyo";
at("Ruth Tapkeron Chumo").partner = "Christopher Chumo";
at("Ruth Tapkeron Chumo").kids = [
  p("Rose Chepkemoi", { g: "f", page: "mar p10" }),
  p("Denis Kiprono", { page: "mar p10" }),
  p("Agatha Cherutol", { g: "f", page: "mar p10" }),
  p("Felix Kwech", { page: "mar p10" }),
  p("John Koech", { page: "mar p10" }),
  p("Stephen Koech", { page: "mar p10" }),
  p("Alfred Kiplagat", { page: "mar p10" }),
  p("Sally Chebichiy", { g: "f", page: "mar p10" }),
  p("Magret Chumo", { g: "f", page: "mar p10" }),
  p("Joyce Chembon[?]", { g: "f", page: "mar p10" }),
  p("Flora Chebet", { g: "f", page: "mar p10" }),
  p("Esther Chesang", { g: "f", page: "mar p10" }),
  p("Agnes Chemutai", { g: "f", page: "mar p10" }),
];

at("Catherine Senge Sitienei").partner = "Vincent Sitienei";
at("Catherine Senge Sitienei").partnerNote = "Recorded as 'Vincent Sitienei (Kamondi) — Emdin'.";
at("Catherine Senge Sitienei").kids = [
  p("Regine Chepkemboi", { g: "f", page: "mar p10" }),
  p("Musa Kipkoech", { page: "mar p10" }),
  p("Milka Cheptoo", { g: "f", page: "mar p10" }),
  p("Josephine Chepngetich", { g: "f", page: "mar p10", late: true }),
  p("Noah Kipkoech", { page: "mar p10" }),
  p("Susan Chebwambok", { g: "f", page: "mar p10" }),
  p("Cyrus Kirwa", { page: "mar p10" }),
  p("William Kiprono", { page: "mar p10" }),
  p("Reuben Kiplagat", { page: "mar p10" }),
  p("Daniel Kipklozer[?]", { page: "mar p10" }),
  p("Victor Kibet", { page: "mar p10" }),
];

at("Marcella Chepkogei").place = "Kamelo";
at("Marcella Chepkogei").partner = "Thomas Sugut";
at("Marcella Chepkogei").kids = [
  p("Nelly Chepkorir", { g: "f", page: "mar p11" }),
  p("Jackline Chemutai", { g: "f", page: "mar p11" }),
  p("Zibora Chemeli", { g: "f", page: "mar p11" }),
  p("Marcy Cheruto", { g: "f", page: "mar p11" }),
  p("Enock Kiplagat", { page: "mar p11" }),
  p("Emmanuel Kiprotich", { page: "mar p11" }),
  p("Drubena Chepngetich", { g: "f", page: "mar p11" }),
];

at("Grace Cherotich Koech").place = "Chemenei Kaburini";
at("Grace Cherotich Koech").partner = "Joseph Koech";
at("Grace Cherotich Koech").kids = [
  p("Jackline Chepkorir", { g: "f", page: "mar p11" }),
  p("Noah Kipruto", { page: "mar p11" }),
  p("Hosea Kipchirchir", { page: "mar p11" }),
  p("Phila Chelimo", { g: "f", page: "mar p11" }),
  p("Ruth Chemeli", { g: "f", page: "mar p11" }),
  p("Beula Chemutai", { g: "f", page: "mar p11" }),
];

/* ─────────────────────────────────────────────────────────────────────────────
   Households the March pages record WITHOUT saying whose children they are.
   They are not attached to anyone in the tree — inventing a parent would be a
   guess. They live in meta.unplaced and are listed in the About panel.
   ───────────────────────────────────────────────────────────────────────────── */
const UNPLACED = [
  {
    name: "Nicholas Talam",
    page: "mar p4",
    wife: "Flomena Talam",
    note: "Written between the sons of Kiprugut but with no 'arap' and no stated parent. Possibly a son-in-law.",
    children: ["Ambrose Tarus", "Christine Chepkemoi", "Athanus Tarus", "Viola Chepleting", "Tecla Chelimo", "Margaret Cherotich"],
  },
  {
    name: "Sylvester Kimugei Chemirmir Chumba",
    page: "mar p4",
    wife: "Ascar Chumba",
    note: "Carries both 'Chemirmir' and 'Chumba' — probably of Chemirmir's line (Kiboror's eldest son), but the page does not say.",
    children: ["Caroline Chumba", "Emmanuel Kipkosgei", "Lillian Chumba", "Edwin Kiprop", "Stella Chemeli"],
  },
  {
    name: "Pius Chumba",
    page: "mar p5",
    wife: "Helen Chumba",
    note: "Recorded on the page before Kiprugut's daughters' wing. Same 'Chumba' house as above.",
    children: ["Susan Cheptoo", "Elia Kimaru", "Maryline Cherobon", "Merdy[?] Chepkoech", "Faith Chepkorir"],
  },
  {
    name: "Stephen Kimaguti Chumba",
    page: "mar p5",
    wife: "Alphina Chebotip Chumba",
    note: "As above — the Chumba household, link to Kiboror's line not stated.",
    children: [
      "Victorine Chemutai",
      "Joan Chebet",
      "Rhoda Chepkosgei",
      "Amos Kipkoech",
      "Hoseah Kiptoo",
      "Abigail Chepleting",
      "Francisca Chelimo",
      "Noel Kimeli",
      "Anthony Kipchumba (Jnr)",
    ],
  },
];

/* ─────────────────────────────────────────────────────────────────────────────
   The four households above are written in the notebook with no stated parent.
   They are drawn under Kiprugut arap Tuga — the head of the pages they appear on —
   because leaving them out loses real people, and they carry `provisional: true`:
   a dashed amber card, a "?" badge, and a panel that says the link is inferred.
   Correct it in one line when the family settles it.
   ───────────────────────────────────────────────────────────────────────────── */
for (const household of UNPLACED) {
  at("Kiprugut Boror Petro arap Tuga").kids.push(
    p(
      household.name,
      {
        page: household.page,
        provisional: true,
        note: `${household.note} Placed provisionally under Kiprugut arap Tuga so that nothing is lost — the notebook never says whose child he is.`,
      },
      [],
    ),
  );
  const head = at("Kiprugut Boror Petro arap Tuga").kids.at(-1);
  head.wives = [
    w(
      household.wife,
      { page: household.page, provisional: true },
      household.children.map((child) => p(child, { page: household.page })),
    ),
  ];
}

const people = [];
const used = new Map();

function uniqueId(given, born, suffix) {
  const base = slug(given).slice(0, 34) + (born ? "-" + born : "") + (suffix ? "-" + suffix : "");
  let id = base || "person";
  let n = 2;
  while (used.has(id)) id = `${base}-${n++}`;
  used.set(id, true);
  return id;
}

function storyOf(node) {
  const uncertain = /\[\?\]/.test(node.name);
  const bits = [];
  if (node.died && node.born) bits.push(`${node.born}–${node.died}.`);
  else if (node.died) bits.push(`Died ${node.died}.`);
  else if (node.late) bits.push("Deceased — year not recorded.");
  if (uncertain) bits.push("Reading uncertain — marked [?] where the handwriting is unclear.");
  if (node.note) bits.push(node.note);
  return bits.join(" ");
}

function emit(node, father, mother, asWife = false) {
  const female = node.wife ? true : node.g ? node.g === "f" : inferGender(node.name) === "f";
  const id = uniqueId(cleanName(node.name), node.born);
  const person = {
    id,
    given: cleanName(node.name),
    family: node.wife || node.outside ? "" : SURNAME,
    gender: female ? "f" : "m",
    born: node.born ?? null,
    died: node.died ?? null,
    deceased: Boolean(node.died || node.late),
    place: node.place || "",
    clan: "",
    ipinda: "",
    father: father || null,
    mother: mother || null,
    spouses: [],
    photo: "",
    story: storyOf(node),
    source: normSource(node.page),
    ...(node.placeholder ? { placeholder: true } : {}),
    ...(node.provisional ? { provisional: true } : {}),
  };
  people.push(person);

  /* a daughter's husband: the notebook writes "married to X", so X becomes a real (married-in) card */
  let partnerId = null;
  if (node.partner) {
    partnerId = uniqueId(cleanName(node.partner), null);
    people.push({
      id: partnerId,
      given: cleanName(node.partner),
      family: "",
      gender: female ? "m" : "f",
      born: node.partnerBorn ?? null,
      died: node.partnerDied ?? null,
      deceased: Boolean(node.partnerDied),
      place: node.partnerPlace || "",
      clan: "",
      ipinda: "",
      father: null,
      mother: null,
      spouses: [id],
      photo: "",
      story: node.partnerNote || "Married in — the notebook records the marriage, not this person's own family.",
      /* the marriage is written on the page that lists the children, not on the wife's own page */
      source: normSource(node.partnerPage || node.kids?.[0]?.page || node.page),
    });
    person.spouses.push(partnerId);
  }

  /* wives: each one a person, each one's children mothered by her */
  for (const wife of node.wives || []) {
    const wid = emit(wife, null, null, true);
    const wifePerson = people.find((x) => x.id === wid);
    wifePerson.spouses.push(id);
    person.spouses.push(wid);
    for (const kid of wife.kids || []) emit(kid, person.gender === "m" ? id : null, wid);
  }

  /* children without a named other parent (a wife's children belong to her husband's loop) */
  if (asWife) return id;
  for (const kid of node.kids || []) {
    if (person.gender === "m") emit(kid, id, partnerId);
    else emit(kid, partnerId, id);
  }
  return id;
}

emit(ROOT, null, null);

/* lineages that reached the notebook only as a married-out house */
const marriedOut = [
  { name: "Philip Chemuut", page: "p17", spouseOf: "esther-chemuut" },
  { name: "Kirwa", page: "p15", spouseOf: "francisca-sochoi" },
  { name: "Sapkenn[?]", page: "p18", spouseOf: "mary-tapkheron" },
];
for (const m of marriedOut) {
  const partner = people.find((x) => x.id.startsWith(m.spouseOf));
  if (!partner) continue;
  const id = uniqueId(m.name, null);
  people.push({
    id,
    given: m.name,
    family: "",
    gender: partner.gender === "f" ? "m" : "f",
    born: null,
    died: null,
    place: "",
    clan: "",
    ipinda: "",
    father: null,
    mother: null,
    spouses: [partner.id],
    photo: "",
    story: `Married in. Recorded only as the husband of ${partner.given} (${m.page}).`,
    source: normSource(m.page),
  });
  partner.spouses.push(id);
}

/* ─────────────────────────────────────────────────────────────────── meta */
/* ── names corrected on 26 Dec 2026, re-reading the photographs at 8× ─────────
   A link shared before the correction must still resolve, so every old id is kept
   here as a redirect. The build refuses to run if a target is missing or a source
   still exists — a silent typo in this table would be worse than no table. */
const RENAMED = {
  "kipkor-arap-rugut": "kiberen-arap-rugut",
  "kobot-chebichir": "kobot-chebichiny",
  "kobot-chebichy": "kobot-chebichiny",
  "kobot-cheburendi": "kobot-chebutindoi",
  "petro-kipkebir-bett": "petro-kipleting-bett",
  "julia-singh": "julia-simatei",
  "philip-koting-1958": "philip-letting-1958",
  "leah-tanui": "loah-tanui",
  "dinah-koting": "dinah-letting",
  "abel-koting": "abel-letting",
  "emily-chepngetich": "emily-chepkwiyot",
  "kiprugut-reuben-sang": "kiprugut-kebenei-sang",
  "susank-cheruto-rutich": "susana-cheruto-rutich",
  "hellen-sang": "hellena-sang",
  "musa-chebet-sang": "milka-chebet-sang",
  "sarah-kibi": "sarah-kilel",
  "rose-chemwor": "rosy-chemwor",
  "sepketer-bori": "jepketer-bore",
  "aron-kipngatiuk-mutai": "aron-kipngetich-mutai",
  "samuel-too": "samwel-too",
  "sosthene-cheruiyot": "sosthen-cheruiyot",
  "eluid-chepkwony": "elud-chepkwony",
  "lydia-chepkoreya": "lydia-chepkoiya",
  "salome-chepchering-lagat": "salome-chepkerine-lagat",
  "dorcas-chepkinyer": "dorcas-chepkinyor",
  "taproroi": "tapsiroroi",
  "georgina-chepkoir": "georgina-chepkorir",
  "kipet-boror": "kibot-boror",
  "arap-boror-agui-lelachkwo": "arap-boror-agui-lelmokwo",
  "kobot-chebichy": "kobot-chebichiny",
  "chebwako": "chebutindoi",
  "tabuleko": "tabwoko",
  "tapkumdu": "tabusombu-2",
  "tabusambu": "tabusombu",
};

{
  const ids = new Set(people.map((x) => x.id));
  for (const [from, to] of Object.entries(RENAMED)) {
    if (!ids.has(to)) throw new Error(`redirect target not found: ${from} -> ${to}`);
    if (ids.has(from)) throw new Error(`redirect source still exists: ${from}`);
  }
}

const data = {
  meta: {
    title: "Kapchesaniak Family Lineage",
    subtitle: "Oret ab Kapchesaniak · from Chesaniak Kogo",
    surname: SURNAME,
    home: HOME,
    dialect: "Nandi",
    updated: new Date().toISOString().slice(0, 10),
    isSample: false,
    /* kin words (apa, kugu, makigat …) are measured from one person. Until the family
       says who they are, the default is the eldest recorded grandchild of the house the
       notebook documents most fully — four generations of ancestors above him, which
       exercises every kinship term from father to great-great-grandmother.
       Anyone can be made the home person from their own panel. */
    homePerson: "felix-kipkorir-mutai",
    source: "2020 notebook, pages 8–29 (see records/)",
    noteShort: `From Chesaniak Kogo (17th century) to the children of today — ${people.length} people read out of one notebook.`,
    unplaced: UNPLACED,
    /* old ids of renamed people — the site answers to them so shared links keep working */
    redirects: RENAMED,
  },
  people,
};

const out = path.join(process.cwd(), "data", "family.json");
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(data, null, 2) + "\n");

const byPage = {};
for (const person of people) byPage[person.source || "—"] = (byPage[person.source || "—"] || 0) + 1;
console.log(`wrote ${out} — ${people.length} people`);
console.log(
  "by source page: " +
    Object.entries(byPage)
      .sort()
      .map(([k, v]) => `${k}:${v}`)
      .join("  "),
);
