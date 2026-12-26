-- Kapchesaniak family lineage — Turso (libSQL) schema
--
--   turso db shell <your-db> < db/schema.sql
--   ...or just run:  node tools/db-push.mjs --write
--
-- Idempotent: safe to run against an existing database.

create table if not exists people (
  id          text primary key,
  given       text not null,
  family      text default '',
  gender      text check (gender in ('m', 'f')) default 'm',
  born        integer,
  died        integer,
  deceased    integer default 0,   -- the notebook marks "late"
  place       text default '',     -- residence the book records: Mukundoi, Lelwak, Kipkenyo…
  clan        text default '',     -- oreet
  ipinda      text default '',     -- age set, if known
  father      text references people(id) on delete set null,
  mother      text references people(id) on delete set null,
  photo       text default '',
  story       text default '',
  source      text default '',     -- "feb p13" / "mar p4" — the page this was read from
  placeholder integer default 0,   -- a page the book says exists but leaves blank
  provisional integer default 0,   -- placed by inference, marked [?] in the tree
  updated_at  text default (datetime('now'))
);

-- one row per couple, stored low-id first so the pair is unique
create table if not exists spouses (
  person_id text not null references people(id) on delete cascade,
  spouse_id text not null references people(id) on delete cascade,
  primary key (person_id, spouse_id)
);

create table if not exists meta (
  key   text primary key,
  value text not null             -- JSON
);

create index if not exists people_father on people (father);
create index if not exists people_mother on people (mother);
create index if not exists people_given  on people (given);
create index if not exists spouses_b     on spouses (spouse_id);
