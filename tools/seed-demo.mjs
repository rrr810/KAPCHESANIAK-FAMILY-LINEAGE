/**
 * seed-demo.mjs — builds data/family.json (the SAMPLE lineage)
 *
 * This file only exists so the tree has something deep to show before real
 * family records are typed in. Once you replace data/family.json with real
 * people (or use the in-app editor + Export), you can ignore or delete this.
 *
 * Run:  node tools/seed-demo.mjs
 */
import fs from "node:fs";
import path from "node:path";

const SURNAME = "Kapchesaniak";
const HOME = "Kapchesaniak, Nandi Hills";

/* person(name, gender, born, died, extra) */
const P = (name, g, b, d, extra = {}) => ({ name, g, b, d, ...extra });

/* family(head person, wives[0..], children[0..]) — kids carry { mother: idx } */
const F = (head, wives, kids = []) => ({ ...head, wives, kids });

const tree = F(
  P("Kipsang", "m", 1852, 1928, {
    clan: "Kipkenda",
    place: HOME,
    story:
      "The elder remembered at the head of this lineage. He cleared the first fields at Kapchesaniak and his homestead became the meeting place of the kokwet.",
  }),
  [
    P("Cheptalaa", "f", 1858, 1931, { clan: "Tungo" }),
    P("Chepkemei", "f", 1872, 1944, { clan: "Toyoi" }),
  ],
  [
    F(
      P("Kipkorir", "m", 1881, 1959, {
        clan: "Kipkenda",
        place: "Kapsabet",
        story: "Born at first light — korir. Kept bees and cattle, and served as a poiyot (spokesman) for the kokwet.",
      }),
      [P("Chepng'eno", "f", 1886, 1968, { clan: "Kapchepkendi" })],
      [
        F(
          P("Kimutai", "m", 1910, 1988, { clan: "Kipkenda", place: "Kapsabet", story: "Born in mid-morning — mutai. A teacher in the mission schools of Kapsabet." }),
          [P("Chepkirui", "f", 1914, 1996, { clan: "Tungo" })],
          [
            F(
              P("Kipkoech", "m", 1938, 2016, { clan: "Kipkenda", place: "Kapsabet", story: "Born at daybreak — koech. Surveyor, and keeper of the family land records." }),
              [P("Chebet", "f", 1942, 2021, { clan: "Moi" })],
              [
                F(
                  P("Kiplagat", "m", 1965, null, { clan: "Kipkenda", place: "Kapsabet", story: "Born at sunset — lagat. Runs the farm at the old homestead." }),
                  [P("Chepkemoi", "f", 1968, null, { clan: "Toyoi" })],
                  [
                    F(P("Kiprono", "m", 1992, null, { clan: "Kipkenda", place: "Nairobi", story: "Born at dusk — rono. Engineer in Nairobi; keeps the family archive." }), [P("Chelsea", "f", 1995, null, { clan: "—" })], [
                      P("Kiptoo", "m", 2019, null, { clan: "Kipkenda", place: "Nairobi" }),
                      P("Chepkoech", "f", 2022, null, { clan: "Kipkenda", place: "Nairobi" }),
                    ]),
                    F(P("Chepchirchir", "f", 1995, null, { clan: "Kipkenda", place: "Eldoret", story: "Born in a hurry — chirchir." }), [], []),
                    F(P("Kibet", "m", 1999, null, { clan: "Kipkenda", place: "Kapsabet", story: "Born at midday — bet." }), [], []),
                  ],
                ),
                F(P("Chepkirui", "f", 1969, null, { clan: "Kipkenda", place: "Kericho", story: "Tea extension officer in Kericho." }), [P("Kiprotich", "m", 1966, null, { clan: "Talai" })], [
                  P("Chepng'eno", "f", 1994, null, { clan: "Talai", place: "Kericho" }),
                  P("Kipkorir", "m", 1997, null, { clan: "Talai", place: "Kericho" }),
                ]),
                F(P("Kipchumba", "m", 1972, null, { clan: "Kipkenda", place: "Nakuru", story: "Born in hospital — chumba. Mechanic and church elder." }), [P("Chepkosgei", "f", 1975, null, { clan: "Tungo" })], [
                  P("Chelegat", "f", 2001, null, { clan: "Kipkenda", place: "Nakuru" }),
                  P("Kiptanui", "m", 2004, null, { clan: "Kipkenda", place: "Nakuru" }),
                  P("Chebet", "f", 2009, null, { clan: "Kipkenda", place: "Nakuru" }),
                ]),
              ],
            ),
            F(
              P("Kipsang", "m", 1945, 2019, { clan: "Kipkenda", place: "Kabiyet", story: "Born outdoors — sang. Herded the family cattle for sixty years." }),
              [P("Chepkwemoi", "f", 1949, null, { clan: "Toyoi" })],
              [
                F(P("Kimaiyo", "m", 1971, null, { clan: "Kipkenda", place: "Kabiyet", story: "Born while millet beer was brewing — maiyo." }), [P("Cheptoo", "f", 1974, null, { clan: "Moi" })], [
                  P("Kipkemboi", "m", 2000, null, { clan: "Kipkenda", place: "Kabiyet" }),
                  P("Chepkoech", "f", 2003, null, { clan: "Kipkenda", place: "Kabiyet" }),
                ]),
                F(P("Chepkemoi", "f", 1976, null, { clan: "Kipkenda", place: "Eldoret", story: "Nurse at Moi Teaching and Referral Hospital." }), [], []),
              ],
            ),
            F(P("Chelegat", "f", 1948, null, { clan: "Kipkenda", place: "Kaimosi", story: "Born in the evening — lagat. A much-loved teacher of Kiswahili." }), [P("Kiprono", "m", 1944, 2012, { clan: "Kapchepkendi" })], [
              P("Kiptanui", "m", 1970, null, { clan: "Kapchepkendi", place: "Kaimosi" }),
              P("Chepchumba", "f", 1974, null, { clan: "Kapchepkendi", place: "Kaimosi" }),
            ]),
          ],
        ),
        F(
          P("Kiptanui", "m", 1917, 1993, { clan: "Kipkenda", place: "Ndalat", story: "Fainted at birth — tanui, and was given his name for it. A rainmaker's assistant." }),
          [P("Chepchumba", "f", 1922, 2004, { clan: "Talai" })],
          [
            F(
              P("Kiprono", "m", 1946, 2014, { clan: "Kipkenda", place: "Ndalat", story: "Born at dusk — rono. Chairman of the local dairy cooperative." }),
              [P("Chebet", "f", 1950, null, { clan: "Toyoi" })],
              [
                F(P("Kipsang", "m", 1973, null, { clan: "Kipkenda", place: "Ndalat", story: "Born outdoors — sang." }), [P("Chepkorir", "f", 1976, null, { clan: "Moi" })], [
                  P("Kipng'eno", "m", 2002, null, { clan: "Kipkenda", place: "Ndalat" }),
                  P("Chepkemoi", "f", 2006, null, { clan: "Kipkenda", place: "Ndalat" }),
                ]),
                F(P("Chepkirui", "f", 1978, null, { clan: "Kipkenda", place: "Nakuru", story: "Agronomist working with tea smallholders." }), [], [
                  P("Kipchirchir", "m", 2007, null, { clan: "Kipkenda", place: "Nakuru" }),
                ]),
              ],
            ),
            F(P("Chepkoech", "f", 1952, null, { clan: "Kipkenda", place: "Kapsabet", story: "Born at daybreak — koech. Midwife who delivered half the village." }), [P("Kimutai", "m", 1948, 2009, { clan: "Kipkenda" })], [
              P("Chepchirchir", "f", 1975, null, { clan: "Kipkenda", place: "Kapsabet" }),
              P("Kiptoo", "m", 1979, null, { clan: "Kipkenda", place: "Kapsabet" }),
            ]),
          ],
        ),
        F(P("Chelegat", "f", 1913, 2001, { clan: "Kipkenda", place: "Kaimosi", story: "Married out to the Sang homestead at Kaimosi." }), [P("Kiprono", "m", 1908, 1975, { clan: "Tungo" })], []),
      ],
    ),
    F(
      P("Kipchoge", "m", 1888, 1961, {
        clan: "Kipkenda",
        place: "Kobujoi",
        story: "Born near the grain store — choge. Traded salt and hides along the old caravan road.",
      }),
      [P("Chepkoech", "f", 1893, 1974, { clan: "Kipkenda" })],
      [
        F(
          P("Kiprono", "m", 1912, 1990, { clan: "Kipkenda", place: "Kobujoi", story: "Born at dusk — rono. One of the first in the family to be baptised." }),
          [P("Chepkemoi", "f", 1916, 2001, { clan: "Talai" })],
          [
            F(
              P("Kipkemboi", "m", 1941, 2018, { clan: "Kipkenda", place: "Kobujoi", story: "Born at night — kemboi. A carpenter whose roof beams still stand in the parish church." }),
              [P("Chepngetich", "f", 1945, null, { clan: "Moi" })],
              [
                F(P("Kiplagat", "m", 1968, null, { clan: "Kipkenda", place: "Kobujoi", story: "Born at sunset — lagat." }), [P("Chepkoech", "f", 1971, null, { clan: "Tungo" })], [
                  P("Kipkemboi", "m", 1996, null, { clan: "Kipkenda", place: "Kobujoi" }),
                  P("Chepkirui", "f", 1999, null, { clan: "Kipkenda", place: "Kobujoi" }),
                  P("Kipkoech", "m", 2003, null, { clan: "Kipkenda", place: "Kobujoi" }),
                ]),
                F(P("Chebet", "f", 1973, null, { clan: "Kipkenda", place: "Nairobi", story: "Accountant; keeps the reunion books." }), [], [
                  P("Chepkoech", "f", 2001, null, { clan: "Kipkenda", place: "Nairobi" }),
                ]),
              ],
            ),
            F(P("Chepkirui", "f", 1946, null, { clan: "Kipkenda", place: "Nandi Hills", story: "Sold milk and vegetables at the Nandi Hills market for forty years." }), [P("Kiptoo", "m", 1943, 2011, { clan: "Toyoi" })], [
              P("Kiprono", "m", 1970, null, { clan: "Toyoi", place: "Nandi Hills" }),
            ]),
            F(P("Kiprotich", "m", 1952, null, { clan: "Kipkenda", place: "Kapsabet", story: "Born when the cattle came home — rotich. A veterinary assistant." }), [P("Chepkemoi", "f", 1956, null, { clan: "Moi" })], [
              P("Kipsang", "m", 1980, null, { clan: "Kipkenda", place: "Kapsabet" }),
              P("Chelegat", "f", 1984, null, { clan: "Kipkenda", place: "Kapsabet" }),
            ]),
          ],
        ),
        F(P("Kipsang", "m", 1924, 2003, { clan: "Kipkenda", place: "Chepterwai", story: "Served in the King's African Rifles, then came home to the shamba." }), [P("Chepkorir", "f", 1928, 2012, { clan: "Kipkenda" })], [
          F(P("Kipngetich", "m", 1955, null, { clan: "Kipkenda", place: "Chepterwai", story: "Born as the cows went out to pasture — ng'etich." }), [P("Chebet", "f", 1958, null, { clan: "Tungo" })], [
            P("Kiptanui", "m", 1983, null, { clan: "Kipkenda", place: "Kapsabet" }),
            P("Chepchirchir", "f", 1987, null, { clan: "Kipkenda", place: "Eldoret" }),
          ]),
          F(P("Chepkoech", "f", 1959, null, { clan: "Kipkenda", place: "Kapsabet", story: "Head teacher at a primary school in Kapsabet." }), [], []),
        ]),
        F(P("Chebet", "f", 1920, 2010, { clan: "Kipkenda", place: "Kemeloi", story: "Married out to the Too homestead." }), [P("Kipkemboi", "m", 1915, 1988, { clan: "Moi" })], []),
      ],
    ),
    F(P("Kiptoo", "m", 1892, 1918, {
      clan: "Kipkenda",
      place: "Kapsabet",
      story: "Born when visitors filled the homestead — too. Left with the Carrier Corps and never came home; his name is still spoken at the family's ceremonies.",
    }), [], []),
    F(
      P("Kimaiyo", "m", 1896, 1977, { clan: "Kipkenda", place: "Baraton", mother: 1, story: "Son of the second house. Born while the millet beer was brewing — maiyo." }),
      [P("Chepngetich", "f", 1900, 1982, { clan: "Kapchepkendi" })],
      [
        F(
          P("Kipkemboi", "m", 1926, 1998, { clan: "Kipkenda", place: "Baraton", story: "Born at night — kemboi. Kept the old beehives, and the songs that go with them." }),
          [P("Chepkosgei", "f", 1930, 2005, { clan: "Talai" })],
          [
            F(P("Kipkorir", "m", 1957, null, { clan: "Kipkenda", place: "Baraton", story: "Born before dawn — korir. A pastor in the Africa Inland Church." }), [P("Chepkemoi", "f", 1960, null, { clan: "Toyoi" })], [
              P("Kipkemboi", "m", 1986, null, { clan: "Kipkenda", place: "Eldoret" }),
              P("Chepkoech", "f", 1989, null, { clan: "Kipkenda", place: "Eldoret" }),
              P("Kiptoo", "m", 1994, null, { clan: "Kipkenda", place: "Nairobi" }),
            ]),
            F(P("Chepkoech", "f", 1962, null, { clan: "Kipkenda", place: "Eldoret", story: "Born at daybreak — koech. Runs a tailoring shop in Eldoret." }), [P("Kiprono", "m", 1959, null, { clan: "Moi" })], [
              P("Chepkirui", "f", 1990, null, { clan: "Moi", place: "Eldoret" }),
              P("Kipkoech", "m", 1993, null, { clan: "Moi", place: "Eldoret" }),
            ]),
          ],
        ),
        F(P("Chepkoech", "f", 1931, 2014, { clan: "Kipkenda", place: "Kaimosi", story: "Married out to the Rotich homestead at Kaimosi." }), [P("Kipsang", "m", 1927, 1995, { clan: "Tungo" })], []),
      ],
    ),
    F(P("Chebet", "f", 1884, 1970, { clan: "Kipkenda", place: "Mosoriot", story: "Eldest daughter. Married out to the Cheboi homestead at Mosoriot." }), [P("Kipsang", "m", 1880, 1955, { clan: "Talai" })], []),
  ],
);

/* ---------------------------------------------------------------- flatten */
const people = [];
const slug = (s) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

function addPerson(src, extra = {}) {
  const id = `${slug(src.name)}-${src.b}`;
  people.push({
    id,
    given: src.name,
    family: extra.isWife ? "" : SURNAME,
    gender: src.g,
    born: src.b ?? null,
    died: src.d ?? null,
    place: src.place || "",
    clan: src.clan || "",
    father: extra.father || null,
    mother: extra.mother || null,
    spouses: [],
    photo: "",
    story: src.story || "",
  });
  return id;
}

function walk(fam, depth, parentIds) {
  const headId = addPerson(fam, { father: parentIds?.father, mother: parentIds?.mother });
  const wifeIds = (fam.wives || []).map((w) => addPerson(w, { isWife: true }));
  wifeIds.forEach((id) => {
    const h = people.find((p) => p.id === headId);
    const w = people.find((p) => p.id === id);
    h.spouses.push(id);
    w.spouses.push(headId);
  });
  (fam.kids || []).forEach((kid) => {
    const motherIdx = kid.mother ?? 0;
    walk(kid, depth + 1, { father: headId, mother: wifeIds[motherIdx] || null });
  });
  return depth;
}

walk(tree, 0, null);

const data = {
  meta: {
    title: "Kapchesaniak Family Lineage",
    surname: SURNAME,
    home: HOME,
    dialect: "Nandi",
    subtitle: "Oret ab Kapchesaniak — the house at Kapchesaniak",
    updated: new Date().toISOString().slice(0, 10),
    homePerson: "kiprono-1992",
    noteShort: "Seven generations from Kipsang at Kapchesaniak, 1852 to today.",
    isSample: true,
    note:
      "SAMPLE LINEAGE. These are illustrative records built to show the shape of the tree. Replace them with your own family (in the site's editor, or by editing this file).",
  },
  people,
};

const out = path.join(process.cwd(), "data", "family.json");
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(data, null, 2) + "\n");
console.log(`wrote ${out} — ${people.length} people`);
