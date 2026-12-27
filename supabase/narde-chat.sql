-- =====================================================================
-- پاتوق تخته‌نرد — چت و پیام صوتی بازی آنلاین
-- اجرا: Supabase → SQL Editor → همهٔ این متن → Run (بعد از narde-online.sql)
-- فقط جدول narde_chat و مخزن صدای narde-voice را می‌سازد. چند بار اجرا مشکلی ندارد.
-- پیام‌ها با پاک شدن بازی (یک روز بعد از پایان) خودشان پاک می‌شوند.
-- =====================================================================

create table if not exists public.narde_chat (
  id         bigint generated always as identity primary key,
  game       uuid not null references public.narde_games(id) on delete cascade,
  sender     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind       text not null check (kind in ('text', 'voice')),
  body       text check (char_length(body) between 1 and 300),
  audio_path text,
  dur        int check (dur between 0 and 120),
  created_at timestamptz not null default now(),
  check ((kind = 'text' and body is not null and audio_path is null)
      or (kind = 'voice' and audio_path is not null and body is null))
);
create index if not exists narde_chat_game on public.narde_chat (game, id);

alter table public.narde_chat enable row level security;
revoke all on public.narde_chat from anon, authenticated;
grant select, insert on public.narde_chat to authenticated;

drop policy if exists narde_chat_read on public.narde_chat;
create policy narde_chat_read on public.narde_chat for select to authenticated
  using (exists (select 1 from public.narde_games g where g.id = game and auth.uid() in (g.host, g.guest)));

drop policy if exists narde_chat_write on public.narde_chat;
create policy narde_chat_write on public.narde_chat for insert to authenticated
  with check (
    sender = auth.uid()
    and exists (select 1 from public.narde_games g
                where g.id = game and auth.uid() in (g.host, g.guest) and g.status in ('playing', 'done'))
    and (kind = 'text' or audio_path like game::text || '/' || auth.uid()::text || '/%')
  );

do $$ begin
  if not exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'narde_chat') then
    alter publication supabase_realtime add table public.narde_chat;
  end if;
end $$;

-- مخزن صدا (خصوصی، هر فایل حداکثر ۲ مگابایت)
insert into storage.buckets (id, name, public, file_size_limit)
  values ('narde-voice', 'narde-voice', false, 2097152)
  on conflict (id) do update set public = false, file_size_limit = 2097152;

drop policy if exists narde_voice_read on storage.objects;
create policy narde_voice_read on storage.objects for select to authenticated
  using (bucket_id = 'narde-voice' and exists (
    select 1 from public.narde_games g
    where g.id::text = (storage.foldername(name))[1] and auth.uid() in (g.host, g.guest)));

drop policy if exists narde_voice_write on storage.objects;
create policy narde_voice_write on storage.objects for insert to authenticated
  with check (bucket_id = 'narde-voice'
    and (storage.foldername(name))[2] = auth.uid()::text
    and exists (select 1 from public.narde_games g
                where g.id::text = (storage.foldername(name))[1] and auth.uid() in (g.host, g.guest) and g.status = 'playing'));

notify pgrst, 'reload schema';
select 'چت و پیام صوتی آماده است' as "نتیجه";
