# Deploying — Vercel + Turso

The site is a static page with three small serverless functions and a libSQL database. Ten minutes, once.

```
browser ──► index.html + assets/js/*.js           (static, Vercel)
             │
             ├─ GET  /api/family  ──► Turso (people · spouses · meta)
             ├─ POST /api/publish ◄── the family passphrase (EDIT_TOKEN)
             └─ GET  /api/health  ──► "are the keys wired up?"
```

If the database is missing the page quietly falls back to `data/family.json`, so a deployment can never be
"broken", only not-yet-live.

---

## 1 · Create the database (Turso)

```bash
# install once:  curl -sSfL https://get.tur.so/install.sh | bash
turso auth signup                 # or: turso auth login
turso db create kapchesaniak
turso db show kapchesaniak --url  # → libsql://kapchesaniak-<org>.turso.io
turso db tokens create kapchesaniak   # → the long eyJ… token
```

You now have the first two values:

| variable | where it comes from | looks like |
| --- | --- | --- |
| `TURSO_DATABASE_URL` | `turso db show kapchesaniak --url` | `libsql://kapchesaniak-rrr810.turso.io` |
| `TURSO_AUTH_TOKEN` | `turso db tokens create kapchesaniak` | `eyJhbGciOiJFZERTQSIsInR5cCI6IkpXVCJ9…` |
| `EDIT_TOKEN` | **you invent it** | `sogola2020` |

`EDIT_TOKEN` is the family passphrase typed into the site to publish changes. It is *not* your Vercel or Turso
password, and it is safe to share with relatives you trust with the tree. Keep it easy to type on a phone —
lowercase, no symbols. Eight characters or more is wise if the deployment is open to anyone with the link;
`sogola2020` is fine once Deployment Protection is on.

---

## 2 · Put the family in it

From your machine, with the two Turso values in the shell:

```bash
export TURSO_DATABASE_URL="libsql://kapchesaniak-<org>.turso.io"
export TURSO_AUTH_TOKEN="eyJ…"

node tools/db-push.mjs              # dry run: maps the JSON, checks it round-trips
node tools/db-push.mjs --write --check   # creates the schema, writes 449 people, reads them back
```

Or put the two values in a local `.env` (copy `.env.example`) and just run `npm run db:seed`.

Expected output:

```
data/family.json  449 people, 54 couples, 10 meta keys
round-trip         identical
writing to         kapchesaniak-<org>.turso.io
written            449 people, 54 couples, 10 meta keys
read back          449 people — matches
```

---

## 3 · Deploy

**Option A — the dashboard.** Import `rrr810/KAPCHESANIAK-FAMILY-LINEAGE` at
[vercel.com/new](https://vercel.com/new). Framework preset: **Other**. Build command: **empty**. Output
directory: **empty**. Vercel serves the repo root as static files and `api/*.js` as functions — `vercel.json`
already sets the function limits and cache headers.

**Option B — the CLI.**

```bash
npm i -g vercel
vercel link            # links this folder to the project
vercel                 # a preview deployment
vercel --prod          # production
```

---

## 4 · Paste the three values

Vercel → your project → **Settings → Environment Variables**. Add all three, tick **Production**, **Preview**
and **Development**, then redeploy (variables only take effect on a fresh build).

```
TURSO_DATABASE_URL   libsql://kapchesaniak-<org>.turso.io
TURSO_AUTH_TOKEN     eyJ…
EDIT_TOKEN           sogola2020
```

Check the wiring without opening the site:

```bash
curl -s https://<your-app>.vercel.app/api/health | python3 -m json.tool
```

```json
{
  "ok": true,
  "database": { "configured": true, "host": "kapchesaniak-<org>.turso.io" },
  "editToken": { "configured": true },
  "people": 449
}
```

If `configured` is `false`, the variable name is misspelled or the deployment predates it.

---

## 5 · Publishing changes from the site

Edit anyone (the pencil in their panel), then **More → Publish to the database…** and type the passphrase. The
whole tree is rewritten in one transaction, so nobody ever loads half a family. The passphrase is kept in that
browser tab only.

Two states are shown in **More → About this build** under *Where this page is reading from*:

- **Live database** — what you see is what every phone in the family sees.
- **This browser only** — unpublished edits; publish them, or export the JSON.

---

## 6 · Keeping it up to date

The notebook is still being transcribed. When `records/transcription.md` grows:

```bash
node tools/build-lineage.mjs     # rebuild data/family.json from the pages
node tools/validate.mjs          # ids, dates, overlaps, cycles
npm run db:seed                  # push to Turso
git add -A && git commit -m "…" && git push
```

Vercel redeploys on push; the database is updated by `db:seed`.

---

## Privacy — please read before sharing the link

This is a family archive, and a Vercel URL is public by default. Two things to decide:

1. **The notebook photographs are on the site.** Every person's panel links to the page they came from
   (`/records/raw/feb-p13.jpg`). Some of those pages carry **phone numbers** written beside names. The data
   deliberately leaves the numbers out, but they are visible in the photographs.
2. **So password the deployment.** Vercel → Settings → **Deployment Protection** → *Vercel Authentication* (team
   members only) or *Password Protection* (one password for the family). Do this before sharing the link
   outside the family.

The tree itself contains only names, places and dates — no phone numbers and no ID numbers. That was a
deliberate choice, recorded in `records/transcription.md`.

---

## Costs

Both fit the free tiers comfortably: Turso's free plan covers 9 GB and 500 databases; Vercel's Hobby plan
covers this traffic many times over. Nothing here needs a paid plan.
