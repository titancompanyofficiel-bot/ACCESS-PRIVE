-- ACCÈS PRIVÉ — Supabase setup (idempotent)
-- Run in: Supabase Dashboard → SQL Editor.
-- Safe to re-run. Creates schema, RLS policies, realtime publication and storage policies.
-- Model: visitors have NO account (tracked by a client-generated session_id UUID).
--        Only an authenticated admin can publish posts / upload media.

-- =========================================================================
-- EXTENSIONS
-- =========================================================================
create extension if not exists "pgcrypto";

-- =========================================================================
-- TABLES
-- =========================================================================
create table if not exists public.sessions (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  ip          text,
  user_agent  text
);

create table if not exists public.posts (
  id           uuid primary key default gen_random_uuid(),
  created_at   timestamptz not null default now(),
  title        text not null,
  description  text,
  media_url    text,
  media_type   text check (media_type in ('image','video','pdf')),
  category     text,
  likes_count  integer not null default 0
);
-- in case the table predates these columns:
alter table public.posts add column if not exists category text;
alter table public.posts add column if not exists created_at timestamptz not null default now();
alter table public.posts add column if not exists likes_count integer not null default 0;

create table if not exists public.comments (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  post_id     uuid references public.posts(id) on delete cascade,
  session_id  uuid,
  content     text
);

create table if not exists public.likes (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  post_id     uuid references public.posts(id) on delete cascade,
  session_id  uuid,
  unique (post_id, session_id)
);

create table if not exists public.chat_messages (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  session_id  uuid,
  message     text,
  file_url    text,
  file_type   text
);

-- =========================================================================
-- LIKES COUNTER (keep posts.likes_count in sync)
-- =========================================================================
create or replace function public.sync_likes_count()
returns trigger language plpgsql security definer as $$
begin
  if (tg_op = 'INSERT') then
    update public.posts set likes_count = likes_count + 1 where id = new.post_id;
    return new;
  elsif (tg_op = 'DELETE') then
    update public.posts set likes_count = greatest(likes_count - 1, 0) where id = old.post_id;
    return old;
  end if;
  return null;
end; $$;

drop trigger if exists trg_likes_count on public.likes;
create trigger trg_likes_count
  after insert or delete on public.likes
  for each row execute function public.sync_likes_count();

-- =========================================================================
-- ROW LEVEL SECURITY
-- =========================================================================
alter table public.sessions      enable row level security;
alter table public.posts         enable row level security;
alter table public.comments      enable row level security;
alter table public.likes         enable row level security;
alter table public.chat_messages enable row level security;

-- POSTS: public read, admin (authenticated) full write
drop policy if exists posts_public_read on public.posts;
create policy posts_public_read on public.posts for select using (true);
drop policy if exists posts_admin_write on public.posts;
create policy posts_admin_write on public.posts for all
  to authenticated using (true) with check (true);

-- COMMENTS: public read + insert; admin can delete (moderation)
drop policy if exists comments_public_read on public.comments;
create policy comments_public_read on public.comments for select using (true);
drop policy if exists comments_public_insert on public.comments;
create policy comments_public_insert on public.comments for insert with check (true);
drop policy if exists comments_admin_delete on public.comments;
create policy comments_admin_delete on public.comments for delete to authenticated using (true);

-- LIKES: public read + insert + delete (toggle by session)
drop policy if exists likes_public_read on public.likes;
create policy likes_public_read on public.likes for select using (true);
drop policy if exists likes_public_insert on public.likes;
create policy likes_public_insert on public.likes for insert with check (true);
drop policy if exists likes_public_delete on public.likes;
create policy likes_public_delete on public.likes for delete using (true);

-- CHAT: public read + insert; admin can delete (moderation)
drop policy if exists chat_public_read on public.chat_messages;
create policy chat_public_read on public.chat_messages for select using (true);
drop policy if exists chat_public_insert on public.chat_messages;
create policy chat_public_insert on public.chat_messages for insert with check (true);
drop policy if exists chat_admin_delete on public.chat_messages;
create policy chat_admin_delete on public.chat_messages for delete to authenticated using (true);

-- SESSIONS: admin read; public insert (best-effort visitor tracking)
drop policy if exists sessions_public_insert on public.sessions;
create policy sessions_public_insert on public.sessions for insert with check (true);
drop policy if exists sessions_admin_read on public.sessions;
create policy sessions_admin_read on public.sessions for select to authenticated using (true);

-- =========================================================================
-- REALTIME
-- =========================================================================
do $$
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
end $$;

do $$
declare
  t text;
begin
  foreach t in array array['posts', 'comments', 'likes', 'chat_messages'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

alter table public.posts         replica identity full;
alter table public.comments      replica identity full;
alter table public.likes         replica identity full;
alter table public.chat_messages replica identity full;

-- =========================================================================
-- STORAGE — bucket "media" (public read, admin upload only)
-- =========================================================================
insert into storage.buckets (id, name, public)
values ('media', 'media', true)
on conflict (id) do update set public = true;

drop policy if exists "media public read" on storage.objects;
create policy "media public read" on storage.objects
  for select using (bucket_id = 'media');

drop policy if exists "media admin write" on storage.objects;
create policy "media admin write" on storage.objects
  for insert to authenticated with check (bucket_id = 'media');

drop policy if exists "media admin update" on storage.objects;
create policy "media admin update" on storage.objects
  for update to authenticated using (bucket_id = 'media');

drop policy if exists "media admin delete" on storage.objects;
create policy "media admin delete" on storage.objects
  for delete to authenticated using (bucket_id = 'media');
