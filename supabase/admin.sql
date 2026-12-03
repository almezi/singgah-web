-- supabase/admin.sql — owner-only rights for the v0.2 review page: admins table, is_admin(), owner policies, apply_suggestion().
-- Run this AFTER schema.sql, policies.sql, status-hidden.sql and suggestions.sql (it needs the spot_suggestions table).
-- Safe to re-run. It never touches or weakens the existing anon policies on spots.

-- ---------------------------------------------------------------------------
-- 1. The admins table (H1): one row per owner account.
--    RLS is ON and there are NO policies, so anon and signed-in users cannot read or
--    change it directly. The only way to learn "am I an admin?" is is_admin() below.
-- ---------------------------------------------------------------------------
create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);

alter table public.admins enable row level security;

-- ---------------------------------------------------------------------------
-- 2. is_admin() (H1): true only when the signed-in user is listed in admins.
--    security definer = it can read admins even though nobody else can.
--    For anon, auth.uid() is null, so the answer is false.
-- ---------------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admins where user_id = auth.uid()
  );
$$;

revoke execute on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. Owner-only policies on spots (H2). All are "to authenticated" and check is_admin(),
--    so being signed in is not enough. Policies are OR-ed together in Postgres, so these
--    ADD rights for the owner; the anon policies are not changed here.
-- ---------------------------------------------------------------------------
drop policy if exists "admin_select_all_spots" on public.spots;
create policy "admin_select_all_spots"
  on public.spots
  for select
  to authenticated
  using (public.is_admin());

drop policy if exists "admin_update_spots" on public.spots;
create policy "admin_update_spots"
  on public.spots
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "admin_delete_spots" on public.spots;
create policy "admin_delete_spots"
  on public.spots
  for delete
  to authenticated
  using (public.is_admin());

-- ---------------------------------------------------------------------------
-- 4. Owner-only policies on spot_suggestions (H3). Same check. There is still no insert
--    policy for authenticated here: visitors keep inserting as anon (see suggestions.sql).
-- ---------------------------------------------------------------------------
drop policy if exists "admin_select_suggestions" on public.spot_suggestions;
create policy "admin_select_suggestions"
  on public.spot_suggestions
  for select
  to authenticated
  using (public.is_admin());

drop policy if exists "admin_update_suggestions" on public.spot_suggestions;
create policy "admin_update_suggestions"
  on public.spot_suggestions
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "admin_delete_suggestions" on public.spot_suggestions;
create policy "admin_delete_suggestions"
  on public.spot_suggestions
  for delete
  to authenticated
  using (public.is_admin());

-- ---------------------------------------------------------------------------
-- 5. apply_suggestion(suggestion_id, fields) (H4).
--    Copies ONLY the ticked fields from a pending suggestion into its spot, then marks the
--    suggestion done. A function body is one transaction: if anything fails, both the spot
--    and the suggestion stay exactly as they were.
--    It never touches 'gone' and never changes spots.status (hiding a spot is a separate,
--    manual owner action).
-- ---------------------------------------------------------------------------
create or replace function public.apply_suggestion(suggestion_id uuid, fields text[])
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.spot_suggestions%rowtype;
  allowed text[] := array['water', 'hours', 'bike_parking', 'women_friendly', 'notes'];
begin
  -- Only the owner may call this.
  if not public.is_admin() then
    raise exception 'not allowed: admin only';
  end if;

  -- The fields list must exist, must not be empty, and may hold only the five allowed names.
  if fields is null or coalesce(array_length(fields, 1), 0) = 0 then
    raise exception 'no fields given';
  end if;
  if exists (select 1 from unnest(fields) as f where f is null or not (f = any(allowed))) then
    raise exception 'field not allowed (allowed: water, hours, bike_parking, women_friendly, notes)';
  end if;

  -- Load the suggestion and lock it, so two clicks cannot apply it twice.
  select * into s
    from public.spot_suggestions
   where id = suggestion_id
     and status = 'pending'
   for update;

  if not found then
    raise exception 'suggestion not found or not pending';
  end if;

  -- Update only the listed fields. A null value in the suggestion means "no change",
  -- so the spot keeps its current value in that case.
  update public.spots sp
     set water          = case when 'water'          = any(fields) then coalesce(s.water, sp.water)                   else sp.water          end,
         hours          = case when 'hours'          = any(fields) then coalesce(s.hours, sp.hours)                   else sp.hours          end,
         bike_parking   = case when 'bike_parking'   = any(fields) then coalesce(s.bike_parking, sp.bike_parking)     else sp.bike_parking   end,
         women_friendly = case when 'women_friendly' = any(fields) then coalesce(s.women_friendly, sp.women_friendly) else sp.women_friendly end,
         notes          = case when 'notes'          = any(fields) then coalesce(s.notes, sp.notes)                   else sp.notes          end
   where sp.id = s.spot_id;

  if not found then
    raise exception 'spot not found';
  end if;

  update public.spot_suggestions
     set status = 'done',
         reviewed_at = now()
   where id = s.id;
end;
$$;

-- Functions are executable by PUBLIC by default. Remove that, then allow signed-in users
-- (the function itself still refuses anyone who is not in admins).
revoke execute on function public.apply_suggestion(uuid, text[]) from public;
revoke execute on function public.apply_suggestion(uuid, text[]) from anon;
grant execute on function public.apply_suggestion(uuid, text[]) to authenticated;

-- ---------------------------------------------------------------------------
-- 6. HOW TO ADD YOURSELF AS THE OWNER (H5) — read this once, it is not run automatically.
--
--    Step A. In Supabase: Authentication -> Sign In / Providers (or Settings) ->
--            switch OFF "Allow new users to sign up". Do this FIRST. If sign-up stays on,
--            a stranger could create an account. They would still not be an admin (the
--            admins table is the real gate), but keep the door closed anyway.
--    Step B. In Supabase: Authentication -> Users -> "Add user" -> "Create new user".
--            Enter your email and a strong password, and tick "Auto Confirm User".
--            (Creating a user by hand still works when public sign-up is off.)
--    Step C. In the SQL Editor, run this ONE line, with your own email in it:
--
--            insert into public.admins (user_id)
--              select id from auth.users where email = 'your-email@example.com';
--
--    Step D. Open /tinjau.html and sign in. If the page says you are not an admin, check that
--            the email in step C matches exactly (select * from public.admins; should show 1 row).
--
--    To remove an owner later: delete from public.admins where user_id = '<that user id>';
-- ---------------------------------------------------------------------------
