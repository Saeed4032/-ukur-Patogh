-- =====================================================================
-- پاتوق تخته‌نرد — انتخاب رنگ + تاس شروع در بازی آنلاین
-- اجرا: Supabase → SQL Editor → همهٔ این متن → Run (بعد از narde-online.sql)
-- اسکریپت انتخاب رنگ (narde-color.sql) هم داخلش هست؛ چند بار اجرا مشکلی ندارد.
-- قاعده: هر طرف یک تاس می‌ریزد، تاس کمتر شروع می‌کند و با همان دو تاس بازی می‌کند. مساوی = دوباره.
-- =====================================================================

alter table public.narde_games add column if not exists opening boolean not null default false;
alter table public.narde_games add column if not exists open_dice int[] not null default '{0,0}';

alter table public.narde_games add column if not exists host_color text not null default 'random';
alter table public.narde_games drop constraint if exists narde_games_host_color_check;
alter table public.narde_games add constraint narde_games_host_color_check check (host_color in ('white', 'black', 'random'));

create or replace function public.narde_invite(opponent uuid, p_rules text, p_color text)
returns public.narde_games
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); g narde_games;
begin
  if me is null then raise exception 'narde:login'; end if;
  if opponent is null or opponent = me or not exists (select 1 from auth.users where id = opponent) then
    raise exception 'narde:nobody';
  end if;
  perform pg_advisory_xact_lock(74120);
  delete from narde_games where (status in ('done', 'cancelled') and updated_at < now() - interval '1 day')
                             or (status = 'invited' and updated_at < now() - interval '1 hour')
                             or updated_at < now() - interval '14 days';
  if narde_busy(me) then raise exception 'narde:busy'; end if;
  if narde_busy(opponent) then raise exception 'narde:theirbusy'; end if;
  update narde_games set status = 'cancelled', ver = ver + 1, updated_at = now()
    where status = 'invited' and host = me;
  insert into narde_games (host, guest, rules, host_color)
    values (me, opponent,
            case when p_rules = 'standard' then 'standard' else 'iranian' end,
            case when p_color in ('white', 'black') then p_color else 'random' end)
    returning * into g;
  return g;
end $$;

create or replace function public.narde_answer(game uuid, ok boolean)
returns public.narde_games
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); g narde_games;
begin
  perform pg_advisory_xact_lock(74120);
  select * into g from narde_games where id = game and guest = me for update;
  if not found or g.status <> 'invited' or g.updated_at < now() - interval '1 hour' then
    raise exception 'narde:gone';
  end if;
  if not ok then
    update narde_games set status = 'cancelled', left_by = me, ver = ver + 1, updated_at = now()
      where id = game returning * into g;
    return g;
  end if;
  if narde_busy(me) then raise exception 'narde:busy'; end if;
  if narde_busy(g.host) then raise exception 'narde:theirbusy'; end if;
  update narde_games set status = 'cancelled', ver = ver + 1, updated_at = now()
    where status = 'invited' and id <> game and host in (me, g.host);
  update narde_games set status = 'playing', ver = ver + 1, updated_at = now(),
      white = case g.host_color
                when 'white' then g.host
                when 'black' then g.guest
                else case when narde_die() <= 3 then g.host else g.guest end
              end,
      opening = true, open_dice = '{0,0}', turn = 0, dice = '{}',
      ev = '{"t":"start"}'
    where id = game returning * into g;
  return g;
end $$;

revoke all on function public.narde_invite(uuid, text, text) from public, anon, authenticated;
grant execute on function public.narde_invite(uuid, text, text) to authenticated;
revoke all on function public.narde_answer(uuid, boolean) from public, anon, authenticated;
grant execute on function public.narde_answer(uuid, boolean) to authenticated;


create or replace function public.narde_open_roll(game uuid)
returns public.narde_games
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); g narde_games; p int; d int; od int[];
begin
  select * into g from narde_games where id = game and me in (host, guest) for update;
  if not found or g.status <> 'playing' then raise exception 'narde:gone'; end if;
  p := case when g.white = me then 0 else 1 end;
  od := coalesce(g.open_dice, '{0,0}');
  if not g.opening or od[p + 1] <> 0 then raise exception 'narde:stale'; end if;
  d := narde_die();
  od[p + 1] := d;
  if od[2 - p] = 0 then
    update narde_games set open_dice = od, ver = ver + 1, updated_at = now(),
        ev = jsonb_build_object('t', 'open', 'by', p, 'die', d)
      where id = game returning * into g;
  elsif od[1] = od[2] then
    update narde_games set open_dice = '{0,0}', ver = ver + 1, updated_at = now(),
        ev = jsonb_build_object('t', 'open', 'by', p, 'die', d, 'tie', true, 'dice', to_jsonb(od))
      where id = game returning * into g;
  else
    update narde_games set opening = false, open_dice = od,
        turn = case when od[1] < od[2] then 0 else 1 end,
        dice = od, ver = ver + 1, updated_at = now(),
        ev = jsonb_build_object('t', 'open', 'by', p, 'die', d, 'dice', to_jsonb(od),
                                'first', case when od[1] < od[2] then 0 else 1 end)
      where id = game returning * into g;
  end if;
  return g;
end $$;

create or replace function public.narde_roll(game uuid, p_ver int)
returns public.narde_games
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); g narde_games; p int; d int[]; stuck boolean;
begin
  select * into g from narde_games where id = game and me in (host, guest) for update;
  if not found or g.status <> 'playing' then raise exception 'narde:gone'; end if;
  p := case when g.white = me then 0 else 1 end;
  if g.opening or g.ver <> p_ver or g.turn <> p or cardinality(g.dice) > 0 then raise exception 'narde:stale'; end if;
  d := array[narde_die(), narde_die()];
  stuck := not exists (select 1 from narde_moves(g.board, p, d[1], '{}', g.rules = 'iranian'))
       and not exists (select 1 from narde_moves(g.board, p, d[2], '{}', g.rules = 'iranian'));
  update narde_games set
      dice = case when stuck then '{}'::int[] else d end,
      turn = case when stuck then 1 - p else p end,
      ev = jsonb_build_object('t', 'roll', 'by', p, 'dice', to_jsonb(d), 'stuck', stuck),
      ver = ver + 1, updated_at = now()
    where id = game returning * into g;
  return g;
end $$;

revoke all on function public.narde_open_roll(uuid) from public, anon, authenticated;
grant execute on function public.narde_open_roll(uuid) to authenticated;
revoke all on function public.narde_roll(uuid, int) from public, anon, authenticated;
grant execute on function public.narde_roll(uuid, int) to authenticated;

notify pgrst, 'reload schema';
select 'انتخاب رنگ و تاس شروع آماده است' as "نتیجه";
