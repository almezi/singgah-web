# Data model — Singgah `spots` table

*What this doc does: explains every column, every allowed value, and who is allowed to read or
write each row. Source of truth: `SPEC-singgah.md` → Data Model. Companion: `docs/api-contract.md`.*

> **v0.2 note.** Section 7 (new table `spot_suggestions`, `hidden` status, `admins`, `is_admin()`,
> `apply_suggestion()`) is **v0.2 — not in the v0.1 MVP**. Names match `docs/api-contract.md` §8.5.
> Sections 1–6 describe v0.1; the only v0.1 text that v0.2 changes is the `status` check, noted
> below.

**Status: planned.** Ask the owner before any schema change. If a decision changes, update
`SPEC-singgah.md` FIRST, then this doc.

---

## 1. Table definition (SQL reference)

```sql
create table spots (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  type text not null check (type in
    ('masjid_besar','musala','terminal','spbu','rest_area')),
  lat double precision not null,
  lng double precision not null,
  water text check (water in
    ('kran_mandi','wudhu_only','air_isi','tidak_ada') or water is null),
  hours text,                -- free text, e.g. '24 jam'
  bike_parking boolean default false,
  women_friendly boolean,    -- null = belum ada info (shown as such, never guessed)
  notes text,                -- etiquette notes, e.g. 'izin dulu untuk tidur'
  status text not null default 'pending' check (status in ('approved','pending')),
  source text not null default 'user' check (source in ('osm','playbook','user')),
  last_verified_at timestamptz,
  created_at timestamptz default now()
);
```

## 2. Column by column

| Column | Type | Null? | Default | Shown in UI as |
|---|---|---|---|---|
| `id` | uuid | no | generated | never shown |
| `name` | text | no | — | card title, detail title |
| `type` | text | no | — | colored badge + pin glyph |
| `lat` | double | no | — | marker position, `Rute` link |
| `lng` | double | no | — | marker position, `Rute` link |
| `water` | text | yes | `null` | `Air` row |
| `hours` | text | yes | `null` | `Jam` row |
| `bike_parking` | boolean | yes | `false` | `Parkir sepeda` row |
| `women_friendly` | boolean | yes | `null` | `Ramah perempuan` row (3-state) |
| `notes` | text | yes | `null` | amber etiquette box |
| `status` | text | no | `pending` | pending spots appear only in `Tinjauan saya`. v0.2 adds `hidden` (never shown to the public) |
| `source` | text | no | `user` | internal, not shown |
| `last_verified_at` | timestamptz | yes | `null` | `Diverifikasi …` / `Belum diverifikasi` |
| `created_at` | timestamptz | yes | `now()` | internal |

### Allowed value → Indonesian label

| `type` | Badge | Pin color | Glyph |
|---|---|---|---|
| `masjid_besar` | `Masjid Besar` | teal `#0E7C66` | dome |
| `musala` | `Musala` | violet `#9333EA` | building |
| `terminal` | `Terminal` | amber `#B45309` | bus |
| `spbu` | `SPBU` | water blue `#0E7490` | droplet |
| `rest_area` | `Rest Area` | green `#15803D` | tent |

| `water` | Label |
|---|---|
| `kran_mandi` | `Kran mandi` |
| `wudhu_only` | `Wudhu saja` |
| `air_isi` | `Air isi` |
| `tidak_ada` | `Tidak ada` |
| `null` | `Belum ada info` |

`women_friendly`: `true` → `Ya`, `false` → `Tidak`, `null` → `Belum ada info` (the default in the
add form). `bike_parking`: `true` → `Ya`, `false` → `Tidak`.

**Never invent a default.** A missing value is shown as `Belum ada info`, not guessed. See
`docs/ui-copy.md` for the exact strings.

## 3. Row Level Security (must be on)

| Who | Action | Rule |
|---|---|---|
| anon | `SELECT` | only where `status = 'approved'` |
| anon | `INSERT` | allowed, but forced to `status = 'pending'` and `source = 'user'` |
| anon | `UPDATE` | **forbidden** |
| anon | `DELETE` | **forbidden** |
| anon | `EXECUTE bump_verified(spot_id)` | allowed — the function updates only `last_verified_at`, max 1 bump/spot/hour |
| owner (dashboard) | all | full access, including approving pending rows |

The verification bump is the one exception: `Masih ada ✓` must update `last_verified_at` but an
anon key cannot `UPDATE`. **Decided at G3 (2026-11-09):** a `bump_verified(spot_id uuid)` Postgres
function (`security definer`) updates only `last_verified_at` on an approved row and enforces
**one bump per spot per hour** inside the database. Anon calls it via
`POST /rest/v1/rpc/bump_verified`; no anon `UPDATE`/`DELETE` policies exist. See
`docs/decision-log.md` (OQ-1, resolved).

Consequence that must hold: `pending` rows are never readable anonymously, so the frontend can
never accidentally show them. Public list and map are built from `loadApprovedSpots()` only.

## 4. Where rows come from

| `source` | Who creates it | `status` on insert |
|---|---|---|
| `playbook` | `scripts/seed-spots.mjs` from `data/playbook-spots.json` | `approved` |
| `osm` | `scripts/seed-spots.mjs` from Overpass API | `approved` |
| `user` | the add-spot form in the browser | `pending` |

The playbook JSON is **research data** — do not rewrite it casually or delete it. It comes from the
real Jakarta→Yogyakarta trip playbook, now in the repo at `docs/research-playbook-source.md`
(OQ-6 closed 2026-11-15). The 11 entries transcribed into `data/playbook-spots.json` carry only
what the playbook actually researched; coordinates were resolved against OpenStreetMap
(Nominatim/Overpass), never invented. Terminal Pondok Pinang has no entry on purpose (no
mappable OSM point — street-side shadow terminal), and no SPBU entry exists because the
playbook names no specific station (OQ-6 row in `docs/decision-log.md`).

### OSM tag mapping (from `docs/research-osm-seeding.md`)

Base query tag: `amenity=place_of_worship` + `religion=muslim`. A live test returned **282
elements** in the central Yogya bbox. `amenity=prayer_room` has 0 uses in Indonesia — ignore it.

- `name` → `name` (91% filled; 9% unnamed need a `Musala (tanpa nama)` fallback)
- `building=mosque` + name regex `musal|musoll|mushol|surau|langgar` → `type`
- `opening_hours` → `hours` (only 3% filled — keep `null` by default)
- `toilets`, `drinking_water`, `wheelchair` → optional hints, rarely populated
- **Dedupe** by proximity + name similarity (node-on-building duplicates are common)
- Always send a `User-Agent`; retry with backoff and a mirror fallback (Overpass returns 502s)

**Important honesty limit:** OSM facility tags are effectively empty (toilets 0.4%, drinking
water 0%, opening hours 3%). We cannot promise water/toilet availability from OSM alone. Unknown
stays unknown, and on-site verification is the primary data loop.

Attribution `© OpenStreetMap contributors` is mandatory (ODbL). Data is ODbL licensed.

## 5. Backfill / seed rules

- Never pre-cache OSM tiles (tile usage policy).
- Upsert with a `--dry-run` flag first; show the count before writing.
- Target: **≥ 100 approved spots** across Yogya + the Jakarta→Yogya corridor, including the
  playbook spots (Giwangan musala, Masjid Jami Ni'matul Ittihad, etc.).
- Kemenag/SIMAS data is browse-only with anti-scraping — not usable as open data. Use its counts
  only as a coverage yardstick (Kota Yogya 2023: 542 masjid + 512 musholla vs 282 OSM elements).

## 6. Related docs

- `docs/api-contract.md` — the JS-side field contract
- `docs/research-osm-seeding.md` — the full Overpass research
- `docs/owner-guide.md` — approving pending rows in the dashboard (v0.1) or on `/tinjau.html` (v0.2)

---

## 7. v0.2 additions (not in the v0.1 MVP)

*Design: `docs/proposal-sarankan-perubahan.md`. SQL: `supabase/status-hidden.sql`,
`supabase/suggestions.sql`, `supabase/admin.sql`. Run them in that order.*

### 7.1 `spots.status` gets a third value: `hidden`

The check becomes `status in ('approved','pending','hidden')`. `hidden` is a soft delete: the row
stays in the database, but the public cannot see it. The anon `SELECT` policy still reads only
`approved`, so **no policy changed**. The owner can bring a hidden spot back by setting it to
`approved` again (`Pulihkan` on the review page).

| `status` | Public sees it? | Who sets it |
|---|---|---|
| `pending` | no (only the visitor's own `Tinjauan saya`) | the add-spot form |
| `approved` | yes | owner (`Setujui`, `Pulihkan`) |
| `hidden` | no | owner (`Sembunyikan spot`) |

### 7.2 New table `spot_suggestions`

One row = one visitor's suggested correction for one spot.

| Column | Type | Null? | Default | Meaning |
|---|---|---|---|---|
| `id` | uuid | no | generated | primary key |
| `spot_id` | uuid | no | — | the spot, `references spots(id) on delete cascade` |
| `water` | text | yes | `null` | suggested water value (same 4 values as `spots.water`) |
| `hours` | text | yes | `null` | suggested hours, max 60 characters |
| `bike_parking` | boolean | yes | `null` | suggested bike parking |
| `women_friendly` | boolean | yes | `null` | suggested women-friendly |
| `notes` | text | yes | `null` | suggested note, max 300 characters |
| `gone` | boolean | no | `false` | visitor says `Spot ini sudah tidak ada` |
| `comment` | text | yes | `null` | `Keterangan`, max 300 characters |
| `status` | text | no | `pending` | `pending` or `done` |
| `reviewed_at` | timestamptz | yes | `null` | set when the owner applies or dismisses it |
| `created_at` | timestamptz | no | `now()` | internal |

**`null` means "no change suggested for this field".** So a visitor cannot suggest going back to
`Belum ada info`. A value of `false` is a real suggestion (for example bike parking `true` →
`false`). A row must change something: `gone` is true, or at least one of the five fields is not
`null`. Visitors can never suggest `name`, `type`, `lat` or `lng`.

### 7.3 Owner tables and functions

| Name | What it is |
|---|---|
| `public.admins` | table with one column `user_id uuid primary key references auth.users(id)`. One row per owner. RLS is on and it has no policies, so nobody can read it directly |
| `public.is_admin()` | returns `true` only when the signed-in user is listed in `admins`. For anon it returns `false` |
| `public.apply_suggestion(suggestion_id uuid, fields text[])` | owner only. Copies only the listed `fields` (a subset of `water`, `hours`, `bike_parking`, `women_friendly`, `notes`) from the suggestion into the spot and marks the suggestion `done` with `reviewed_at`, in one transaction. It never touches `gone` and never changes `spots.status` |

### 7.4 RLS summary (v0.2)

| Who | Table | Action | Rule |
|---|---|---|---|
| anon | `spots` | `SELECT` / `INSERT` | **unchanged** from section 3 |
| anon | `spots` | `UPDATE` / `DELETE` | still **forbidden** |
| anon | `spot_suggestions` | `INSERT` | allowed only if `status = 'pending'`, `reviewed_at` is null, the spot is `approved`, and that spot has fewer than 5 pending suggestions (so the 6th is refused) |
| anon | `spot_suggestions` | `SELECT` / `UPDATE` / `DELETE` | **forbidden**. Suggestions are never public |
| signed-in owner (`is_admin()`) | `spots` | `SELECT` / `UPDATE` / `DELETE` | allowed, including `pending` and `hidden` rows |
| signed-in owner (`is_admin()`) | `spot_suggestions` | `SELECT` / `UPDATE` / `DELETE` | allowed |
| signed-in, not in `admins` | any | — | gets no extra rights. Being signed in is not enough |
| anon | `EXECUTE is_admin()` | | allowed, returns `false` |
| signed-in | `EXECUTE apply_suggestion(...)` | | allowed to call, but the function refuses anyone who is not an admin |

The browser still uses only the anon key. The owner's login session plus `is_admin()` in RLS is
what gives extra rights. The `service_role` key is never in the frontend.

### 7.5 Hardening (2026-12-03, `supabase/hardening.sql` and `spam-limits.sql`)

- `admins`: all privileges revoked from `anon` and `authenticated`. Only `is_admin()` (security
  definer) reads it.
- `spots` insert for `anon` is a **column grant**: name, type, lat, lng, water, hours,
  bike_parking, women_friendly, notes, status, source, last_verified_at. `id` and `created_at`
  always come from their defaults. The RLS `WITH CHECK` still forces `pending` + `user`.
- Triggers `spots_limit_pending` (200 pending user spots) and `spot_suggestions_limit_pending`
  (300 pending, 5 per spot, under an advisory lock) also set `created_at` on the server.


---

## 8. v0.3.0 additions (approved 2026-12-03, OQ-22; SQL file `supabase/trust-fields.sql`)

New columns on `spots` (all `boolean`, nullable, no default, existing rows stay `null`):

| Column | Shown in UI as | `true` | `false` | `null` |
|---|---|---|---|---|
| `free_shower` | `Mandi gratis` row | `Ya` | `Tidak` | `Belum ada info` |
| `can_sleep` | `Boleh tidur` row | `Ya` | `Tidak` | `Belum ada info` |
| `safe_at_night` | `Aman malam` row | `Ya` | `Tidak` | `Belum ada info` |

New columns on `spot_suggestions`: the same three booleans (`null` = no change suggested) and
`warning text null check (warning in ('closed','locked_night','unsafe') or warning is null)`.
`warning` is **not** a column on `spots`. The owner reads it on the review page and decides what
to do (edit notes, hide the spot). `apply_suggestion()` accepts the three new field names in
`fields` and never copies `warning`.

The `spot_suggestions_must_change` check also passes when `warning` or any of the three new
booleans is not null. A suggestion with only a `warning` is valid.

The anon insert grant on `spots` (`hardening.sql`) adds `free_shower`, `can_sleep`, `safe_at_night`.

`last_verified_at` is unchanged. The UI text is computed: `Dikonfirmasi hari ini`,
`Dikonfirmasi N hari lalu`, or `Belum diverifikasi` when null.


---

## 9. v0.5.0 additions (approved 2026-12-03, OQ-24; SQL file `supabase/confirmations.sql`)

New table `spot_confirmations`: `id uuid`, `spot_id uuid references spots(id) on delete cascade`,
`device_token text` (16 to 64 characters of `A-Za-z0-9_-`), `created_at timestamptz default now()`.
RLS is on with no policies and no grants: anon and signed-in users cannot read or write it
directly. The token is random and not personal data, and it can be forged.

| Function | Who | Does |
|---|---|---|
| `bump_verified(spot_id uuid, device_token text default null)` | anon | With a token: refuses a bad token, an unapproved spot, the same token within 1 hour, or more than 30 confirmations for the spot in the last hour. Otherwise inserts a row and sets `last_verified_at = now()`. Returns `true` / `false`. Without a token: the old behaviour (one bump per spot per hour). Deletes that spot's rows older than 90 days |
| `confirmation_counts()` | anon | `(spot_id, devices)`: distinct tokens per approved spot in the last 90 days. Numbers only |

`spots` is unchanged. In the app, `spot.confirm_count` is a derived value, not a column.
