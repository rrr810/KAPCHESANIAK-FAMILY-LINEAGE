# Photos

Drop portraits in this folder, named after the person's **id**:

```
photos/kipsang-1852.jpg
photos/chepkirui-1969.jpg
```

Then set that person's `photo` field in `data/family.json`:

```json
{ "id": "kipsang-1852", "photo": "photos/kipsang-1852.jpg", ... }
```

The id is the slug printed in the person panel's shareable link
(`…/#kipsang-1852` → `kipsang-1852`), and it is also how
`tools/validate.mjs` refers to people, so it is easy to look up.

## Getting good results

* **Square-ish** is best. Cards crop the picture to a circle; the person panel crops to a rounded square.
* Around **600 × 600 px** is plenty — big enough to be sharp, small enough to keep the folder light.
* Use `.jpg` (or `.png` for scanned documents). Keep the filename lowercase, no spaces.
* Old photographs scan beautifully at 600 dpi, then downsize. Don't sharpen aggressively; grain is part of the record.

## The importer

Once files are in here:

```bash
node tools/import-photos.mjs            # dry run: who would each file land on?
node tools/import-photos.mjs --write    # set the photo fields
node tools/validate.mjs                 # confirm the tree still checks out
```

It matches on the id, on `name-year`, on a unique name, or on a prefixed id — and it will not guess between
two people who share a name. Anything unmatched is listed with suggestions.

## Photos added inside the site

Clicking a portrait in the person panel uploads a photo straight into that browser's copy of the record,
shrunk to 460 px and stored as part of the JSON. Use **Export JSON** afterwards to keep it —
otherwise it lives only in that one browser.

## Missing or broken files

A missing photo never breaks the tree: the card falls back to the person's initials on a paper-coloured
medallion. That is deliberate — a tree with gaps should still read as a tree.
