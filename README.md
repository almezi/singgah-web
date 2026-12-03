# Singgah

A mobile-first web app where traveling cyclists and backpackers in Indonesia find **free wash &
rest spots**: masjid besar, neighborhood musala, terminal, SPBU, and highway rest areas. It answers
one question: *"di mana saya bisa mandi dan istirahat gratis?"*

Launch area: **Yogyakarta city + the Jakarta→Yogya corridor**. UI language: **Indonesian only**.

---

## Status: v0.1 + v0.2 built, deploy pending (2026-12-03)

The **Vue app is built and runs**: map, list, detail, add-spot sheet, "Masih ada ✓", dark mode,
plus v0.2: **"Sarankan perubahan"** (visitors suggest corrections) and the owner review page
**`/tinjau.html`** (email + password, owner-only). The live Supabase project holds ±7.2k approved
spots (RLS verified). v0.2 was merged into `main` (PR #3, 2026-12-03). A security review
(`docs/security-review-2026-12-02.md`) was done and fixed: split public/admin clients, spam limits,
security headers (`vercel.json`), DB hardening (`supabase/hardening.sql`), self-hosted font.

Remaining before launch (Phase 0 in `tasks/todo.md`): run the SQL files, real seed run, tile provider choice, Vercel account +
deploy (P0–P1), real-phone checklist, tag `v0.2.0`. After launch: see
[`docs/improvement-plan.md`](docs/improvement-plan.md) (proposal). Work is gated: **Specify → Plan
→ Tasks → Implement**, with owner review between phases. See `AGENTS.md` and `tasks/todo.md`.

## The short version of the technology

A **Vue 3 single-page app built with Vite** (OQ-15, 2026-11-14 — JavaScript, no TypeScript).
Bootstrap 5 + Bootstrap Icons, Leaflet 1.9, supabase-js v2 and a self-hosted font
(`@fontsource/plus-jakarta-sans`) are npm dependencies (OQ-2 amended: supabase-js replaces the
plain-fetch wrapper). The browser reads approved spots directly
from Supabase through Row Level Security. Vercel auto-detects Vite (`npm run build` → `dist/`).
A Node seed script (offline, never shipped) fills the database from OSM/Overpass plus researched
playbook data.

```
Browser (phone / laptop)
   ├── Vue app (src/ components + composables)   ← built by Vite, served from dist/
   ├── Bootstrap / Icons / Leaflet / supabase-js ← npm dependencies, bundled
   ├── Supabase REST (anon key, RLS)            ← approved spots only
   ├── /tinjau.html (owner, own login session)  ← review page, separate client
   └── OSM tiles (network only)                 ← one TILE_URL constant
```

Four flows: **read** approved spots (RLS-enforced), **write** anonymous `pending` submissions
and suggestions, **review** (owner only), **verify** `Masih ada ✓` through the rate-limited `bump_verified` Postgres function (decided at
G3). Full detail:
[`docs/architecture.md`](docs/architecture.md).

## Commands

```
npm install                     # once — Vue, Vite, Bootstrap, Leaflet, supabase-js, font
npm test                        # Vitest, single run
npm run build                   # production build into dist/
npm run dev                     # start local dev → Vite dev server (open http://localhost:5173)
Ctrl+C                          # STOP the dev server — press in the same terminal
node scripts/seed-spots.mjs     # Overpass + playbook JSON → Supabase (offline, after schema)
npx vercel --prod               # deploy — auto-detects Vite: builds, serves dist/
```

Full beginner walkthrough (start, stop, what breaks when): [`docs/setup.md`](docs/setup.md) §4.
No linter. `npm test` runs Vitest on the pure helpers; CI runs tests + build on every push and PR.
Real verification is the [manual checklist](docs/manual-test-checklist.md), run before every deploy.

## Documentation

**Start with [`docs/guided-tour.md`](docs/guided-tour.md)** — one plain-English paragraph about
every file, in reading order. Or use the [`docs/README.md`](docs/README.md) index.

| Topic | Doc |
|---|---|
| Technology structure, layers, data flows | [`docs/architecture.md`](docs/architecture.md) |
| Frozen API + file contract for parallel agents | [`docs/api-contract.md`](docs/api-contract.md) |
| `spots` table, values, RLS | [`docs/data-model.md`](docs/data-model.md) |
| Colors, type, pins, accessibility | [`docs/design-system.md`](docs/design-system.md) |
| Every Indonesian UI string | [`docs/ui-copy.md`](docs/ui-copy.md) |
| Local setup | [`docs/setup.md`](docs/setup.md) |
| Deployment + free tiers | [`docs/deployment.md`](docs/deployment.md) |
| Owner operations (approve spots, review page) | [`docs/owner-guide.md`](docs/owner-guide.md) |
| Pre-deploy checklist | [`docs/manual-test-checklist.md`](docs/manual-test-checklist.md) |
| Security review (2026-12-02) and what was fixed | [`docs/security-review-2026-12-02.md`](docs/security-review-2026-12-02.md) |
| Roast, differentiation, improvement tasks, branching (proposal) | [`docs/improvement-plan.md`](docs/improvement-plan.md) |
| Wave P prototype verification record | [`docs/prototype-verification.md`](docs/prototype-verification.md) |
| Locked decisions + open questions | [`docs/decision-log.md`](docs/decision-log.md) |
| Git branching strategy | [`docs/branching-strategy.md`](docs/branching-strategy.md) |
| Plan / task list | [`tasks/plan.md`](tasks/plan.md) · [`tasks/todo.md`](tasks/todo.md) |
| OSM seeding research | [`docs/research-osm-seeding.md`](docs/research-osm-seeding.md) |
| Mobile strategy + cost research | [`docs/research-mobile-strategy.md`](docs/research-mobile-strategy.md) |

**Source of truth:** [`docs/SPEC-singgah.md`](docs/SPEC-singgah.md). **Working rules:**
[`AGENTS.md`](AGENTS.md). When a decision changes, update the spec **first**, then the docs, then
code.

## Hard boundaries

- Anon key only. **Never** put a Supabase `service_role` key in the frontend.
- RLS stays on: anon reads `approved` rows only, inserts forced to `pending` (only the listed
  columns), no anon update/delete. `admins` is closed to anon and authenticated.
- The public client keeps no session; the owner page has its own client and storage key.
- Never deploy with pending spots publicly visible.
- No personal data from visitors (emails, phone numbers), no visitor accounts, no photos, no
  reviews, no PWA/offline. The only login is the owner's.
- Unknown data shows **`Belum ada info`** — never a guessed default.
- OSM tiles are network-only (no bulk/pre-emptive caching); `© OpenStreetMap contributors`
  attribution is mandatory.

Ask the owner before: schema changes, any new dependency, auth changes, photos, hosting switch,
instant-publish.

## Design reference

[`design/singgah-mockup.html`](design/singgah-mockup.html) — approved v0.1 look and tokens.
[`design/singgah-mockup-board.html`](design/singgah-mockup-board.html) (+ `.png`) — 12 frames:
6 desktop 1440×900 + 6 phone 390×844. The phone frames are the component reference.

## Definition of done

A public URL loads on a phone over mobile data · 100+ approved spots including the playbook spots
· anyone can add a spot that lands `pending` and is not public · owner approves it on `/tinjau.html` (or the Supabase
dashboard) and it appears · `Masih ada ✓` updates `last_verified_at` · UI is 100% Indonesian ·
manual checklist passes on a real phone · **the owner completes one real-trip dogfood session**.
