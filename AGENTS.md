# AGENTS.md — Singgah (musafir spot-finder)

## What this repo is

Singgah: a mobile-first web app where cyclists/backpackers in Indonesia find free wash & rest
spots (masjid besar, musala, terminal, SPBU, rest areas). **Status (2026-12-03): app v0.1 and v0.2
are built, not yet deployed.** The Vue 3 + Vite app runs against a live Supabase project (map,
list, detail, add-spot, "Masih ada ✓", dark mode). v0.2 adds "Sarankan perubahan" (visitor
suggestions) and the owner review page `/tinjau.html` (email + password, `admins` table). v0.2 was merged
into `main` with PR #3 (2026-12-03), before v0.1 was deployed (OQ-19). A security review (`docs/security-review-2026-12-02.md`)
was done and its fixes are in: separate public/admin Supabase clients, spam limits, `vercel.json`
security headers, `hardening.sql`, self-hosted font.

Remaining before launch (Phase 0 in `tasks/todo.md`): run the SQL files in Supabase, run the real seed, pick a tile provider, create the Vercel
account and deploy (P0–P1), run the manual checklist on a real phone, and tag `v0.2.0`. After that
the next steps are in `docs/improvement-plan.md` (proposal, needs owner approval per task).

**Stack (OQ-15, 2026-11-14): Vue 3 + Vite** (JavaScript, no TypeScript), with Bootstrap 5 + Icons,
Leaflet 1.9, supabase-js v2 and the self-hosted font `@fontsource/plus-jakarta-sans` as npm
dependencies. The verified plain-JS prototype (`prototype/index.html`) stays untouched as the
design reference. The Supabase URL + anon key live in `src/lib/config.js`. The old `js/config.js`
was deleted (2026-11-24). `tasks/todo.md` is organised in Vue lanes.

## Read these first

- `docs/SPEC-singgah.md` — the source of truth. Scope, data model, boundaries, success criteria.
  Update the spec FIRST when a decision changes, then change code.
- `docs/HANDOFF-musafir-project.md` — project backstory and locked product decisions.
- `README.md` and `docs/README.md` — documentation index; `docs/guided-tour.md` explains every
  file in reading order.
- `docs/api-contract.md` — the frozen DOM IDs, config constants and function signatures. Parallel
  agents call these by name and never edit the owner lane's files.
- `docs/decision-log.md` — locked decisions, open questions, and known contradictions between
  the spec, the prompts and the approved design board. Do not resolve those silently.
- `docs/branching-strategy.md` — git workflow (OQ-13, rewritten 2026-12-03): protected `main`, short-lived
  branches (`build/<release>-<n>`, `feat/`, `fix/`, `chore/`, `spec/`) merged by PR, a tag per deploy. **Branch by phase, not by agent** —
  parallel agents share this working directory, so they commit to the same branch, different files.
- `docs/security-review-2026-12-02.md` — security findings and what was fixed. Read it before
  touching auth, RLS, grants, CSP or the Supabase clients.
- `docs/improvement-plan.md` — post-launch roadmap, task list and branching for it (proposal).
- `docs/prototype-verification.md` — Wave P sign-off (verified 2026-11-10). Read it before
  changing `prototype/index.html`, so a verified flow is not silently regressed.

## Workflow rules (spec-driven development)

- Gated phases: Specify → Plan → Tasks → Implement, with owner review between phases.
  Never write code before the spec/plan is approved **in a later turn**.
- The owner is a beginner coder learning as we go: keep code explicit and simple, comment files
  with one-line "what this does" headers, and be ready to give a guided tour of any file.
- Communicate with the owner in simple English; UI text is Indonesian only.

## Locked decisions (from the spec — do not relitigate silently)

- **Vue 3 + Vite (JavaScript, no TypeScript)** with **Bootstrap 5 + Bootstrap Icons, Leaflet 1.9
  (+ markercluster), supabase-js v2 and `@fontsource/plus-jakarta-sans` as npm dependencies**
  (OQ-15, 2026-11-14; font added 2026-12-03 with the owner's consent). No other dependencies
  without asking the owner.
- Launch area: Yogya city + Jakarta→Yogya corridor only.
- Open add-spot flow, no login for visitors. User submissions land `status='pending'`; only the
  owner approves, on `/tinjau.html` (v0.2; the Supabase dashboard still works as a fallback).
  Only `approved` rows are publicly readable. `hidden` rows are not public either.
- No photos, no visitor accounts, no reviews, no PWA/offline — all parked on purpose. The only
  login is the owner's, on `/tinjau.html`.
- Unknown data shows as "belum ada info" — never invent defaults.

## Commands

```
Install (once):      npm install                     # Vue, Vite, Bootstrap, Leaflet, supabase-js
Test:                npm test                        # Vitest, single run
Dev (local server):  npm run dev                     # Vite dev server with hot reload
Stop (local server): Ctrl+C in the dev terminal      # kills the Vite dev server, nothing is lost
Seed database:       node scripts/seed-spots.mjs     # Overpass + playbook JSON → Supabase
Deploy:              npx vercel --prod               # auto-detects Vite: builds, serves dist/
```

`npm test` (Vitest) covers the pure helpers (`spotView.js`, `filteredSpots`). CI runs tests and
build on every push and PR. No linter. Real verification = manual checklist in
`docs/manual-test-checklist.md` (run before every deploy) + owner dogfooding on a real trip.

## Layout

```
index.html          Vite entry (one root div + module script)
src/main.js         createApp + Bootstrap imports + theme bootstrap
src/App.vue         layout shell: two-pane desktop, bottom sheet mobile
src/lib/            config.js (URL + anon key + TILE_URL) · supabase.js (client + 3 API functions)
src/composables/    useSpots.js · useGeolocation.js
src/components/     MapPane.vue · SpotList.vue · SpotDetail.vue · AddSpotSheet.vue · SuggestChangeSheet.vue · DarkModeToggle.vue
src/admin/          owner review page code (api.js is its own Supabase client) — loaded only by tinjau.html
tinjau.html         second Vite entry: the owner review page
vercel.json         security headers (CSP, frame-ancestors, nosniff, referrer policy)
supabase/           schema · policies · constraints · functions/bump_verified · status-hidden · suggestions ·
                    admin · spam-limits · hardening (run order: supabase/README.md)
scripts/            seed-spots.mjs
data/               playbook-spots.json (real researched spots — research data, do not rewrite casually)
design/             singgah-mockup.html (UI mockup reference — approved look, tokens, palettes)
prototype/          index.html (verified plain-JS prototype — untouched design reference)
docs/               SPEC-singgah.md, HANDOFF-musafir-project.md, *_PROMPT-singgah.md,
                    manual-test-checklist.md + architecture.md, api-contract.md,
                    data-model.md, design-system.md, ui-copy.md, setup.md,
                    deployment.md, owner-guide.md, decision-log.md, guided-tour.md,
                    README.md, research-*.md
tasks/              plan.md, todo.md (created in planning phase)
README.md           project entry point + documentation index
```

## Hard boundaries

- **Never** put the Supabase `service_role` key anywhere in the frontend. Anon key only; RLS
  must stay enabled (anon: read approved + insert pending; no anon update/delete).
- **Never** collect personal data (emails, phone numbers).
- **Never** deploy with pending spots publicly visible.
- The public client (`src/lib/supabase.js`) is stateless (`persistSession:false`). The admin client
  (`src/admin/api.js`) uses its own storage key `singgah-admin-auth`. Never share a client or
  session between them.
- Anon may insert only the listed `spots` columns (`hardening.sql`); `admins` is closed to anon
  and authenticated. Keep `vercel.json` CSP in step with any new external host (tiles, fonts).
- Ask the owner before: schema changes, any dependency beyond the locked list above, auth changes,
  photos, hosting switch, instant-publish.
- Verify write path (decided at G3, 2026-11-09): "Masih ada ✓" calls the `bump_verified(spot_id)`
  Postgres function (`security definer`) — updates only `last_verified_at`, rate-limited to one
  bump per spot per hour. No anon UPDATE/DELETE policies. See SPEC Open Question 1 (resolved).
