# Owner guide — daily operations

*What this doc does: the small set of things only you (the owner) do after the app is live. Since
v0.2 you review on `/tinjau.html` (section 8); the Supabase dashboard is the fallback.*

> **v0.2 note.** Section 8 (the review page `/tinjau.html`) is **v0.2, not in the v0.1 MVP**.
> Until you finish section 8, keep using the Supabase dashboard as sections 1–7 describe.

---

## 1. Approve a new spot (the main recurring job)

Anyone can add a spot. It lands with `status = 'pending'` and is invisible to the public until you
approve it.

1. Open the Supabase dashboard → **Table Editor** → `spots`.
2. Filter where `status = 'pending'`.
3. Read the row: `name`, `type`, `lat`, `lng`, `water`, `hours`, `bike_parking`,
   `women_friendly`, `notes`, `source`.
4. Sanity-check the coordinates on a map and the values for obvious mistakes. If a value is
   unknown, **leave it `null`** — do not guess.
5. Set `status` to `approved` and save.
6. Reload the public app. The spot now appears on the map and in the list.

There is no bulk-approve in v0.1 and no reject flow. If a row is bad, set it aside and decide with
the developer; do not expose pending rows publicly to work around it.

## 2. Keep the free project awake

Supabase pauses free projects after **7 days of inactivity**. Set a weekly reminder or a scheduled
job (GitHub Actions cron, ~15 lines) that runs a real query against `spots` once a week. A plain
REST ping does not count as activity. This is gate/open question 4 in `tasks/todo.md`.

## 3. Check the health of the data

Roughly once a week:

- Compare the count of `approved` rows with the target (≥ 100).
- Look at `last_verified_at` — old spots are candidates for a on-site check.
- Remember the honesty limit: OSM facility tags are nearly empty (toilets 0.4%, drinking water
  0%, opening hours 3%). `Belum ada info` is correct, not a bug to fill in by guessing.

## 4. The real acceptance test

Use the app on **one real trip**, on a phone, on mobile data. That is success criterion 8 and it
matters more than any checklist. Note what was confusing and bring it back as a spec change —
update `SPEC-singgah.md` first, then the code.

## 5. Never do these

- Never put the `service_role` key in `index.html`, `css/`, `js/`, `data/`, or in git.
- Never disable RLS to "make something work".
- Never approve a spot by making it publicly visible while still `pending`.
- Never add login, photos, reviews, or personal-data fields without asking first.
- Never delete or rewrite `data/playbook-spots.json` without asking — it is research data.
- Never pre-cache OSM tiles for offline use (tile usage policy).

## 6. When something looks broken

| Symptom | First check |
|---|---|
| No spots at all | is the Supabase project paused? (7-day auto-pause) |
| A new spot never appears | is its `status` still `pending`? |
| Map is blank | tile URL / network; tiles are network-only |
| Verification does nothing | the `bump_verified` Postgres function (G3); the rate limit is 1 bump/spot/hour — a second tap inside the hour is rejected on purpose |
| App suddenly shows English | a UI string regressed — run the checklist |

## 7. Related docs

- `docs/setup.md` — first-time setup
- `docs/deployment.md` — deploy and free-tier notes
- `docs/manual-test-checklist.md` — run before every deploy
- `docs/data-model.md` — what each column means

---

## 8. v0.2: the review page (`/tinjau.html`) — not in the v0.1 MVP

After this setup you no longer need the Supabase table editor for reviewing. The dashboard still
works as a fallback. Do these steps **once**, in order. Take your time; each step is small.

### 8.1 Switch off public sign-up (do this first)

1. Open the Supabase dashboard → your project.
2. Go to **Authentication** → **Sign In / Providers** (on older dashboards: **Settings**).
3. Turn **off** "Allow new users to sign up". Save.

Why first: with sign-up on, a stranger could make an account. They still would not be an owner,
but we keep the door closed anyway.

### 8.2 Run the SQL files, in this order

1. Dashboard → **SQL Editor** → **New query**.
2. Open `supabase/status-hidden.sql` in your editor, copy everything, paste, press **Run**.
3. Repeat with `supabase/suggestions.sql`.
4. Repeat with `supabase/admin.sql`.
5. Repeat with `supabase/spam-limits.sql` (limits on pending spots and suggestions).
6. Repeat with `supabase/hardening.sql` (closes the `admins` table, limits what anon can insert).

The order matters: `admin.sql` needs the table that `suggestions.sql` makes. Running a file twice
is safe. If a file shows a red error, stop and tell the developer; do not run the next one.

### 8.3 Create your user and make yourself an owner

1. **Authentication** → **Users** → **Add user** → **Create new user**.
2. Type your email and a strong password. Tick **Auto Confirm User**. Create.
3. Back in the **SQL Editor**, run this one line, with your own email inside the quotes:

```sql
insert into public.admins (user_id)
  select id from auth.users where email = 'your-email@example.com';
```

4. Check it worked: run `select * from public.admins;`. You should see exactly 1 row.

### 8.4 Open the page and sign in

1. Go to your site address followed by `/tinjau.html` (locally: `http://localhost:5173/tinjau.html`).
   The page is not linked from the public app. Bookmark it.
2. Type your email and `Kata sandi`, press `Masuk`.
3. If you see `Email atau kata sandi salah.`, retype. If sign-in works but you see no data, your
   email in step 8.3 did not match; check `select * from public.admins;`.
4. When you are done, press `Keluar`.

### 8.5 Approve a new spot

1. Open the tab `Spot baru`. Each pending spot shows a small map and its fields.
2. Check the pin and the values. If a value is unknown, leave it empty. Do not guess.
3. Fix anything wrong and press `Simpan` (optional).
4. Press `Setujui`. The spot now appears on the public map.
5. To refuse a spot, press `Tolak` and confirm. This deletes the row for good.

### 8.6 Apply or dismiss a suggestion

1. Open the tab `Saran perubahan`. Each card shows the current value next to the suggested value.
2. Tick the box next to every field you want to accept. Leave the others unticked.
3. Press `Terapkan`. Only the ticked fields are copied into the spot, and the suggestion is
   marked done. Tick at least one field before you press `Terapkan`.
4. Press `Abaikan` instead if the suggestion is wrong. The spot is not changed and the suggestion
   is marked done.
5. A card with `Ada yang melaporkan spot ini sudah tidak ada` is a closed-spot report. It is
   **never** applied by itself. Check the place (a map or a phone call) and, if it is really
   gone, press `Sembunyikan spot` and confirm.

### 8.7 Hide and restore a spot

- **Hide:** `Sembunyikan spot` (in `Saran perubahan` or `Semua spot`). The spot disappears from
  the public map and list, but nothing is deleted.
- **Restore:** open `Semua spot`, search the name, press `Pulihkan`. The spot is public again.
- In `Semua spot` you can also fix any spot directly and press `Simpan`.

### 8.8 Keep the free project awake (unchanged)

Supabase still pauses free projects after **7 days of inactivity**. Keep the weekly reminder or
scheduled query from section 2. Opening the review page counts as activity, but do not rely on it.

### 8.10 Add a trusted reviewer (optional, v0.5.0)

Reviewers do the same job as you on `/tinjau.html`: approve or reject spots, apply or dismiss
suggestions, hide or restore spots. Only add people you know and trust.
1. **Authentication** → **Users** → **Add user** → **Create new user**. Use their email, a strong
   password and tick **Auto Confirm User**. Send the password to them privately.
2. In the **SQL Editor**, run this with their email:

```sql
insert into public.admins (user_id)
  select id from auth.users where email = 'reviewer@example.com';
```

3. `select * from public.admins;` should now show one more row.
4. To remove a reviewer: `delete from public.admins where user_id = (select id from auth.users where email = 'reviewer@example.com');`

There is no automatic approval. The `Dikonfirmasi N pengendara` line is only a hint for visitors,
because one person can fake several devices.

### 8.9 Safety reminders for v0.2

- Only your own login email is stored (in Supabase Auth). Visitors still give no personal data.
- The page uses the same public (anon) key. Never paste the `service_role` key anywhere.
- Turn on MFA for your owner account (Authentication settings in the dashboard) and use a long,
  unique password.
- The review page uses its own login session. Signing in there does not change the public app.
- Being signed in is not enough. Only users listed in `admins` can see or change anything.
