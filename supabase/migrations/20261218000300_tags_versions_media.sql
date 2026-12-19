-- Memora: tags, version history, and storage for images and voice notes.
-- Safe to run more than once.

-- 1. Tags on notes -----------------------------------------------------------

alter table public.notes add column if not exists tags text[] not null default '{}';

alter table public.notes drop constraint if exists notes_tags_check;
alter table public.notes add constraint notes_tags_check
  check (cardinality(tags) <= 12 and coalesce(length(array_to_string(tags, ',')), 0) <= 400)
  not valid;

create index if not exists notes_tags_idx on public.notes using gin (tags);

-- 2. Version history -----------------------------------------------------------

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'notes_id_user_id_key') then
    alter table public.notes add constraint notes_id_user_id_key unique (id, user_id);
  end if;
end $$;

create table if not exists public.note_versions (
  id uuid primary key default gen_random_uuid(),
  note_id uuid not null,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null default '' check (length(title) <= 200),
  content jsonb not null,
  created_at timestamptz not null default now(),
  constraint note_versions_note_fkey foreign key (note_id, user_id)
    references public.notes (id, user_id) on delete cascade,
  constraint note_versions_content_size check (pg_column_size(content) <= 1000000)
);

create index if not exists note_versions_note_idx on public.note_versions (note_id, created_at desc);

alter table public.note_versions enable row level security;

drop policy if exists "note_versions_select_own" on public.note_versions;
create policy "note_versions_select_own" on public.note_versions
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "note_versions_insert_own" on public.note_versions;
create policy "note_versions_insert_own" on public.note_versions
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "note_versions_delete_own" on public.note_versions;
create policy "note_versions_delete_own" on public.note_versions
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Keep the newest 50 versions of each note.
create or replace function public.trim_note_versions()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.note_versions v
  where v.note_id = new.note_id
    and v.id in (
      select id from public.note_versions
      where note_id = new.note_id
      order by created_at desc
      offset 50
    );
  return null;
end;
$$;

drop trigger if exists note_versions_trim on public.note_versions;
create trigger note_versions_trim
  after insert on public.note_versions
  for each row execute function public.trim_note_versions();

-- 3. Storage for images and voice notes ---------------------------------------
-- Files live at <user id>/<random id>.<ext>. The bucket is public so shared notes
-- can show their images and play their recordings; file names are random UUIDs,
-- and nobody can list the bucket. Only the owner can upload, replace or delete.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'note-media',
  'note-media',
  true,
  26214400,
  array['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'audio/webm', 'audio/ogg', 'audio/mp4', 'audio/mpeg', 'audio/wav']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "note_media_insert_own" on storage.objects;
create policy "note_media_insert_own" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'note-media' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "note_media_update_own" on storage.objects;
create policy "note_media_update_own" on storage.objects
  for update to authenticated
  using (bucket_id = 'note-media' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "note_media_delete_own" on storage.objects;
create policy "note_media_delete_own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'note-media' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- The app lists nothing; owners may read their own rows (needed for upsert and delete).
drop policy if exists "note_media_select_own" on storage.objects;
create policy "note_media_select_own" on storage.objects
  for select to authenticated
  using (bucket_id = 'note-media' and (storage.foldername(name))[1] = (select auth.uid())::text);
