# Manual test checklist — Singgah

*What this doc does: the only test runner in the MVP. Run it before **every** deploy, and finally
on a real phone over mobile data. No automated test framework exists — adding one before there is
anything to test is process theater (`SPEC-singgah.md` → Testing Strategy).*

Write the date and device at the top of each run. Tick a box only after you actually did it.

```
Run date: ____________   Device / browser: ______________________   Network: ____________
Build / commit: ____________________________   Tester: ______________________
```

> **v0.2 note.** Section E (checks 27–43) is **v0.2, not in the v0.1 MVP**. Run it only after
> the three SQL files are in Supabase and `/tinjau.html` exists. Sections A–D stay the v0.1 gate.

**Before you start:** run `npm run dev` from the project root and open the URL it prints
(default `http://localhost:5173`). When you finish, stop the server: **Ctrl+C in the same
terminal** (nothing is lost — files and database are untouched). Full walkthrough:
`docs/setup.md` §4.

---

## A. The 7 checks from the SPEC

- [ ] **1. Map loads on a mobile viewport; geolocate button works.**
      Open at 390×844. Tiles render. Tap the crosshair: map pans to your location. Deny
      permission: toast `Lokasi tidak tersedia.` appears and the app stays usable.

- [ ] **2. Markers appear for approved spots; pending spots are NOT visible anywhere.**
      Count markers vs approved rows. Add a test spot, then confirm it is absent from the map,
      the public list, and search results. It may appear only under `Tinjauan saya`.

- [ ] **3. Detail card shows type, water, hours, bike parking, women-friendly, last-verified.**
      Open a marker. Every row has a value or the exact string `Belum ada info`. Check the
      verification line reads `Diverifikasi …` or `Belum diverifikasi`. No invented defaults.

- [ ] **4. Add-spot flow: tap map → form → submit → row appears in Supabase as `pending`.**
      Pin drop works, `Lanjut` stays disabled until a pin exists, `Nama spot` is required,
      `Ramah perempuan` defaults to `Belum ada info`. Check the row in the Supabase Table Editor:
      `status = pending`, `source = user`, `last_verified_at = null`.

- [ ] **5. Approve one spot in the Supabase dashboard → it appears on the map.**
      Change `status` to `approved`, reload the app, find the new marker and card.

- [ ] **6. Verify button updates `last_verified_at`.**
      Tap `Masih ada ✓`. Toast `Terima kasih! Verifikasi tercatat.` appears, the line re-renders,
      and the timestamp in Supabase changes. Tap again within the hour: the rate limit holds
      (1 bump per spot per hour).

- [ ] **7. Whole page works on a real phone, real mobile data, before calling anything done.**
      Turn off Wi-Fi. Load the public URL. Walk the whole flow with one thumb.

## B. Extra checks (hard rules from `AGENTS.md` + the UI/UX audit)

- [ ] **8. Zero English UI strings.** Read every visible word on all 6 screens. Only allowed
      English is `© OpenStreetMap contributors`. Use `docs/ui-copy.md` §5 as the forbidden list.

- [ ] **9. `Belum ada info` is visible somewhere.** At least one field on a detail card shows the
      unknown state. Never a dash, `N/A`, or a guessed value.

- [ ] **10. `© OpenStreetMap contributors` attribution is on the map** (ODbL, mandatory).

- [ ] **11. No `service_role` key anywhere in the frontend.**
      `grep -r service_role index.html css js data` returns nothing. Only the anon key is present.

- [ ] **12. RLS is on and correct.** With the anon key: `SELECT` returns approved rows only;
      `INSERT` is forced to pending/user; `UPDATE` and `DELETE` are refused. No anon policy for
      update/delete exists (`grep` the policies).

- [ ] **13. No personal data collected.** No email, phone, name-of-person, or account fields.
      No login/signup screen, no photos, no reviews/ratings/comments, no ads.

- [ ] **14. Desktop ≥992px.** The bottom sheet becomes a static left sidebar, map fills the rest.
      Same DOM, no separate desktop code path (G4 confirmed 2026-11-09: always-on two-pane).

- [ ] **15. Dark mode (OQ-5 = yes, decided 2026-11-09).** Toggle survives reload; text contrast ≥4.5:1 in
      both themes; focus outline visible.

- [ ] **16. Contrast ≥4.5:1 for all text** in light mode. Check the semantic `--*-ink` tokens on
      soft tints; worst known pair is 4.55:1. Placeholders and map labels were the earlier failures.

- [ ] **17. Touch targets ≥44px.** Chips, buttons, sheet handle, toggle switch, segmented and
      tri-state controls. Include the tap-to-expand alternative to dragging the sheet.

- [ ] **18. Color is not the only signal.** Each pin has a white glyph; badges have text. Legend
      visible once on desktop. Legible at a glance without distinguishing hues.

- [ ] **19. No horizontal page scroll** at 390px; desktop frames scroll inside their own container.
      No clipped cards, no double `+` on the FAB, no pin hidden behind a button.

- [ ] **20. Zero console errors.** Open DevTools, reload, walk the whole flow.

- [ ] **21. ≥100 approved spots** across Yogya + the Jakarta→Yogya corridor, including the
      playbook spots (Giwangan musala, Masjid Jami Ni'matul Ittihad). Check the dry-run count.

- [ ] **22. Search and chips filter cards AND markers together.** Both change at the same time.

- [ ] **23. `Rute` opens the right place.**
      `https://www.google.com/maps/dir/?api=1&destination=<lat>,<lng>` uses the row's coordinates.

- [ ] **24. Back works everywhere.** map → list → detail → add pin → form → success → list, and
      `Batal` / `Kembali ke peta` all return sensibly.

- [ ] **25. Submit CTA is compact.** `Kirim untuk ditinjau` is ~200×44 on phone with side margins,
      right-aligned ~189×44 on desktop. No button taller than 60px (see `docs/design-system.md` §7).

- [ ] **26. Pending review is gentle.** `Spot baru diperiksa dulu sebelum tampil di peta.` and
      `Spot kamu menunggu persetujuan.` — no scolding, no login prompt, no email field.

## C. Deploy gate (all of these before `npx vercel --prod`)

- [ ] All of section A and B pass
- [ ] `docs/decision-log.md` open questions that block launch are answered
- [ ] `SPEC-singgah.md` is up to date with any changed decision
- [ ] No pending spot is publicly visible
- [ ] Working files (`scripts/`, `supabase/`, `tasks/`, `docs/`) are not served publicly with a
      privileged key

## D. Final acceptance

- [ ] **Owner uses the app on one real trip.** This is success criterion 8 and the real test.
      Note confusing moments and bring them back as a spec change (spec first, then code).

```
Sign-off: ______________________   Date: ____________
```

## E. v0.2 checks — suggestions and the review page (not in the v0.1 MVP)

Setup: run `supabase/status-hidden.sql`, `suggestions.sql`, `admin.sql` in that order, and make
yourself an owner (`docs/owner-guide.md` §8). Use one approved test spot.

- [ ] **27. Submit a suggestion.** Open a spot → `Sarankan perubahan`. The form is pre-filled
      with the spot's values. Change `Jam buka`, add a `Keterangan`, press `Kirim saran`.
      *Expected:* `Terima kasih! Saranmu akan ditinjau dulu.` The public spot is unchanged. In
      `spot_suggestions` there is one row with `status = pending`, only `hours` filled, other
      suggestion columns `null`.

- [ ] **28. Button disabled when nothing changed.** Open the sheet, change nothing.
      *Expected:* `Kirim saran` is disabled. Change a field: it turns on. Change it back: it is
      disabled again. Setting `Parkir sepeda` from on to off counts as a change.

- [ ] **29. Closed-spot suggestion.** Tick `Spot ini sudah tidak ada` only, send.
      *Expected:* the button is enabled with just that box ticked. The row has `gone = true`.
      The spot is still visible on the public map.

- [ ] **30. The 6th pending suggestion for one spot is refused.** Send 5 suggestions for one
      spot (change a field each time). Send a 6th.
      *Expected:* the first 5 succeed. The 6th shows an error and creates no row. Count in the
      table is exactly 5 pending for that spot. Other spots still accept suggestions.

- [ ] **31. A suggestion is never visible publicly.** After check 27, reload the public app and
      open the spot.
      *Expected:* the suggested value appears nowhere (map, list, detail). The page has no list
      of suggestions.

- [ ] **32. Hidden spot is not on the map or in the list.** On `/tinjau.html` hide a test spot
      (`Sembunyikan spot`). Reload the public app.
      *Expected:* no marker, not in the list, not in search. In Supabase the row has
      `status = hidden`, not deleted.

- [ ] **33. Anon cannot read `spot_suggestions`.** Signed out, run a `SELECT` on
      `/rest/v1/spot_suggestions` with the anon key (curl or the browser).
      *Expected:* an empty list `[]` or a permission error. Never any rows.

- [ ] **34. Anon cannot update spots.** Signed out, send a `PATCH` to
      `/rest/v1/spots?id=eq.<id>` with the anon key.
      *Expected:* no row changes (empty result or permission error). Check the row in Supabase:
      unchanged.

- [ ] **35. Review page login, wrong password.** Open `/tinjau.html`, enter your email and a
      wrong password.
      *Expected:* `Email atau kata sandi salah.` and no data is shown.

- [ ] **36. Review page login, right password.** Enter the correct password.
      *Expected:* the three tabs `Spot baru`, `Saran perubahan`, `Semua spot` and the button
      `Keluar` appear. `Keluar` returns to the login form.

- [ ] **37. A signed-in non-admin sees nothing.** Create a second test user in Supabase
      (Authentication → Users) but do **not** add it to `admins`. Sign in with it.
      *Expected:* no pending spots, no suggestions, no hidden spots are shown. Delete the test
      user afterwards.

- [ ] **38. Approve a new spot on the review page.** Add a spot in the public app, then in
      `Spot baru` press `Setujui`.
      *Expected:* the spot leaves the `Spot baru` list and appears on the public map after
      reload.

- [ ] **39. `Terapkan` updates only the ticked fields.** Make one suggestion that changes both
      `Jam buka` and `Catatan`. In `Saran perubahan` tick only `Jam buka`, press `Terapkan`.
      *Expected:* in Supabase the spot has the new `hours`, the old `notes`. The suggestion has
      `status = done` and `reviewed_at` is set. Name, type and location are unchanged.

- [ ] **40. `Abaikan` changes nothing.** Dismiss another suggestion.
      *Expected:* the spot is unchanged, the suggestion is `done` with `reviewed_at` set.

- [ ] **41. Restore a hidden spot.** In `Semua spot` search the spot from check 32, press
      `Pulihkan`.
      *Expected:* `status = approved` and the spot is on the public map again after reload.

- [ ] **42. The public bundle has no admin code.** Run `npm run build`, then
      `grep -rl "apply_suggestion\|Sembunyikan spot\|Masuk pemilik" dist/assets`.
      *Expected:* any match is only in the admin bundle (the file loaded by `tinjau.html`). The
      public entry file `dist/index.html` loads no admin file.

- [ ] **43. Search for `service_role`.** Run `grep -rn service_role src index.html tinjau.html dist`.
      *Expected:* no output. (Also run it over `docs/` and `supabase/` if you want, but mentions
      there are only warnings in comments and text.)

---

## F. Security hardening checks (after `hardening.sql`, `spam-limits.sql` and the first deploy)

- [ ] Add a spot on the public site: it saves and lands `pending` (the column grant still allows it)
- [ ] Sign in at `/tinjau.html`, then in the same browser add a spot, send a suggestion and press
      "Masih ada ✓" on the public site: all three still work (session isolation)
- [ ] SQL editor: `select * from information_schema.role_table_grants where table_name='admins' and grantee in ('anon','authenticated');` returns no rows
- [ ] Browser console on the map, on `/tinjau.html` and during sign-in: no Content-Security-Policy errors
- [ ] Map tiles and the Plus Jakarta Sans font load (network tab shows no request to `fonts.googleapis.com`)
- [ ] `/tinjau.html` cannot be put in an iframe on another site (`frame-ancestors 'none'`)
- [ ] Supabase: public sign-ups are off and MFA is on for the owner account

## G. v0.3.0 new fields (after `trust-fields.sql`)

- [ ] SQL editor: `select free_shower, can_sleep, safe_at_night from spots limit 3;` runs; old spots show `null`
- [ ] Detail view of an old spot: `Mandi gratis`, `Boleh tidur`, `Aman malam` all say `Belum ada info`
- [ ] Add a spot with `Boleh tidur = Ya`: it lands `pending` and the review page shows `Ya`
- [ ] Approve it. Chip `Boleh tidur` shows it; the same chip hides spots that are `Tidak` or `Belum ada info`
- [ ] Send a suggestion that changes only `Mandi gratis`: the review page shows old → new; `Terapkan` updates the spot
- [ ] Send a suggestion with only `Peringatan = Tidak aman`: the review page shows the warning; the spot itself is unchanged and no warning is public
- [ ] A spot confirmed with `Masih ada ✓` shows `Dikonfirmasi hari ini`; one never confirmed shows `Belum diverifikasi`

## H. Owner workspace visual checks (`/tinjau.html`)

Run these at 320px, 390px, 768px, 1024px, and 1440px. Check both light and dark themes.
Authenticated checks require the owner account; never put its credentials in this document.

- [ ] Loading, login, access-denied, and connection-error states each show one `h1` (`Panel pemilik`),
      stay inside the focused surface, and have no horizontal page scroll.
- [ ] The login form has visible labels, a compact 44px submit button, readable error text, and a
      logical keyboard focus order.
- [ ] Signed in: the sticky header, `Keluar`, and all three tabs remain visible and usable. The active
      tab has icon/text plus border/background treatment, not color alone; arrow-key support is not
      required, but every tab is reachable by Tab and has visible focus.
- [ ] `Spot baru`: cards are one column on small screens and two columns at `>= 992px`; each map stays
      inside its rounded card; all v0.3.0 trust fields remain present; primary, save, and destructive
      actions are distinct and at least 44px tall.
- [ ] `Saran perubahan`: warnings appear before comparisons; long spot names and comments wrap;
      `Saat ini` and `Saran` remain distinguishable without color; warning-only cards still allow
      `Abaikan`.
- [ ] `Semua spot`: search/results stack above the editor on small screens and form a 320px results
      rail beside the editor at `>= 992px`; long names wrap; `Dipilih` is shown with an icon, border,
      and background; hide/restore confirmations remain readable.
- [ ] Tab through header, tabs, forms, confirmations, result buttons, and card actions. Every control
      has visible focus and a 44px target. Browser console has no errors or warnings.

## I. v0.4.0 start panel and GPX route (use a real GPX, for example Yogya to Kebumen)

- [ ] `Butuh apa sekarang?` shows 4 buttons. Tap `Salat`: location prompt, then the list is nearest first and the nearest spot opens
- [ ] Tap the same button again: the filter clears. Refuse the location prompt: the list still filters and says `Lokasi belum tersedia, daftar tidak diurutkan dari jarak.`
- [ ] A need with no match shows `Belum ada spot yang cocok di sekitar sini.`
- [ ] `Muat rute GPX` with a valid file: the route is drawn and the map fits it; pins more than 3 km away are faded
- [ ] The list title is `50 km berikutnya`, rows say `N km di depan`, order follows the route
- [ ] Without location it says `Dihitung dari awal rute karena lokasi belum tersedia.`; after `Lokasi saya` the list moves to your position
- [ ] A text file renamed to `.gpx` shows `Berkas GPX tidak bisa dibaca.`; a file over 5 MB shows `Berkas terlalu besar (maksimal 5 MB).`
- [ ] `Hapus rute` restores the normal list and un-fades all pins; reload also clears the route
- [ ] Network tab: loading a GPX makes no request (nothing is uploaded)

## J. v0.5.0 per-device confirmations (after `confirmations.sql`)

- [ ] SQL editor: `select count(*) from spot_confirmations;` runs. As anon it is not readable: `select * from spot_confirmations` through the API returns an error or no rows
- [ ] Press `Masih ada ✓` on a spot: toast `Terima kasih! Verifikasi tercatat.` and the detail shows `Dikonfirmasi 1 pengendara`
- [ ] Press it again within an hour on the same device: toast about the 1-hour limit, count stays 1
- [ ] A second browser or a private window can confirm the same spot, and the count becomes 2
- [ ] A spot nobody confirmed shows no `pengendara` line
- [ ] Before running the SQL the app still loads and shows no count (the count request fails quietly)
- [ ] Reviewer account (if added): can sign in at `/tinjau.html` and see the tabs; an account not in `admins` sees `Akun ini tidak punya akses peninjau.`

## Related docs

- `docs/deployment.md` — deploy steps and free-tier notes
- `docs/ui-copy.md` — the exact strings to look for
- `docs/design-system.md` — contrast, touch targets, layout rules
- `docs/owner-guide.md` — approving spots in the dashboard
