-- supabase/hardening.sql — tightens database permissions (security review 2026-12-02, findings #4 and #5).
-- Run AFTER admin.sql and spam-limits.sql. Safe to re-run.

-- #4: nobody except the service role and SECURITY DEFINER functions (is_admin) may touch `admins`.
revoke all on public.admins from anon, authenticated;

-- #5: anon may only fill the columns a visitor should choose. `id` and `created_at` always
-- come from their defaults, so a spam row cannot forge a date to sit at the top of the review list.
revoke insert on public.spots from anon;
grant insert (name, type, lat, lng, water, hours, bike_parking, women_friendly, notes, status, source, last_verified_at)
  on public.spots to anon;
