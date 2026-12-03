# Code and security review — 2026-12-02

Scope: the whole app (Vue client, admin page, `supabase/*.sql`, build config, CI).
Method: read the code and SQL, ran `npm test` (19 pass) and `npm audit` (0 vulnerabilities).
Not done: no test against the live Supabase project, so database findings come from reading the SQL.
Status: review. Fixes landed 2026-12-02 and 2026-12-03 (see "Resolution status" at the end).

## Verdict

The security basics are solid. There are no blocking issues for a small launch. There is one real bug (finding 1) and a few hardening gaps worth fixing before public traffic.

## What is done well

- No secrets in the frontend. Only the publishable key is in `src/lib/config.js`. The seed script reads `SUPABASE_SERVICE_KEY` from the environment.
- RLS is on. Anon can only read approved spots. Anon inserts are forced to `pending` and `source='user'`. There are no anon update or delete policies.
- Length and range limits are enforced by the database (`constraints.sql`, the `spot_suggestions` table), not only by the form.
- `SECURITY DEFINER` functions use a fixed `search_path`, have `PUBLIC` execute revoked, and `apply_suggestion` re-checks `is_admin()` itself.
- User text is shown with `{{ }}` or `textContent`. The only `v-html` uses a static icon dictionary (`TYPE_GLYPHS`).
- Admin writes check that a row actually changed (`assertChanged`). `rejectSpot` only deletes pending rows. `searchSpots` escapes `%` and `_`.

## Findings

| # | Severity | Finding |
|---|---|---|
| 1 | Medium (bug) | The owner's login breaks the public app in the same browser |
| 2 | Medium | No spam limit on new spots; the suggestion cap can be used to block suggestions |
| 3 | Medium | No security headers; the admin page can be framed (clickjacking) |
| 4 | Medium | Admin sign-in depends on dashboard settings that the code cannot check |
| 5 | Low | Anon can set `id` and `created_at` on inserted spots |
| 6 | Low | Smaller items (below) |

### 1. Owner login breaks the public app (Medium, bug)

- `src/admin/api.js` and the public site share one Supabase client and one `localStorage` session on the same origin.
- After the owner signs in at `/tinjau.html`, public pages send requests as the `authenticated` role.
- Every public write rule is `to anon`, and `bump_verified` is revoked from `authenticated`. Add-spot, "Sarankan perubahan" and "Masih ada ✓" then fail (42501 / permission denied) until the owner signs out.
- Fix: make the public client stateless:
  `createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } })`.
  Give the admin page its own client with a separate `auth.storageKey`. This also stops a public page from ever acting with owner rights.
- Files: `src/lib/supabase.js`, `src/admin/api.js`.

### 2. Spam and denial of service (Medium)

- Anyone with the public key can insert unlimited pending spots. Length limits exist, but there is no volume limit.
- The cap of 5 pending suggestions per spot can be abused: five requests per spot lock out real suggestions for it.
- Concurrent inserts can slip past the cap of 5, because the count check is not atomic (low impact).
- Approval is the real protection, so there is no data risk. The cost is storage and review time.
- Options (need owner approval, they change the schema): a global cap on pending spots, or rate limiting (Cloudflare / Vercel) in front of the API.

### 3. Security headers (Medium)

- There is no `vercel.json`, so no CSP, `frame-ancestors`, `X-Content-Type-Options` or `Referrer-Policy`.
- `/tinjau.html` can be framed by another site, which could trick the owner into clicking Approve or Reject.
- Fix: add `vercel.json` headers. Use `frame-ancestors 'none'` everywhere. Use a CSP that allows only own scripts plus `*.supabase.co`, the tile host, `fonts.googleapis.com` and `fonts.gstatic.com`. This is config, not a new dependency.

### 4. Admin sign-in (Medium)

- Nothing in the code confirms that public sign-ups are switched off. The step is only a comment in `supabase/admin.sql`. A stranger who signs up is not an admin, but the door should stay closed.
- Use a long unique password and enable MFA on the owner account.
- Defense in depth: `revoke all on public.admins from anon, authenticated;`.

### 5. Anon can set columns it should not (Low)

- The insert policy does not restrict `id` or `created_at`. A forged `created_at` could push a spam row to the top of the review list.
- Fix: replace the table-wide insert grant with a column grant:
  `grant insert (name,type,lat,lng,water,hours,bike_parking,women_friendly,notes,status,source,last_verified_at) on public.spots to anon;`

### 6. Smaller items (Low)

- Google Fonts: visitors' IPs go to Google. This conflicts mildly with "never collect personal data". Self-hosting the font fixes it.
- OSM tiles: `tile.openstreetmap.org` has a usage policy. Fine for a small launch. Plan a provider before real traffic. Attribution was not checked.
- `supabase/status-hidden.sql` drops any CHECK on `spots` whose definition mentions "status". Safe today, but a future constraint mentioning status would be dropped silently.
- `pendingMine` in `localStorage` is not validated after `JSON.parse`. A tampered value could crash the page for that user only.
- `.github/workflows/ci.yml` has no `permissions: contents: read` block.
- `bump_verified` is per spot, not per person (already documented). "Gone" reports can be spammed. Both are acceptable while the owner reviews everything.

## Suggested order

1. Fix #1 (split the public and admin clients). Small change, real bug.
2. Add `vercel.json` headers (#3).
3. In the Supabase dashboard: switch off sign-ups, enable MFA, revoke privileges on `admins` (#4).
4. Add the column grant (#5). Decide on #2.

Before changing function signatures or component props, check `docs/api-contract.md`.

## Resolution status (2026-12-03)

| # | Status | Where |
|---|---|---|
| 1 | Fixed | `src/lib/supabase.js` (stateless), `src/admin/api.js` (`storageKey`) |
| 2 | Partly fixed | `supabase/spam-limits.sql` caps the queues. The per-spot cap can still be abused. Rate limiting in front of the API is not done. |
| 3 | Fixed in code | `vercel.json`. Check the console for CSP errors after the first deploy. |
| 4 | Partly fixed | `supabase/hardening.sql` revokes `admins`. Sign-ups off and MFA are dashboard steps for the owner. |
| 5 | Fixed in code | `supabase/hardening.sql` column grant |
| 6 | Mostly fixed | Font self-hosted, `pendingMine` validated, CI permissions set, `status-hidden.sql` drops by name. Open: tile provider, per-person verify. |

The SQL files take effect only after they are run in Supabase (`supabase/README.md`).
