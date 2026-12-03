# Plan v0.4.0 — Core experience (PROPOSAL, not approved)

*What this does: proposes X1–X4 from `docs/improvement-plan.md` Phase 3. No schema change, no new dependency, no CSP change. Nothing is built.*

## What it is

1. **Start screen "butuh apa sekarang" (X1, X2).** Four big buttons: Mandi, Tidur, Salat, Air. One tap asks for the phone's location, filters to spots that match, sorts them nearest first and opens the nearest one.
2. **GPX route overlay (X3).** The rider picks a `.gpx` file. The browser reads it locally (no upload). The route is drawn on the map. Spots within 3 km of the line stay normal, the rest are dimmed.
3. **"50 km berikutnya" (X4).** With a route loaded, the list shows spots on the corridor, ahead of the rider, in route order, up to 50 km along the route.

## Decisions for the owner

1. **X3 is marked ⚠ in the plan.** Approve it? (No server, no schema change, no dependency.)
2. **Start screen placement.** Proposal: a panel at the top of the list (sheet on mobile, sidebar on desktop), shown when no search or chip is active. Not a separate page, so the map stays visible.
3. **What each button matches** (only known data counts; `null` never matches):
   - Mandi: `free_shower = true` OR `water = kran_mandi`
   - Tidur: `can_sleep = true`
   - Salat: `type` is `masjid_besar` or `musala`
   - Air: `water` is `kran_mandi`, `wudhu_only` or `air_isi` (not `tidak_ada`, not `null`)
4. **Route is kept in memory only.** Reloading the page clears it (saving it would be offline-style storage, which is parked).
5. **Without a location**, "50 km berikutnya" counts from the start of the route, and says so.
6. **Commit v0.3.0 first?** v0.3.0 is still uncommitted. Proposal: commit and merge it, then branch `build/v0.4.0` from `main`.

## Design

New pure helpers in `src/lib/geo.js` (no Vue, no Supabase, with Vitest tests):
- `distanceKm(a, b)` haversine (the same maths as `SpotList.distanceText`, moved here so there is one copy).
- `parseGpx(text)` → array of `{lat, lng}` from `<trkpt>` or `<rtept>` via the browser `DOMParser`. Throws a clear error for invalid XML, no points, or non-finite numbers. Limits: file ≤ 5 MB, then thin to at most about 5000 points.
- `distanceToRouteKm(point, route)` shortest distance from a point to the line segments.
- `alongRouteKm(point, route)` distance from the route start to the nearest point on the line.
- `spotsAlongRoute(spots, route, { fromKm, maxKm: 50, corridorKm: 3 })` → spots in route order, each with its `alongKm`.

New composable `src/composables/useRoute.js` (shared state like `useSpots`): `route`, `loadFile(file)`, `clear()`.

Changes to existing files:
- `useSpots.js`: add `need` state and a distance-sorted list when a location exists. Existing filters keep working.
- `SpotList.vue`: start panel (4 buttons), "50 km berikutnya" mode, route-file button, clear-route button, distance from route.
- `MapPane.vue`: draw the polyline; dim spots outside the corridor with marker opacity (not hidden, so nothing silently disappears).
- `App.vue`: wire `need`, route and selection of the nearest spot.
- `vercel.json`: no change. GPX is read with `File.text()`, no network. The polyline is drawn by Leaflet as SVG.

## Proposed Indonesian copy (to add to `docs/ui-copy.md` first)

| Element | Text |
|---|---|
| Start panel title | `Butuh apa sekarang?` |
| Buttons | `Mandi` · `Tidur` · `Salat` · `Air` |
| Locating | `Mencari lokasi…` |
| No match | `Belum ada spot yang cocok di sekitar sini.` |
| Add route button | `Muat rute GPX` |
| Clear route | `Hapus rute` |
| Bad file | `Berkas GPX tidak bisa dibaca.` |
| File too big | `Berkas terlalu besar (maksimal 5 MB).` |
| Route list title | `50 km berikutnya` |
| Route list row | `12 km di depan` |
| No location note | `Dihitung dari awal rute karena lokasi belum tersedia.` |
| Nothing ahead | `Tidak ada spot di jalur 50 km ke depan.` |
| Dimmed pin hint (legend) | `Pin pudar = lebih dari 3 km dari rute` |

## Order of work

1. Owner approves this plan (gate) and answers the six decisions.
2. Spec first: `SPEC-singgah.md` v0.4.0 section, `ui-copy.md`, `api-contract.md`, decision log (new OQ). Owner approves (gate).
3. X1: need filters + tests.
4. X2: start panel, location, nearest-first sort, auto-select the nearest.
5. X3: `geo.js` + tests, `useRoute.js`, file picker, map polyline and dimming.
6. X4: route list mode.
7. `npm test`, `npm run build`, manual checklist on a phone with a real GPX file (Yogya–Kebumen), PR, tag `v0.4.0` after deploy.

## Risks

- Large GPX files can slow the phone. Mitigated by the 5 MB limit and thinning to about 5000 points.
- Straight-line distance to the route is an approximation. Fine for a 3 km corridor, wrong around sharp loops.
- The "nearest" spot is nearest by straight line, not by road.
- Phone location can be refused. Every need button must still work without it (list unsorted, with a message).
- A GPX file is untrusted input. Parse with `DOMParser`, read only numbers from `lat` and `lon` attributes, never render file text as HTML.
