-- =====================================================================
-- پاتوق تخته‌نرد — انتخاب رنگ مهره در دعوت آنلاین
-- اجرا: Supabase → SQL Editor → همهٔ این متن → Run (بعد از narde-online.sql)
-- فقط ستون host_color و دو تابع narde_ را اضافه/عوض می‌کند. چند بار اجرا مشکلی ندارد.
-- =====================================================================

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
      ev = '{"t":"start"}'
    where id = game returning * into g;
  return g;
end $$;

revoke all on function public.narde_invite(uuid, text, text) from public, anon, authenticated;
grant execute on function public.narde_invite(uuid, text, text) to authenticated;
revoke all on function public.narde_answer(uuid, boolean) from public, anon, authenticated;
grant execute on function public.narde_answer(uuid, boolean) to authenticated;

notify pgrst, 'reload schema';
select 'انتخاب رنگ آماده است' as "نتیجه";
