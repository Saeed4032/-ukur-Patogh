-- =====================================================================
-- پاتوق تخته‌نرد — بازی آنلاین با دو گوشی
-- اجرا: Supabase → SQL Editor → همهٔ این متن → Run
--
-- فقط یک جدول تازه (narde_games) و چند تابع با نام narde_ می‌سازد.
-- به جدول‌های games، players، tournament_state و activity_log دست نمی‌زند.
-- چند بار اجرا کردنش مشکلی ندارد.
--
-- تاس را سرور می‌ریزد و هر حرکت را سرور با قواعد بازی می‌سنجد؛
-- گوشی‌ها اجازهٔ نوشتن مستقیم در جدول را ندارند.
-- =====================================================================

create table if not exists public.narde_games (
  id         uuid primary key default gen_random_uuid(),
  host       uuid not null references auth.users(id) on delete cascade,
  guest      uuid not null references auth.users(id) on delete cascade,
  white      uuid,
  rules      text not null default 'iranian' check (rules in ('iranian', 'standard')),
  status     text not null default 'invited' check (status in ('invited', 'playing', 'done', 'cancelled')),
  -- خانه‌های ۱ تا ۲۴ (سفید مثبت، سیاه منفی)، ۲۵ و ۲۶ مهره‌های خورده، ۲۷ و ۲۸ مهره‌های بیرون‌رفته
  board      int[] not null default '{-2,0,0,0,0,5,0,3,0,0,0,-5,5,0,0,0,-3,0,-5,0,0,0,0,2,0,0,0,0}',
  turn       int not null default 0,
  dice       int[] not null default '{}',
  ver        int not null default 0,
  ev         jsonb not null default '{}',
  winner     int,
  kind       int,
  left_by    uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (host <> guest)
);
create index if not exists narde_games_host  on public.narde_games (host, status);
create index if not exists narde_games_guest on public.narde_games (guest, status);

alter table public.narde_games enable row level security;
revoke all on public.narde_games from anon, authenticated;
grant select on public.narde_games to authenticated;
drop policy if exists narde_games_select on public.narde_games;
create policy narde_games_select on public.narde_games
  for select to authenticated using (auth.uid() = host or auth.uid() = guest);

-- ---------- قواعد (همان js/narde-core.js) ----------

create or replace function public.narde_moves(b int[], p int, die int, lk int[], iran boolean)
returns table (f int, t int) language plpgsql immutable as $$
declare
  s int := case when p = 0 then 1 else -1 end;
  i int; d int; locked boolean; home boolean; far boolean; j int;
begin
  if b[25 + p] > 0 then
    d := case when p = 0 then 25 - die else die end;
    if b[d] * s >= -1 then f := 0; t := d; return next; end if;
    return;
  end if;
  home := true;
  for i in 1..24 loop
    if b[i] * s > 0 and ((p = 0 and i > 6) or (p = 1 and i < 19)) then home := false; end if;
  end loop;
  for i in 1..24 loop
    if b[i] * s <= 0 then continue; end if;
    locked := iran and i = any(lk);
    d := i - s * die;
    if d between 1 and 24 then
      if b[d] * s < -1 then continue; end if;
      if locked and b[d] * s > 0 then continue; end if;
      f := i; t := d; return next;
    elsif home and not locked then
      far := false;
      if (case when p = 0 then i else 25 - i end) <> die then
        if p = 0 then
          for j in i + 1..6 loop if b[j] > 0 then far := true; end if; end loop;
        else
          for j in 19..i - 1 loop if b[j] < 0 then far := true; end if; end loop;
        end if;
      end if;
      if not far then f := i; t := 0; return next; end if;
    end if;
  end loop;
end $$;

create or replace function public.narde_step(inout b int[], p int, f int, t int, inout lk int[], iran boolean)
language plpgsql immutable as $$
declare
  s int := case when p = 0 then 1 else -1 end;
  was boolean := iran and f > 0 and f = any(lk);
  hit boolean;
begin
  if f = 0 then b[25 + p] := b[25 + p] - 1; else b[f] := b[f] - s; end if;
  if was then lk := array_remove(lk, f); end if;
  if t = 0 then b[27 + p] := b[27 + p] + 1; return; end if;
  hit := b[t] = -s;
  if hit then b[26 - p] := b[26 - p] + 1; b[t] := 0; end if;
  b[t] := b[t] + s;
  if was or (iran and hit and ((p = 0 and t <= 6) or (p = 1 and t >= 19))) then
    lk := array_append(array_remove(lk, t), t);
  end if;
end $$;

-- بیشترین تعداد تاسی که از این وضعیت بازی می‌شود
create or replace function public.narde_maxlen(b int[], p int, rem int[], lk int[], iran boolean)
returns int language plpgsql immutable as $$
declare
  n int := coalesce(array_length(rem, 1), 0);
  best int := 0; i int; v int; m record; st record;
begin
  for i in 1..n loop
    if i > 1 and rem[i] = any(rem[1:i - 1]) then continue; end if;
    for m in select * from public.narde_moves(b, p, rem[i], lk, iran) loop
      st := public.narde_step(b, p, m.f, m.t, lk, iran);
      v := 1 + public.narde_maxlen(st.b, p, rem[1:i - 1] || rem[i + 1:n], st.lk, iran);
      if v > best then best := v; end if;
      if best = n then return best; end if;
    end loop;
  end loop;
  return best;
end $$;

create or replace function public.narde_die() returns int language sql volatile as $$
  select 1 + ((('x' || substr(md5(gen_random_uuid()::text), 1, 7))::bit(28)::int) % 6)
$$;

-- ---------- کارهایی که گوشی‌ها صدا می‌زنند ----------

-- نام حساب‌ها، بدون شماره موبایل
create or replace function public.narde_people()
returns table (id uuid, name text, me boolean)
language sql stable security definer set search_path = public, pg_temp as $$
  select q.id, q.name, q.id = auth.uid() from (
    select u.id, coalesce(
      nullif(btrim(u.raw_user_meta_data ->> 'display_name'), ''),
      case split_part(u.email, '@', 1)
        when 'saeed' then 'سعید جنائی'
        when 'mojtaba' then 'مجتبی دهقان'
        when 'hossein' then 'حسین دهقان'
      end) as name
    from auth.users u
  ) q
  where auth.uid() is not null and (q.name is not null or q.id = auth.uid())
  order by q.name
$$;

create or replace function public.narde_busy(u uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from narde_games where status = 'playing' and u in (host, guest))
$$;

create or replace function public.narde_invite(opponent uuid, p_rules text)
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
  insert into narde_games (host, guest, rules)
    values (me, opponent, case when p_rules = 'standard' then 'standard' else 'iranian' end)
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
      white = case when narde_die() <= 3 then g.host else g.guest end,
      ev = '{"t":"start"}'
    where id = game returning * into g;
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
  if g.ver <> p_ver or g.turn <> p or cardinality(g.dice) > 0 then raise exception 'narde:stale'; end if;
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

create or replace function public.narde_play(game uuid, p_ver int, moves jsonb)
returns public.narde_games
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  me uuid := auth.uid(); g narde_games; p int; iran boolean;
  b int[]; lk int[] := '{}'; rem int[]; all_dice int[]; st record;
  m jsonb; f int; t int; die int; at int; n int := 0; k int; i int;
begin
  select * into g from narde_games where id = game and me in (host, guest) for update;
  if not found or g.status <> 'playing' then raise exception 'narde:gone'; end if;
  p := case when g.white = me then 0 else 1 end;
  if g.ver <> p_ver or g.turn <> p or cardinality(g.dice) <> 2 then raise exception 'narde:stale'; end if;
  if jsonb_typeof(moves) is distinct from 'array' or jsonb_array_length(moves) not between 1 and 4 then
    raise exception 'narde:illegal';
  end if;
  iran := g.rules = 'iranian';
  b := g.board;
  all_dice := case when g.dice[1] = g.dice[2] then g.dice || g.dice else g.dice end;
  rem := all_dice;
  for m in select value from jsonb_array_elements(moves) loop
    f := (m ->> 'from')::int; t := (m ->> 'to')::int; die := (m ->> 'die')::int;
    at := array_position(rem, die);
    if at is null or not exists (
      select 1 from narde_moves(b, p, die, lk, iran) q where q.f = (m ->> 'from')::int and q.t = (m ->> 'to')::int
    ) then raise exception 'narde:illegal'; end if;
    st := narde_step(b, p, f, t, lk, iran);
    b := st.b; lk := st.lk;
    rem := rem[1:at - 1] || rem[at + 1:cardinality(rem)];
    n := n + 1;
  end loop;
  -- هر تاسی که بازی‌شدنی است باید بازی شود؛ اگر فقط یکی، آن که بزرگ‌تر است
  if cardinality(rem) > 0 then
    if narde_maxlen(g.board, p, all_dice, '{}', iran) <> n then raise exception 'narde:illegal'; end if;
    if n = 1 and die < greatest(g.dice[1], g.dice[2])
       and exists (select 1 from narde_moves(g.board, p, greatest(g.dice[1], g.dice[2]), '{}', iran)) then
      raise exception 'narde:illegal';
    end if;
  end if;
  if b[27 + p] = 15 then
    k := 1;
    if b[28 - p] = 0 then
      k := case when b[26 - p] > 0 then 3 else 2 end;
      for i in 1..6 loop
        if (p = 0 and b[i] < 0) or (p = 1 and b[25 - i] > 0) then k := 3; end if;
      end loop;
    end if;
  end if;
  update narde_games set
      board = b, dice = '{}', turn = 1 - p,
      status = case when k is null then 'playing' else 'done' end,
      winner = case when k is null then null else p end,
      kind = k,
      ev = jsonb_build_object('t', 'play', 'by', p, 'dice', to_jsonb(g.dice), 'moves', moves),
      ver = ver + 1, updated_at = now()
    where id = game returning * into g;
  return g;
end $$;

-- پس گرفتن دعوت، یا ترک بازی
create or replace function public.narde_leave(game uuid)
returns public.narde_games
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); g narde_games;
begin
  select * into g from narde_games where id = game and me in (host, guest) for update;
  if not found then raise exception 'narde:gone'; end if;
  if g.status not in ('invited', 'playing') then return g; end if;
  update narde_games set
      status = case when g.status = 'playing' then 'done' else 'cancelled' end,
      winner = case when g.status = 'playing' then (case when g.white = me then 1 else 0 end) end,
      left_by = me, ev = '{"t":"left"}', ver = ver + 1, updated_at = now()
    where id = game returning * into g;
  return g;
end $$;

-- ---------- دسترسی‌ها: فقط عضوهای واردشده ----------
do $$
declare r record;
begin
  for r in select p.oid::regprocedure as sig, p.proname from pg_proc p
           join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname like 'narde\_%' loop
    execute format('revoke all on function %s from public, anon, authenticated', r.sig);
    if r.proname in ('narde_people', 'narde_invite', 'narde_answer', 'narde_roll', 'narde_play', 'narde_leave') then
      execute format('grant execute on function %s to authenticated', r.sig);
    end if;
  end loop;
end $$;

-- ---------- خبر زنده ----------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables
                     where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'narde_games') then
    alter publication supabase_realtime add table public.narde_games;
  end if;
end $$;

notify pgrst, 'reload schema';
select 'بازی آنلاین آماده است' as "نتیجه";
