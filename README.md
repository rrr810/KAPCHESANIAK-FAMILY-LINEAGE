# Kapchesaniak Family Lineage

**Oret ab Kapchesaniak** — an interactive family tree of seven generations, with Kalenjin kinship words,
birth-name readings, clan notes and room for photographs.

No build step, no framework, no accounts, no database. One HTML page, three small JavaScript modules and one
JSON file that holds the family.

![Seven generations at a glance](assets/img/hero.jpg)

---

## See it

```bash
python3 -m http.server 8000     # or: npm start
```

Then open <http://localhost:8000>. (Serving over HTTP matters — browsers refuse to read `data/family.json`
from a `file://` page.)

### Moving around

| Action | How |
| --- | --- |
| Pan | drag anywhere on the canvas |
| Zoom | scroll / pinch, or the `−` `+` buttons |
| Whole tree at once | **Fit**, or press `0` |
| Search a name, place or clan | the search box, or press `/` |
| Reset zoom to 100% | click the percentage readout |
| Close the person panel | `Esc` |
| Nudge the view | arrow keys |

---

## What is in here

```
index.html                 the whole interface
assets/css/styles.css      the look — paper, ink, ochre
assets/js/lineage.js       the layout engine: people in, geometry out (no DOM)
assets/js/lexicon.js       every Kalenjin word, name root and dialect form
assets/js/app.js           the interface: canvas, drawer, editor, export
data/family.json           THE FAMILY — the only file you normally edit
photos/                    portraits, named by person id
tools/validate.mjs         checks the data and the layout, prints a summary
tools/seed-demo.mjs        generated the sample lineage (delete once yours is real)
```

---

## The three ideas that make it work

**1. A home person.** Every Kalenjin kinship word is measured from one person — the *home person* (gold ring).
Open anyone and choose **Set as home person** to re-measure the whole tree from them, the way you would when you
say *this is my kugo, this is my ama*.

**2. The Kalenjin layer.** Flip **Kalenjin words** on and every card carries that person's kinship term as your
family would say it of them: `Apa`, `Ama`, `Kugo`, `Kogo`, `Makigat`, `Mochogoret`, `Umama`, `Senge`, `Tilya`.
The **dialect** menu switches between the recorded forms, because they genuinely differ:

| | Nandi | Kipsigis | Keiyo | Marakwet | Sabaot |
| --- | --- | --- | --- | --- | --- |
| grandmother | *kogo* | *patiem* | *kogo* | *kogo* | *kooko* |
| grandfather | *akui / kugo* | *bomori* | *kuuko* | *kuuko* | *kuuko* |
| father | *apa / baaba* | *aboiyo* | *baaba / aboo* | *aboo* | *baaba* |

Every birth name is also read through its root: **Kipkoech** was born at daybreak, **Chepkorir** just before
the sun, **Kiplagat** at sunset, **Kibet** at midday. Strip the prefix — `Kip-`, `Ki-`, `Chep-`, `Che-` — and the
name tells you what was happening that morning.

**3. A tree you can keep.** Edits live in your browser and can be exported as JSON at any moment, so the family
archive is a file you own, not a service you rent.

---

## Putting your own family in

### The quick way — inside the site

* Click a person → **Edit this person**. Rewrite the name, years, place, clan, story. **Save**.
* **+ Child**, **+ Spouse**, **+ Parent** grow the tree from whoever is selected.
* Click a portrait to upload a photo. Images are shrunk to 460px and stored with the record.
* **More → Export JSON** downloads the current tree. That file *is* the archive; keep it somewhere safe, or
  drop it over `data/family.json` to publish it for everyone.

> Browser storage is not backup. Export when you have finished a session of editing.

### The thorough way — `data/family.json`

Each person is one object:

```json
{
  "id": "kipkoech-1938",
  "given": "Kipkoech",
  "family": "Kapchesaniak",
  "gender": "m",
  "born": 1938,
  "died": 2016,
  "place": "Kapsabet",
  "clan": "Kipkenda",
  "ipinda": "",
  "father": "kimutai-1910",
  "mother": "chepkirui-1914",
  "spouses": ["chebet-1942"],
  "photo": "photos/kipkoech-1938.jpg",
  "story": "Born at daybreak — koech. Surveyor, and keeper of the family land records."
}
```

| field | meaning |
| --- | --- |
| `id` | any stable slug. It is also the photo filename and the shareable link (`…/#kipkoech-1938`) |
| `given` | the name people use |
| `family` | family name — leave `""` for people who married in |
| `gender` | `"m"` or `"f"` (drives kip-/chep- naming and the kin words) |
| `born`, `died` | years as numbers, `null` if unknown |
| `place` | homestead, town, or where they settled |
| `clan` | the *oreet* |
| `ipinda` | age set, if known |
| `father`, `mother` | ids of parents |
| `spouses` | ids — list the link on **both** people |
| `photo` | `photos/<id>.jpg`, or a full URL, or leave `""` |
| `story` | a sentence or two. This is the part the next generation reads |

After editing by hand, run the checker — it catches broken ids, one-way spouse links, impossible dates,
parent cycles, people who would be drawn twice, and cards that overlap:

```bash
node tools/validate.mjs
```

```
people: 100
generations: 7  (G1:3  G2:9  G3:16  G4:23  G5:29  G6:18  G7:2)
canvas: 10378 × 1352 px, 100 cards, 220 connectors
✓ data and layout check out
```

### Photos

Two ways in.

**One at a time, in the interface.** Click a portrait in the person panel. The image is shrunk to 460px and
embedded in the record, so it travels with an export.

**In bulk, from a folder.** Drop every portrait into `photos/`, then let the importer wire them up:

```bash
node tools/import-photos.mjs            # dry run — shows who each file would land on
node tools/import-photos.mjs --write    # saves the photo fields
```

It matches `kipsang-1852.jpg` (the id), `kipkoech-1938.png` (name + year), a unique `kipkoech.jpg`, or a
prefixed `kipsang-1852-portrait.jpg` — and it **refuses to guess**: an ambiguous `chepkoech.jpg` (there are ten
Chepkoechs) is reported with the exact ids to rename it to instead of being attached to the wrong ancestor.

Square-ish images work best: cards crop to a circle, the person panel to a rounded square.

### Already have a spreadsheet?

Export it as JSON with the fields above (one array named `people`) and use **More → Import JSON**.

---

## Print it

**Poster** (or **More → Download tree (SVG)**) writes the whole tree as a vector file at full size —
10,378 × 1,352 px for the current family. Open it in a browser to check it, or hand it to a printer for a wall
copy; SVG scales to any paper size without blurring.

---

## How the layout works

`lineage.js` is deliberately separate from the interface: people in, geometry out.

1. Couples are detected from `spouses`. For each couple one side carries the line — the side with recorded
   parents, else the one matching the family name, else the man.
2. A *household* is a head, the partners married to them, and their children. Co-wives each get their own
   drop-line off the household bar, so a second house is visible as a second house.
3. Households are measured bottom-up, then placed top-down as tidy blocks, so parents sit centred over their
   children and cousins never overlap.
4. Children who married into another branch are drawn once, where the line runs, and never twice.

Because it is pure, `tools/validate.mjs` can run it headlessly and prove the result: no overlaps, nobody missing,
nobody drawn twice.

---

## Reading the Kalenjin words honestly

The vocabulary is drawn from published work on Kalenjin kinship and naming:

* Naibei Faith K., *A Comparative Study of the Kalenjin Dialects* (2018) — the dialect tables.
* *Everyculture*, "Kalenjin" — *chamge*, *kugo* / *kogo*.
* Wikipedia, *Kalenjin name* and *Traditional Kalenjin society* — `Kip-`/`Chep-`/`Tap-`, *arap*, *oreet*,
  *kokwet*, *ipinda*, and `kaap-` ("the place of").
* S. C. Cheison, *Oratinwek ab Nandi* — Nandi clans.
* Kutinyon, *Speak fluent Kalenjin — using correct names* — the respect names (*makigat*, *tilya*, *umama*,
  *senge*, *iyoo*, *batiem*, *bomori*, *akui*).
* Daniels Anthropology field notes on Kipsigis names; World Athletics, *Kenya's Special Ks* — birth-name meanings.

Kalenjin is a family of dialects, and every homestead uses these words a little differently. Treat the wording as
a starting point, not a verdict: **a family's own usage always wins.** All of it lives in
`assets/js/lexicon.js` — correct a word there and the whole site follows, cards, drawer and glossary alike.

*A note on the name itself: the old prefix `kaap-` means "the place of" — Kaapkuugoo, "grandfather's home", is
still what Kalenjin speakers call Mount Elgon. A name beginning Kap- reads as a homestead.*

---

## About the sample data

The 100 people currently in the tree are **illustrative** — invented records built to show the shape of a deep
lineage (1852 → today, seven generations, one polygynous household and several branches that married out). The
site says so in an amber ribbon at the top. Replace them, and set `"isSample": false` in the `meta` block to
retire the ribbon.

---

## Roadmap

Things this build is ready for, in rough order of usefulness:

- [ ] real records for the Kapchesaniak line, with portraits
- [ ] photographs from the family album, scanned
- [ ] audio: elders pronouncing the kin words and telling a story per person
- [ ] a generated book: one page per generation, printed
- [ ] deployment (Vercel/GitHub Pages) so the family can open a link instead of a folder
