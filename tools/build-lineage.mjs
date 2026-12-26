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
   cherop chebet chepkoech chepkemoi chepkirui chelangat chepngetich cherotich chepkosgei chepchirchir chepkorir`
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
  /* second wife — the page is not in the photographed book */
  w("[second wife — page missing]", {
    page: "",
    placeholder: true,
    note:
      "Kiboror is recorded as having four wives. The page naming the second wife was not among the photographs, so her house is empty here rather than invented.",
  }),
  w(
    "Tapkeron",
    { page: "p10", note: "Third wife of Kiboror." },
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
        "Kipet Boror",
        {
          page: "p10",
          note:
            "Written 'Kipet Boror' here and 'Kibet Boror' on page 13, where his descendants are listed. His children are the 'arap Bett'.",
        },
        [
        ],
      ),
      p(
        "Arap Boror Agui LelachKwo[?]",
        { page: "p13", note: "Wife: Tapkurgot[?] Kogo." },
        [
          p("Kobot Chematig[?]", { g: "f", page: "p13" }),
          p("Chelel", { page: "p13" }),
          p("Kiptanui arap Maritim[?]", { page: "p13" }),
          p("Kipkor arap Rugut", { page: "p13" }),
        ],
      ),
      p("Kimugun", {
        page: "p10",
        note:
          "Listed here as a son of Kiboror. A different man, 'Kimugun arap Kirwa', appears on page 12 as a son of Kimanyo — kept separate rather than merged.",
      }),
      p("Kobot Chebichir[?]", {
        g: "f",
        page: "p13",
        note: "Her page is headed but left blank: “1) — 2) —”. A known unknown.",
      }),
      p("Tapnyolei", { g: "f", page: "p14", note: "Heading only — no descendants written yet." }),
      p("Seroney", { page: "p14", note: "Heading only — no descendants written yet." }),
    ],
  ),
  w(
    "Chebwako[?]",
    {
      page: "p10",
      note:
        "Written as a third wife, but Kiboror's four wives are already recorded — so this is probably the fourth. Needs confirming.",
    },
    [
      p(
        "Tabuleko[?]",
        { page: "p14", note: "Wife: Kapkoget[?]." },
        [
          p("Kobot Chegambu[?]", { g: "f", page: "p14" }),
          p("Kobot Kipkelgo[?]", { g: "f", page: "p14", note: "Written 'koru' after her name." }),
          p("Kobot Sewerek[?]", { g: "f", page: "p14", note: "Written 'lesses' after her name." }),
          p("Chebangoke[?]", { page: "p14", note: "Written 'koru' after her name." }),
          p("Kiplagat A.", { page: "p14", note: "Recorded as adopted." }),
        ],
      ),
      p("Tabusambu", {
        page: "p14",
        note:
          "Appears in the summary on page 11 but not in the wife-lists on page 10, so her house is placed here only by elimination. Wife (or husband?): Kapchemotari[?].",
      }, [
        p("Simon Kosu[?]", { page: "p14" }),
        p("Catherine Senge", { g: "f", page: "p14" }),
      ]),
      p("Tapkumdu[?]", { page: "p10", note: "Read with difficulty; no descendants recorded." }),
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
];

/* ── Kimanyo's three houses (p12) */
ROOT.kids[0].wives[2].kids[0].wives = [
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
const kipet = ROOT.kids[0].wives[2].kids[3];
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
      p("Kobot Cheburendi[?]", { g: "f", page: "p13" }),
      p("Sani[?] arap Sang", { page: "p13" }),
      p("Petro Kipkebir[?] Bett", {
        page: "p27",
        place: "Kipkenyo",
        note: "Written 'Kipkebir' on p13 and 'Kipleting' on p27 — the same man. House at Kipkenyo.",
      }, []),
      p("Kobot Chepsiror[?]", { g: "f", page: "p13" }),
      p("Malakwen Singoei[?] Bett", {
        page: "p28",
        place: "Kiboror",
        note: "Written 'arap Sirgoei' on p13 and 'Singoei' on p28. Two wives; twenty-seven children between them.",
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
const kiprugut = ROOT.kids[0].wives[3].kids[4];
kiprugut.wives = [
  w(
    "Chebungei",
    { page: "p19", note: "First wife of Kiprugut (Petro)." },
    [
      p("Salome Chepchering Lagat", { g: "f", page: "p19" }),
      p("Alice", { g: "f", page: "p19", note: "Surname not recorded." }),
      p("Emily Chesang", { g: "f", page: "p19" }),
      p("Dorcas Chepkinyer", { g: "f", page: "p19" }),
    ],
  ),
  w("Taproroi[?]", {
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
      p("Georgina Chepkoir", { g: "f", page: "p20" }),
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
const reuben = ROOT.kids[0].wives[3].kids[3].kids[3];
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
const kaptich = ROOT.kids[0].wives[2].kids[0].wives[0].kids[0];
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
const kimusun = ROOT.kids[0].wives[2].kids[0].wives[0].kids[1];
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
const johana = ROOT.kids[0].wives[2].kids[0].wives[2].kids[0];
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
const kiptooBett = ROOT.kids[0].wives[2].kids[3].wives[0].kids[0];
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
const petroBett = ROOT.kids[0].wives[2].kids[3].wives[0].kids[4];
petroBett.wives = [
  w("Salome Cheruto", { page: "p27" }, [
    p("Julia Singh[?]", { g: "f", page: "p27" }),
    p("Philip Koting", { page: "p27", born: 1958, died: 2021, note: "2/8/1958 – 19/12/2021." }),
    p("Leah Tanui", { g: "f", page: "p27" }),
    p("Daniel Rotich", { page: "p27" }),
    p("Dinah Koting", { g: "f", page: "p27" }),
    p("Abel Koting", { page: "p27", late: true }),
    p("Emily Chepngetich", { g: "f", page: "p27" }),
    p("Martha Chelimo", { g: "f", page: "p27" }),
    p("Helen Serem", { g: "f", page: "p27" }),
  ]),
];

/* ── Malakwen Singoei Bett (p28, p29) */
const malakwen = ROOT.kids[0].wives[2].kids[3].wives[0].kids[6];
malakwen.wives = [
  w("Jane Singoei", { page: "p28", note: "Written '(Esilings?)' after her name." }, [
    p("Esther Temutai", { g: "f", page: "p29" }),
    p("Christine Chebaskwony", { g: "f", page: "p29" }),
    p("Sarah Kibi", { g: "f", page: "p29" }),
    p("Joseph Cheruiyot", { page: "p29" }),
    p("Eluid[?] Chepkwony", { page: "p29" }),
    p("Rose Chemwor", { g: "f", page: "p29" }),
    p("Shadrack Chepkwony", { page: "p29" }),
    p("Meshack Chepkwony", { page: "p29" }),
    p("Silah Bett", { page: "p29" }),
    p("Peter Kiprop", { page: "p29" }),
    p("Job Kimurgor", { page: "p29" }),
    p("Sepketer Bori", { page: "p29" }),
    p("Jerotich", { g: "f", page: "p29" }),
  ]),
  w("Rebeca Singoei", { page: "p28" }, [
    p("Elizabeth Mitei", { g: "f", page: "p29" }),
    p("Daudi Kosgei", { page: "p29", note: "Written 'Mwalimu' — teacher." }),
    p("Lydia Chepkoreya", { g: "f", page: "p29" }),
    p("Philemon Singoei", { page: "p29" }),
    p("Ben Kosgei", { page: "p29" }),
    p("Isaac Kosgei", { page: "p29" }),
    p("Henry Cheruiyot", { page: "p29" }),
    p("Selina Naibei", { g: "f", page: "p29" }),
    p("Emily Singoei", { g: "f", page: "p29" }),
    p("Samuel Too", { page: "p29" }),
    p("John Kosgei", { page: "p29" }),
    p("Sosthene Cheruiyot", { page: "p29" }),
    p("Ezekiel Kanus", { page: "p29" }),
    p("Peres Bett", { page: "p29" }),
  ]),
];

/* ── Gabi arap Bett (p27) */
const gabi = ROOT.kids[0].wives[2].kids[3].wives[0].kids[9];
gabi.wives = [
  w("Lydia Sang", { page: "p27" }, [
    p("Kiprugut Reuben Sang", { page: "p27" }),
    p("Susank Cheruto Rutich[?]", { g: "f", page: "p27" }),
  ]),
  w("Hellen Sang", { page: "p27" }, [
    p("Chebet Sang", { g: "f", page: "p27" }),
    p("Kibungei Sang", { page: "p27" }),
  ]),
  w("Eunice Sang", { page: "p27" }, [
    p("Kipchumba Sang Nicholas", { page: "p27" }),
    p("Kipkoech Sang Cornelius", { page: "p27" }),
    p("Musa Chebet Sang", { page: "p27" }),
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
      "Not among the fifteen children listed for Kiprugut (p19–20), but recorded as 'arap Rugut' on a page that continues that family. Placed here by the patronymic — needs confirming.",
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
kiprugut.kids.push(kiberen);

/* ───────────────────────────────────────────────────────────── flattening */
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

const cleanName = (name) => String(name).replace(/\[\?\]/g, "").replace(/\s+/g, " ").trim();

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
    source: node.page || "",
    ...(node.placeholder ? { placeholder: true } : {}),
  };
  people.push(person);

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
    if (person.gender === "m") emit(kid, id, null);
    else emit(kid, null, id);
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
    source: m.page,
  });
  partner.spouses.push(id);
}

/* ─────────────────────────────────────────────────────────────────── meta */
const data = {
  meta: {
    title: "Kapchesaniak Family Lineage",
    subtitle: "Oret ab Kapchesaniak · from Chesaniak Kogo",
    surname: SURNAME,
    home: HOME,
    dialect: "Nandi",
    updated: new Date().toISOString().slice(0, 10),
    isSample: false,
    source: "2020 notebook, pages 8–29 (see records/)",
    noteShort: `From Chesaniak Kogo (17th century) to the families of today — ${people.length} people from one notebook.`,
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
