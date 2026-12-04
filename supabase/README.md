# supabase/ — database setup for Singgah

The three `.sql` files in this folder are run **once each, in order**, in the Supabase dashboard
SQL editor. After that the database is ready for the app and for `scripts/seed-spots.mjs`.
No keys, URLs or secrets live in these files — that is on purpose.

## 1. Run order (one file per query)

1. Open https://supabase.com/dashboard → your Singgah project → **SQL Editor** → **New query**.
2. Paste the whole of `schema.sql` → **Run**. This creates the `spots` table.
3. **New query** again: paste the whole of `policies.sql` → **Run**. This enables Row Level
   Security and adds the two anon policies (read approved rows only; insert pending rows only).
4. **New query** again: paste the whole of `functions/bump_verified.sql` → **Run**. This creates
   the rate-limited `bump_verified(spot_id)` function and lets only anon call it.
5. **New query** again: paste the whole of `constraints.sql` → **Run**. This adds the length and
   coordinate limits (name ≤120, notes ≤300, hours ≤60, lat/lng ranges) that the database
   enforces even when someone skips the form.

All four files are safe to re-run (they use `if not exists` / `drop policy if exists` /
`create or replace`). Run them in this order — each step depends on the one before it.

After step 2 you can check it worked: **Table Editor** → `spots` shows the table with its
14 columns (id, name, type, lat, lng, water, hours, bike_parking, women_friendly, notes,
status, source, last_verified_at, created_at).

### v0.2 files (suggestions, owner review page, spam limits)

Run these after the five files above, in this order, one query each:
`status-hidden.sql` → `suggestions.sql` → `admin.sql` → `spam-limits.sql` → `hardening.sql`.
`hardening.sql` revokes all access to `admins` and limits which columns anon can set on insert.
`spam-limits.sql` caps how many pending spots (200) and suggestions (300, max 5 per spot) can wait
at once. It cannot stop a determined attacker, only keep the queue from growing without bound;
see the comment at the top of the file. Clear the queue on `/tinjau.html` to free slots.

### v0.3.0 file (new fields: free shower, can sleep, safe at night, warning)

Run `trust-fields.sql` **last**, after `hardening.sql`. It adds the new columns, widens the anon
insert grant and replaces `apply_suggestion()`. Safe to re-run. If you ever re-run `admin.sql` or
`hardening.sql`, run `trust-fields.sql` again afterwards.

### v0.5.0 file (per-device confirmations)

Run `confirmations.sql` after `trust-fields.sql`. It adds the `spot_confirmations` table, replaces
`bump_verified` with a version that takes a device token, and adds `confirmation_counts()`. Safe to
re-run. If you ever re-run `functions/bump_verified.sql`, run `confirmations.sql` again afterwards,
because the old one-argument function would come back.

## 2. How to approve a pending spot

**Normal way (v0.2):** sign in at `/tinjau.html` → tab `Spot baru` → `Setujui` or `Tolak`.
Suggestions and hiding/restoring spots are on the same page (`docs/owner-guide.md`).

**Fallback (dashboard), if the review page is down:**

1. Dashboard → **Table Editor** → `spots`.
2. Find the new row with `status = pending` — every user submission lands there.
3. Click the row's `status` cell → change it to `approved` → save (Enter).
4. Done. The row now passes the anon SELECT policy, so it appears on the public map and list
   the next time the app loads spots.

Check a submission before approving it, and never approve rows in bulk.

## 3. Weekly heartbeat (free tier)

**Supabase free projects auto-pause after ~7 days of inactivity.** A paused project makes the
app look dead to early users. Set up a weekly heartbeat: a scheduled job (e.g. a GitHub Actions
cron) that runs one **real query** against the database once a week — a plain REST ping is not
enough. Full details and the other free-tier limits: `docs/deployment.md` §5.

## 4. Safety rules already baked into these files

- RLS is enabled and must stay enabled.
- Anon can only: SELECT rows where `status = 'approved'`, INSERT rows that are
  `status = 'pending'` and `source = 'user'`, and EXECUTE `bump_verified`.
- There is deliberately **no anon UPDATE or DELETE policy** anywhere — anonymous visitors can
  never edit or delete data. The only change they can trigger is the 1-per-spot-per-hour
  `last_verified_at` bump through the function.
- Never put any Supabase key in this folder or any frontend file. The anon key belongs only in
  `src/lib/config.js`; the service key lives only in an environment variable for the seed script.
