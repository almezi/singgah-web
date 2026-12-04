# API & file contract — Singgah

*What this doc does: writes down the frozen interface so parallel agents never edit each other's
files. This is the companion to `tasks/todo.md` and `docs/architecture.md`.*

**Status: FROZEN 2026-11-14 — Wave 0 (F1–F6) executed; contract is now read-only for all lanes.**
Revised 2026-11-14 for the Vue 3 + Vite stack (OQ-15). It is derived from `docs/SPEC-singgah.md` →
Data Model and `tasks/todo.md` → F (Foundation). If a lane needs a change, it reports back to the
owner instead of editing.

---

## 1. Ownership (one file, one owner)

| File | Owner lane | Writes | Everyone else |
|---|---|---|---|
| `index.html` (Vite entry) | F (wave 0) | root div + module script | Read only |
| `package.json`, `vite.config.js` | F | dependencies + build config | Read only |
| `src/main.js` | F (wave 0), then I only (wave 4) | createApp, CSS imports, theme bootstrap | Read only |
| `src/App.vue` | F (wave 0), then I only (wave 4) | layout shell, component wiring | Read only |
| `src/lib/config.js` | F | constants | Read only |
| `src/lib/supabase.js` | F | Supabase calls + SPOT field list | Read only |
| `src/composables/useSpots.js` | F | shared spots state | Read only |
| `src/composables/useGeolocation.js` | F | geolocation wrapper | Read only |
| `src/lib/toast.js` | F | `showToast(message)` global Bootstrap toast | Read only |
| `src/components/MapPane.vue` | A | map behaviour | Read only |
| `src/components/SpotList.vue`, `SpotDetail.vue` | B | list/detail/verify | Read only |
| `src/components/AddSpotSheet.vue` | C | add flow + form | Read only |
| `src/components/DarkModeToggle.vue` | F | theme toggle | Read only |
| `data/`, `scripts/` | D | seed data + script | Read only |
| `supabase/` | E | schema + RLS + verify write path | Read only |
| `docs/`, `README.md` | T | documentation | Read only |

Rule: **no two agents write the same file.** Cross-lane work happens through the frozen contract
below (api functions, props/emits, `useSpots` state) only.

## 2. Component contract (props down, events up; `App.vue` wires everything)

| Component | Props (in) | Emits (out) | Job |
|---|---|---|---|
| `MapPane.vue` | `spots` (already filtered), `pinMode`, `selectedId` | `select(spotId)`, `pin-placed(lat, lng)` | Leaflet map, pins (selected pin is highlighted + map flies to it), geolocate button, pin-drop mode |
| `SpotList.vue` | `spots` (filtered), `query`, `type`, `flags` (v0.3.0), `need`, `locating`, `routeAhead` (v0.4.0), `pendingMine`, `userPos` | `update:query`, `update:type`, `update:flags` (v0.3.0), `update:need`, `load-route(file)`, `clear-route` (v0.4.0), `select(spotId)` | cards, search, chips, `Tinjauan saya` |
| `SpotDetail.vue` | `spot` | `close`, `verify(spotId)` | detail fields, `Masih ada ✓`, `Rute` |
| `AddSpotSheet.vue` | `active` (flow started), `pin` (`{lat,lng}` or `null`), `submitState` (`idle/pending/success/error`) | `cancel`, `submit(payload)` | banner, form, honest success state (success only after the write resolves) |
| `DarkModeToggle.vue` | — | — | `data-bs-theme` + `localStorage` |

The "+ Tambah" FAB is rendered by `App.vue` (integrator, Wave 4); it starts the add flow
(`active` + `pinMode`) and consumes `submit(payload)` via `useSpots().addPending`.

Element IDs (`#map`, `#spot-list`, …) live **inside** each component's own template and are not
reached across components — a lane touches only its own template.

## 3. Config constants (`src/lib/config.js`, F2)

| Constant | Value | Rule |
|---|---|---|
| `SUPABASE_URL` | project REST URL | anon project only |
| `SUPABASE_ANON_KEY` | public anon key | **never** `service_role` |
| `TILE_URL` | `https://tile.openstreetmap.org/{z}/{x}/{y}.png` | the **only** tile URL in the repo |

The owner's values were migrated from the old `js/config.js` in F2 (file deleted 2026-11-24). A `.env.local` with `VITE_*` names may override them; `.env.local` is gitignored.
No tile URL, project URL, or key may appear in any other file. Seed credentials live in an
environment variable read by `scripts/seed-spots.mjs` and are never committed.

## 4. `src/lib/supabase.js` function signatures (F3)

Access style decided at OQ-2 (2026-11-09, plain fetch) and **amended 2026-11-14 (OQ-15):
supabase-js v2 via npm** — the standard client, same REST endpoint underneath.

| Export | Shape | Does |
|---|---|---|
| `supabase` | client instance | `createClient(SUPABASE_URL, SUPABASE_ANON_KEY)` |
| `loadApprovedSpots()` | `async () => SPOT[]` | `from('spots').select('*').eq('status','approved')` |
| `insertPendingSpot(payload)` | `async (object) => void` | insert with `status:'pending'`, `source:'user'`, `last_verified_at:null` |
| `bumpVerified(spotId)` | `async (uuid) => void` | `rpc('bump_verified')` — `security definer` Postgres function, 1 bump/spot/hour (G3, decided 2026-11-09) |

`isUnknown(value)` moved to `src/lib/spotView.js` on 2026-11-15 (review: it is a presentation
helper, not a database concern) — together with the shared type metadata (SPOT_TYPES,
TYPE_GLYPHS, WATER_LABELS, TYPE_CHIPS, relTime, verifyText) that SpotList and SpotDetail both use.

Reference style from the spec (simple, explicit, one job):

```js
// src/lib/supabase.js — satu pintu untuk semua panggilan Supabase
import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

export async function loadApprovedSpots() {
  const { data, error } = await supabase
    .from('spots')
    .select('*')
    .eq('status', 'approved');
  if (error) throw error;
  return data; // array of SPOT objects
}
```

Code style: `camelCase` functions/variables, `PascalCase.vue` components, one job per file, every
file starts with a one-line comment saying what it does, code comments in simple English, UI
strings in Indonesian. No TypeScript in v0.1.

## 5. The frozen `SPOT` field contract

Field names are **exactly** the `spots` table columns. Do not rename, do not add, do not drop.
(v0.3.0 adds `free_shower`, `can_sleep`, `safe_at_night`: boolean / null, `null` = **belum ada info**, never guessed. Approved 2026-12-03, OQ-22.)

```text
id, name, type, lat, lng, water, hours, bike_parking, women_friendly,
free_shower, can_sleep, safe_at_night (v0.3.0),
notes, status, source, last_verified_at, created_at
```

| Field | Type | Allowed values |
|---|---|---|
| `id` | uuid | generated |
| `name` | text | required |
| `type` | text | `masjid_besar` · `musala` · `terminal` · `spbu` · `rest_area` |
| `lat`, `lng` | double | required |
| `water` | text / null | `kran_mandi` · `wudhu_only` · `air_isi` · `tidak_ada` · `null` |
| `hours` | text / null | free text, e.g. `'24 jam'` |
| `bike_parking` | boolean | default `false` |
| `women_friendly` | boolean / null | `null` = **belum ada info**, never guessed |
| `notes` | text / null | etiquette notes |
| `status` | text | `approved` · `pending` (default `pending`) |
| `source` | text | `osm` · `playbook` · `user` (default `user`) |
| `last_verified_at` | timestamptz / null | `null` = belum diverifikasi |
| `created_at` | timestamptz | default `now()` |

Unknown data rule: `isUnknown(value)` returns `'Belum ada info'`. **Never invent a default.**

## 6. Shared state (`src/composables/useSpots.js`, F6)

One composable holds all list/map state; `App.vue` owns it and passes it down as props.

| Member | Shape | Job |
|---|---|---|
| `spots` | `ref<SPOT[]>` | approved spots only (from `loadApprovedSpots()`) |
| `pendingMine` | `ref<SPOT[]>` | the user's own pending spots (`localStorage` of submitted ids) |
| `query`, `type` | `ref<string>` | search text + selected type chip |
| `filteredSpots` | `computed<SPOT[]>` | applies `query` + `type` (drives both list and map) |
| `TYPES` | `string[]` | `masjid_besar · musala · terminal · spbu · rest_area` |
| `load()` | `async () => void` | initial read |
| `addPending(payload)` | `async () => void` | submit + record in `pendingMine` |
| `markVerified(spotId)` | `async () => void` | `bumpVerified` + refresh the row; throws an error with `code === 'RATE_LIMITED'` when the spot was confirmed in the last hour |

`src/composables/useGeolocation.js` (owned by F): `useGeolocation()` →
`{ position: ref<{lat,lng}|null>, loading, locate() }`. `locate()` resolves `{lat,lng}` or shows
the `Lokasi tidak tersedia.` toast and rejects — the app stays usable (A5). MapPane owns the
geolocate button; `App.vue` passes `position` to `SpotList` as the `userPos` prop (distance text).

## 7. Contract change process

1. A lane discovers it needs a new field, prop, emit, or function.
2. It **reports back** to the owner. It does not edit `src/lib/*`, `src/composables/useSpots.js`,
   or another lane's component.
3. Owner decides. If the `spots` table or stack changes, `docs/SPEC-singgah.md` is updated
   **first**.
4. This doc is updated, then the F/I lane implements it.

Hard boundaries that never change: anon key only, RLS on, pending never public, no personal data,
no `service_role` in the frontend, UI 100% Indonesian.

---

## 8. v0.2 contract — "Sarankan perubahan" + owner review page (FROZEN 2026-11-28, OQ-18)

*Design: `docs/proposal-sarankan-perubahan.md`. Plan: `tasks/todo.md` → v0.2. Everything below is
additive: sections 1–7 are unchanged. Same change process as §7: lanes report, they never edit.*

### 8.1 New files and owners

| File | Owner lane | Everyone else |
|---|---|---|
| `supabase/status-hidden.sql`, `supabase/suggestions.sql` | S | Read only |
| `supabase/admin.sql` | H | Read only |
| `src/lib/suggestionView.js` (+ `.test.js`), additions to `src/lib/supabase.js`, additions to `src/composables/useSpots.js` | L | Read only |
| `src/components/SuggestChangeSheet.vue`, `src/components/SpotDetail.vue` | U | Read only |
| `src/admin/api.js` | R1 | Read only |
| `src/admin/LoginForm.vue` | R2 | Read only |
| `src/admin/NewSpotsTab.vue` | R3 | Read only |
| `src/admin/SuggestionsTab.vue` | R4 | Read only |
| `src/admin/AllSpotsTab.vue` | R5 | Read only |
| `src/App.vue`, `vite.config.js`, `tinjau.html`, `src/admin/main.js`, `src/admin/AdminApp.vue` | VI (integrator) | Read only |
| `docs/data-model.md`, `ui-copy.md`, `owner-guide.md`, `manual-test-checklist.md`, `guided-tour.md` | W | Read only |

### 8.6 v0.4.0 additions (OQ-23, planned)

| Export | File | Shape | Does |
|---|---|---|---|
| `distanceKm(a, b)` | `src/lib/geo.js` | `({lat,lng}, {lat,lng}) => number` | straight-line distance in km (haversine). `SpotList.distanceText` will use it |
| `parseGpx(text)` | `src/lib/geo.js` | `(string) => [{lat,lng}]` | reads the `lat`/`lon` attributes of `<trkpt>` (else `<rtept>`); skips invalid points; throws `Berkas GPX tidak bisa dibaca.` when fewer than 2 valid points; thins to at most 5000 points |
| `distanceToRouteKm(point, route)` | `src/lib/geo.js` | `=> number` | shortest distance from a point to the route line |
| `alongRouteKm(point, route)` | `src/lib/geo.js` | `=> number` | km from the route start to the nearest point on the line |
| `spotsAlongRoute(spots, route, { fromKm, maxKm = 50, corridorKm = 3 })` | `src/lib/geo.js` | `=> [{ spot, alongKm, aheadKm }]` | spots in the corridor, `0 <= aheadKm <= maxKm`, in route order |
| `sortByDistance(spots, pos)` | `src/lib/geo.js` | `=> spots[]` | nearest first; spots without valid coordinates last |
| `matchesNeed(spot, need)` / `NEEDS` | `src/lib/spotView.js` | `=> boolean` / `[{value,label,icon}]` | start-panel rules from SPEC v0.4.0 |
| `useRoute()` | `src/composables/useRoute.js` | `{ route, loadFile(file), clear() }` | shared state, memory only. `loadFile` returns true/false and shows the toast itself; files over 5 MB are refused before reading |
| `useSpots().need` | `src/composables/useSpots.js` | `ref('' \| 'mandi' \| 'tidur' \| 'salat' \| 'air')` | start-panel filter, combined with the existing filters |

### 8.7 v0.5.0 additions (OQ-24)

| Export | File | Shape | Does |
|---|---|---|---|
| `getDeviceToken(storage?)` | `src/lib/deviceToken.js` | `=> string` | random 32-hex token kept in `localStorage` key `singgah-device`; a stored value with a wrong shape is replaced; works without storage |
| `bumpVerified(spotId)` | `src/lib/supabase.js` | `async (uuid) => boolean` | now calls `rpc('bump_verified', { spot_id, device_token })` |
| `loadConfirmationCounts()` | `src/lib/supabase.js` | `async () => { [spotId]: number }` | `rpc('confirmation_counts')`; any failure returns `{}` |
| `spot.confirm_count` | `useSpots` | integer, derived | set after `load()` and after `markVerified`; 0 when unknown. Not a database column |

### 8.2 Public app signatures

| Export | File | Shape | Does |
|---|---|---|---|
| `SUGGEST_FIELDS` | `src/lib/suggestionView.js` | `['water','hours','bike_parking','women_friendly','notes']`; v0.3.0 adds `'free_shower','can_sleep','safe_at_night'` (and `warning` as a separate suggestion field) | the only fields a visitor may suggest |
| `changedFields(current, form)` | `src/lib/suggestionView.js` | `(SPOT, object) => object` | returns only keys of `SUGGEST_FIELDS` whose value in `form` differs from `current`. Returns `{}` if nothing differs. A value of `false` is a real change (e.g. `true → false`). A key missing from `form` is "no change". Never returns `undefined` values |
| `insertSuggestion(spotId, changes)` | `src/lib/supabase.js` | `async (uuid, object) => void` | inserts into `spot_suggestions`. `changes` may hold the five `SUGGEST_FIELDS`, `gone` (boolean) and `comment` (string, max 300). Throws **before** any network call if `changes` has no field and `gone` is not `true`. Insert with **no `.select()`** (same reason as `insertPendingSpot`) |
| `suggestChange(spotId, changes)` | `useSpots()` | `async (uuid, object) => void` | calls `insertSuggestion`; rethrows on failure so the UI never shows false success. Does **not** change `spots` or `filteredSpots` |

**Null means "no change".** In `spot_suggestions`, a `null` column means the visitor suggested
nothing for that field. A visitor cannot suggest going back to `Belum ada info`.

### 8.3 Component contract additions

| Component | Props (in) | Emits (out) | Job |
|---|---|---|---|
| `SuggestChangeSheet.vue` | `active` (boolean), `spot` (`SPOT` or `null`), `submitState` (`idle/pending/success/error`) | `cancel`, `submit(changes)` | offcanvas, pre-filled from `spot`, `Kirim saran` disabled until something differs or `Spot ini sudah tidak ada` is ticked. Emits only `changes` (changed fields + optional `gone` + optional `comment`). Success view only when `submitState === 'success'` |
| `SpotDetail.vue` (addition) | unchanged | adds `suggest(spotId)` | secondary button `Sarankan perubahan` below `Masih ada ✓` |

`App.vue` owns the sheet's open state, calls `suggestChange`, sets `submitState`, and shows the
toast. The sheet never imports `supabase.js` or `useSpots`.

### 8.4 Admin API (`src/admin/api.js`, lane R1)

The only admin file that talks to Supabase. It creates its **own** client with the same anon key and
`auth.storageKey = 'singgah-admin-auth'`. The public client in `src/lib/supabase.js` keeps no session
(`persistSession: false`), so being signed in at `/tinjau.html` never changes how the public app talks
to the database (public write policies are `to anon` only).
The signed-in session plus `is_admin()` in RLS gives the owner more rights; the key stays anon.

| Export | Shape | Does |
|---|---|---|
| `signIn(email, password)` | `async => session` | `auth.signInWithPassword`; throws on failure |
| `signOut()` | `async => void` | `auth.signOut` |
| `getSession()` | `async => session or null` | current session |
| `isAdmin()` | `async => boolean` | `rpc('is_admin')`; `false` for anyone not in `admins` |
| `listPendingSpots()` | `async => SPOT[]` | `spots` where `status='pending'`, newest first |
| `approveSpot(id)` | `async => void` | `status → 'approved'` |
| `rejectSpot(id)` | `async => void` | deletes the pending row |
| `listPendingSuggestions()` | `async => SUGGESTION[]` | pending rows, newest first, each with a `spot` object (current values) |
| `applySuggestion(id, fields)` | `async (uuid, string[]) => void` | `rpc('apply_suggestion', { suggestion_id, fields })`; `fields` ⊆ `SUGGEST_FIELDS` |
| `dismissSuggestion(id)` | `async => void` | marks `done` + `reviewed_at`, changes nothing else |
| `hideSpot(id)` | `async => void` | `status → 'hidden'` |
| `restoreSpot(id)` | `async => void` | `status → 'approved'` |
| `searchSpots(query)` | `async => SPOT[]` | name search over `approved` and `hidden`, max 50 |
| `updateSpot(id, changes)` | `async (uuid, object) => void` | updates `name, type, lat, lng, water, hours, bike_parking, women_friendly, notes` only |

`SUGGESTION` = the `spot_suggestions` columns (§8.5) plus `spot` (the current `SPOT` row).

### 8.5 Database names

`spots.status` check becomes `('approved','pending','hidden')`. Anon policies on `spots` are
**unchanged**; `hidden` rows are invisible to anon because the select policy reads only `approved`.

```text
public.spot_suggestions
  id uuid pk, spot_id uuid → spots(id) on delete cascade,
  water text null, hours text null, bike_parking boolean null,
  women_friendly boolean null, notes text null,
  gone boolean not null default false, comment text null,
  status text not null default 'pending' ('pending'|'done'),
  reviewed_at timestamptz null, created_at timestamptz default now()

public.admins (user_id uuid primary key references auth.users(id))
public.is_admin() returns boolean            -- true only for users listed in admins
public.apply_suggestion(suggestion_id uuid, fields text[]) returns void
```

Rules: anon may only `insert` into `spot_suggestions` (forced `status='pending'`, `reviewed_at`
null, spot must be `approved`, max 5 pending per spot). Anon has **no** select/update/delete on it.
All owner policies check `is_admin()`. `apply_suggestion` checks `is_admin()` itself, copies only
the listed `fields` from the suggestion into the spot, and marks the suggestion `done` in one
transaction. It never touches `gone`: hiding a closed spot is always the owner's explicit
`hideSpot(id)`.

### 8.6 Admin component contract

All admin components import `./api.js` directly (they are a separate page, not part of the public
`App.vue` flow). Props and emits:

| Component | Props | Emits | Job |
|---|---|---|---|
| `LoginForm.vue` | — | `signed-in` | email + password form, Indonesian errors, no sign-up link |
| `NewSpotsTab.vue` | — | — | `Spot baru`: pending list, edit, `Setujui`, `Tolak` (confirm before delete) |
| `SuggestionsTab.vue` | — | — | `Saran perubahan`: current vs suggested, per-field checkbox, `Terapkan`, `Abaikan`, `Sembunyikan spot` (confirm) |
| `AllSpotsTab.vue` | — | — | `Semua spot`: search, edit, `Pulihkan` for hidden |
| `AdminApp.vue` | — | — | login gate (`isAdmin()` must be true), three tabs, `Keluar` |

Hard boundaries unchanged: anon key only, no `service_role` in any frontend file, pending and
hidden rows never public, no personal data from visitors.
