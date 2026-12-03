# Turn `/tinjau.html` into a focused Singgah owner workspace

Written against: `b43330f9849ddb1237a8f57adfd6d6ecdc96582e` plus the current uncommitted v0.3.0 fields in `src/admin/`

## Evidence chain

- Surface: `/tinjau.html`, including `loading`, `login`, `denied`, `error`, and authenticated states; tabs `Spot baru`, `Saran perubahan`, and `Semua spot`
- Problem: the page renders as mostly raw Bootstrap rather than the approved Singgah interface. Its shell and tabs use `.container`, `.row`, `.col-*`, `.nav`, and `.list-group`, while `src/assets/bootstrap-custom.scss` explicitly does not import Bootstrap container/grid/nav/list-group modules. The public-app `body { overflow: hidden; }` rule also reaches this separate entry without an admin scroll owner. Admin cards, navigation, empty states, and login therefore lack one coherent responsive layout and visual hierarchy.
- Design evidence: `docs/design-system.md` §§1, 4–6; shared tokens in `src/assets/main.css`; Plus Jakarta Sans imports and theme bootstrap in `src/admin/main.js`; approved public-app shell and card treatment in `src/App.vue`, `src/components/SpotList.vue`, and `src/components/SpotDetail.vue`
- Owner: a new route-local stylesheet `src/admin/admin.css`, imported only by `src/admin/main.js`
- Scope and affected surfaces: `src/admin/AdminApp.vue`, `LoginForm.vue`, `NewSpotsTab.vue`, `SuggestionsTab.vue`, `AllSpotsTab.vue`, route-local CSS, and the owner-page sections of `docs/design-system.md`, `docs/ui-copy.md`, and `docs/manual-test-checklist.md`
- Uncertainty: live authenticated data is unavailable during implementation unless the owner supplies a safe test account. Static loading/login/denied/error states can still be browser-verified locally; authenticated states need owner verification if no test session is available.

## Design decision

Use a compact, content-first owner workspace built from Singgah's existing warm sand, white surface, dark green ink, teal action color, 14–16px radii, Plus Jakarta Sans, and dark-theme tokens. Give the page one sticky utility header, one clearly selected tab bar, and one restrained content surface. Use thin borders and only the existing soft shadow on the main surface. Do not add gradients, oversized welcome copy, decorative statistics, glass effects, stock dashboards, or a new dependency.

The page remains an operations tool: dense enough to review several records, but with clear grouping and 44px controls. Mobile stays a single column. At `>= 992px`, pending spot cards use two columns and the `Semua spot` search/results and selected editor can use a 320px + flexible two-column workspace. All behavior, API calls, security gates, destructive confirmations, and Indonesian labels remain unchanged.

## Reuse

- Tokens: `--singgah-page`, `--singgah-card`, `--singgah-surface-2`, `--singgah-line`, `--singgah-ink`, `--singgah-muted`, `--singgah-primary-soft`, `--singgah-shadow-soft`, `--singgah-radius-sm`, `--singgah-radius-md`, Bootstrap semantic colors and focus ring from `src/assets/main.css`
- Typography: existing self-hosted Plus Jakarta Sans weights from `src/admin/main.js`
- Controls: existing Bootstrap form, button, badge, alert, card, spinner, and close modules already imported by `src/assets/bootstrap-custom.scss`
- Icons: existing Bootstrap Icons bundle
- Exemplar: compact brand header and surface hierarchy in `src/App.vue`; bordered spot cards and semantic status treatments in `src/components/SpotList.vue` and `src/components/SpotDetail.vue`

## Changes

1. `src/admin/admin.css` (new route-local stylesheet)
   - Change: own scrolling for the admin entry; define the responsive shell, sticky header, brand lockup, tab bar, content surface, card grid, form density, search/results workspace, loading/empty states, action rows, dark-theme adjustments, focus states, and reduced-motion behavior using existing tokens.
   - Preserve: global public-app styles and every existing Bootstrap semantic state.
   - Verify: the admin page scrolls independently; no horizontal overflow at 320px; no CSS affects `index.html` because this file is imported only by the admin entry.

2. `src/admin/main.js`
   - Change: import `./admin.css` after shared CSS so admin-specific layout safely overrides the public app's fixed-shell assumptions.
   - Preserve: font loading, theme bootstrap, and Vue mount behavior.
   - Verify: public bundle does not include admin CSS; admin bundle does.

3. `src/admin/AdminApp.vue`
   - Change: replace the unsupported container/nav composition and inline width with semantic admin classes. Build a sticky utility header with the Singgah wordmark, `Panel pemilik` context, and quiet `Keluar` action. Place authenticated tabs in a labelled, horizontally scrollable tab bar with icon + text and an obvious active state. Wrap each page state in the same focused content surface.
   - Preserve: `checkAccess`, `isAdmin()` gate, view state machine, sign-out behavior, tab IDs, component mounting rules, and all security-sensitive conditions.
   - Verify: loading, error, login, denied, and ready states each have exactly one `h1`; tabs retain `role="tablist"`, `role="tab"`, and `aria-selected`; keyboard focus remains visible.

4. `src/admin/LoginForm.vue`
   - Change: remove inline sizing, use the shared admin surface, add a short Indonesian context line, and arrange labels, controls, error, and primary action with deliberate spacing. Keep the form compact instead of creating a decorative hero or split screen.
   - Preserve: fields, autocomplete values, validation, loading behavior, error mapping, and submit event.
   - Verify: form is usable at 320px, submit remains at least 44px tall, and the error does not shift controls outside the card.

5. `src/admin/NewSpotsTab.vue`
   - Change: add a section header and direct queue description; replace unsupported `.row/.col-*` layout with named CSS grid classes; style each pending spot as a review card with full-width map, grouped form sections, and a sticky-looking but non-sticky action footer. Use compact three-column trust fields only when space allows, otherwise stack them. Replace inline map height with a class.
   - Preserve: Leaflet mount refs, every field, v0.3.0 trust fields, validation, save/approve/reject behavior, irreversible rejection copy, and busy/error states.
   - Verify: two cards fit at desktop without cramped labels; one card fills mobile; map does not overflow rounded corners; destructive action stays visually separate from primary approval.

6. `src/admin/SuggestionsTab.vue`
   - Change: present each suggestion as a comparison card. Group warnings above the changed fields, render each selected field as a readable current-to-proposed row, and place `Terapkan`/`Abaikan` in a consistent footer. Make loading, retry, and empty states use the route's shared state treatment.
   - Preserve: default checked fields, apply/dismiss/hide workflows, warning-only behavior, comments as plain text, confirmations, and disabled states.
   - Verify: long spot names and comments wrap; old/new values stay distinguishable without relying on color; warning-only cards still have an available `Abaikan` action.

7. `src/admin/AllSpotsTab.vue`
   - Change: add a section header; group search and results in a compact search panel. On desktop, place the results rail beside the selected edit form; on mobile, stack them. Replace unsupported list-group composition and inline heights with admin classes. Keep status badges and show selected state with border, icon/text, and background rather than color alone.
   - Preserve: minimum two-character search, debounce/search behavior, selection, all edit fields, hide/restore confirmation, status handling, success/error announcements, and close behavior.
   - Verify: result names wrap without covering badges; selected state is keyboard-visible and not color-only; the edit form stays readable with long notes and at 320px.

8. `docs/design-system.md`, `docs/ui-copy.md`, `docs/manual-test-checklist.md`
   - Change: record the accepted owner-workspace composition, the new `Panel pemilik` and short login context copy, and viewport/state checks for `/tinjau.html`.
   - Preserve: public-app design contract and all existing locked copy.
   - Verify: every new visible string is Indonesian and documented before release.

## Scope

- Inherit: all `/tinjau.html` states and the three authenticated tabs.
- Verify: light and dark themes, 320px, 390px, 768px, 1024px, and 1440px widths; loading, empty, error, warning, confirmation, busy, success, hidden-spot, and long-content states.
- Exclude: Supabase/API changes, auth changes, public app redesign, dashboard statistics, bulk actions, pagination, theme toggle, new dependencies, altered moderation policy, changed form fields, and changes to `prototype/` or approved public mockups.

## Validation

- Product: owner signs in, reviews a pending spot, applies or dismisses a suggestion, searches/edits a spot, hides/restores it, and signs out; outcomes match existing behavior.
- Interface: verify all listed states and viewports; tab through header, tabs, cards, forms, confirmations, and results; check no clipped content or horizontal page scroll; verify visible focus and 44px targets; verify light and dark themes.
- System: confirm only existing Singgah tokens, Bootstrap modules, and Bootstrap Icons are used; confirm there is no new parallel color palette, font, generic dashboard component, dependency, or global public-app override.
- Repository: `npm test` → all tests pass; `npm run build` → both Vite entries build; browser console → no errors or warnings on `/tinjau.html`; grep built assets or inspect Vite output → admin CSS stays in the admin entry.

## Stop conditions

- Stop if the redesign requires an auth, database, moderation-workflow, or API-contract change.
- Stop if current uncommitted v0.3.0 admin-field work conflicts with a markup edit instead of silently overwriting it.
- Stop if authenticated browser verification would require reading or exposing the owner's real credentials; ask the owner to run the authenticated checklist instead.

## Design documentation

- After acceptance and validation: add an owner-workspace subsection to `docs/design-system.md`, add the two accepted strings to `docs/ui-copy.md`, and extend `docs/manual-test-checklist.md` with `/tinjau.html` visual checks.
