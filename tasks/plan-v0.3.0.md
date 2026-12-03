# Plan v0.3.0 — Make the data more useful (PROPOSAL, not approved)

*What this does: proposes the D1–D5 steps from `docs/improvement-plan.md` Phase 2. Branch: `build/v0.3.0`. Nothing here is built yet.*

## Decisions the owner must make (before any code)

1. **Schema change approved?** Add 3 columns to `spots` and 4 to `spot_suggestions`.
2. **Should "terakhir dikonfirmasi N hari lalu" need a new column?** Proposal: no. Compute it from `last_verified_at`.
3. **Warning flag design (D5).** Proposal: one new column `warning` on `spot_suggestions` only
   (`closed`, `locked_night`, `unsafe`, or null). It is NOT added to `spots`. The owner sees it on
   the review page and decides what to do (edit notes or hide the spot). Visitors never see a
   public warning. Alternative: also add `spots.warning` so approved warnings show on the map.
   That is a bigger change and is not proposed here.
4. **Filter chips.** Proposal: 3 new chips (Mandi gratis, Boleh tidur, Aman malam). Each shows only spots where the value is `true`.
5. **Existing spots.** All new values start as `null` ("Belum ada info"). No guessing, no backfill.

## Schema (D1, D2)

`spots` (all `boolean`, nullable, no default): `free_shower`, `can_sleep`, `safe_at_night`.
`spot_suggestions`: the same 3 booleans + `warning text check (warning in ('closed','locked_night','unsafe') or warning is null)`.
Also update:
- `spot_suggestions_must_change` check (a suggestion may now change only a new field or a warning).
- `hardening.sql` grant: add the 3 columns to the anon insert grant on `spots`.
- `apply_suggestion()` in `admin.sql`: accept the 3 new field names. `warning` is never applied to `spots`.
- New file `supabase/trust-fields.sql` (safe to re-run), listed in `supabase/README.md` run order.

## Code (D3, D4, D5)

| Area | Files | Change |
|---|---|---|
| Copy | `docs/ui-copy.md` | Indonesian labels first (Mandi gratis, Boleh tidur, Aman malam, Peringatan options) |
| Pure helpers | `src/lib/spotView.js`, `suggestionView.js` + tests | 3-state labels; `confirmedAgo(last_verified_at, now)`; `filteredSpots` handles new chips |
| API | `src/lib/supabase.js`, `src/admin/api.js` | New columns in select and insert; suggestion payload |
| UI | `AddSpotSheet`, `SuggestChangeSheet`, `SpotDetail`, `SpotList` (chips) | New 3-state fields; warning select; "Dikonfirmasi N hari lalu" |
| Admin | `SuggestionsTab`, `NewSpotsTab`, `AllSpotsTab` | Show and apply new fields; show the warning flag |
| Seed | `scripts/seed-spots.mjs` | No change expected (nulls). Check only. |
| Docs | SPEC, `data-model.md`, `api-contract.md`, `decision-log.md`, `owner-guide.md`, `manual-test-checklist.md` | Spec first, then the rest |

"N hari lalu" rules (no invention): today → `Dikonfirmasi hari ini`; 1+ days → `Dikonfirmasi N hari lalu`;
null → `Belum diverifikasi`. No dependency needed (plain date math).

## Order of work

1. Owner approves this plan. (gate)
2. D1: update SPEC, `data-model.md`, `api-contract.md`, decision log (new OQ row). Owner approves. (gate)
3. D2: write `trust-fields.sql`. Owner runs it in Supabase. Check add-spot still works.
4. D3 + D4: ui-copy, helpers + tests, then components.
5. D5: warning select, admin display.
6. `npm test`, `npm run build`, manual checklist on a phone, PR, tag `v0.3.0` after deploy.

## Risks

- `v0.2.0` is not deployed yet. Running `trust-fields.sql` before the earlier SQL files fails. Run order matters.
- Anon insert grant is column-based: forgetting a new column breaks add-spot for visitors.
- The warning flag is only as useful as the owner's review habit. It does not protect visitors by itself.
