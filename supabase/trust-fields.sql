-- supabase/trust-fields.sql — v0.3.0: adds free_shower, can_sleep, safe_at_night (+ warning on suggestions).
-- Run this LAST, after hardening.sql (see supabase/README.md). Safe to re-run.
-- If you ever re-run admin.sql or hardening.sql, run this file again afterwards: those two files
-- do not know the new columns, so re-running them would undo parts of this one.
-- Decision: OQ-22 (owner approved 2026-12-03). Existing rows stay null = "Belum ada info".

-- 1. New columns on spots. Nullable booleans, no default (null = belum ada info, never guessed).
alter table public.spots add column if not exists free_shower boolean;
alter table public.spots add column if not exists can_sleep boolean;
alter table public.spots add column if not exists safe_at_night boolean;

-- 2. New columns on spot_suggestions. null = "no change suggested".
--    `warning` lives ONLY here (never on spots): the owner reads it on the review page.
alter table public.spot_suggestions add column if not exists free_shower boolean;
alter table public.spot_suggestions add column if not exists can_sleep boolean;
alter table public.spot_suggestions add column if not exists safe_at_night boolean;
alter table public.spot_suggestions add column if not exists warning text;

alter table public.spot_suggestions drop constraint if exists spot_suggestions_warning_check;
alter table public.spot_suggestions add constraint spot_suggestions_warning_check
  check (warning is null or warning in ('closed', 'locked_night', 'unsafe'));

-- 3. A suggestion must still change something. Now the new fields and the warning count too.
alter table public.spot_suggestions drop constraint if exists spot_suggestions_must_change;
alter table public.spot_suggestions add constraint spot_suggestions_must_change check (
  gone or water is not null or hours is not null or bike_parking is not null
  or women_friendly is not null or notes is not null
  or free_shower is not null or can_sleep is not null or safe_at_night is not null
  or warning is not null
);

-- 4. Anon insert on spots is a column grant: add the three new columns, keep the rest.
revoke insert on public.spots from anon;
grant insert (name, type, lat, lng, water, hours, bike_parking, women_friendly,
              free_shower, can_sleep, safe_at_night, notes, status, source, last_verified_at)
  on public.spots to anon;

-- 5. apply_suggestion now accepts the three new field names. It never copies `warning`.
create or replace function public.apply_suggestion(suggestion_id uuid, fields text[])
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.spot_suggestions%rowtype;
  allowed text[] := array['water', 'hours', 'bike_parking', 'women_friendly', 'notes',
                          'free_shower', 'can_sleep', 'safe_at_night'];
begin
  if not public.is_admin() then
    raise exception 'not allowed: admin only';
  end if;

  if fields is null or coalesce(array_length(fields, 1), 0) = 0 then
    raise exception 'no fields given';
  end if;
  if exists (select 1 from unnest(fields) as f where f is null or not (f = any(allowed))) then
    raise exception 'field not allowed';
  end if;

  select * into s
    from public.spot_suggestions
   where id = suggestion_id
     and status = 'pending'
   for update;

  if not found then
    raise exception 'suggestion not found or not pending';
  end if;

  -- A null value in the suggestion means "no change", so the spot keeps its current value.
  update public.spots sp
     set water          = case when 'water'          = any(fields) then coalesce(s.water, sp.water)                   else sp.water          end,
         hours          = case when 'hours'          = any(fields) then coalesce(s.hours, sp.hours)                   else sp.hours          end,
         bike_parking   = case when 'bike_parking'   = any(fields) then coalesce(s.bike_parking, sp.bike_parking)     else sp.bike_parking   end,
         women_friendly = case when 'women_friendly' = any(fields) then coalesce(s.women_friendly, sp.women_friendly) else sp.women_friendly end,
         notes          = case when 'notes'          = any(fields) then coalesce(s.notes, sp.notes)                   else sp.notes          end,
         free_shower    = case when 'free_shower'    = any(fields) then coalesce(s.free_shower, sp.free_shower)       else sp.free_shower    end,
         can_sleep      = case when 'can_sleep'      = any(fields) then coalesce(s.can_sleep, sp.can_sleep)           else sp.can_sleep      end,
         safe_at_night  = case when 'safe_at_night'  = any(fields) then coalesce(s.safe_at_night, sp.safe_at_night)   else sp.safe_at_night  end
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

revoke execute on function public.apply_suggestion(uuid, text[]) from public;
revoke execute on function public.apply_suggestion(uuid, text[]) from anon;
grant execute on function public.apply_suggestion(uuid, text[]) to authenticated;
