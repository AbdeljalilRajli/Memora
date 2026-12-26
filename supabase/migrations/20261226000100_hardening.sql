-- Memora: security hardening.
-- Safe to run more than once. Run it in the Supabase SQL Editor after 20261219000100_live_demo.sql.

begin;

-- ---------------------------------------------------------------------------
-- 1. Row-level security on every table, stated here and not only in the dashboard
-- ---------------------------------------------------------------------------

alter table public.notes enable row level security;
alter table public.folders enable row level security;
alter table public.note_shares enable row level security;
alter table public.note_versions enable row level security;
alter table public.contact_messages enable row level security;

-- ---------------------------------------------------------------------------
-- 2. Signed-out visitors get no access to the tables at all, so one wrong policy
--    can never expose them. Shared notes still work: they go through fetch_shared_note.
-- ---------------------------------------------------------------------------

revoke all on public.notes, public.folders, public.note_shares, public.note_versions from anon;
revoke truncate, references, trigger
  on public.notes, public.folders, public.note_shares, public.note_versions from authenticated;

-- ---------------------------------------------------------------------------
-- 3. The contact form is gone from the site, but its table still took messages from anyone.
--    Existing messages are kept and stay readable in the dashboard.
-- ---------------------------------------------------------------------------

drop policy if exists "Enable insert for everyone" on public.contact_messages;
revoke all on public.contact_messages from anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4. Limits per account, so nobody can fill the database.
--    Demo: 60 notes, 20 folders, 300 saved versions. Everyone else: 10,000 notes, 500 folders.
--    The app saves with an upsert, which fires insert triggers for existing rows too, so a row
--    that already exists is let through. Before, a full demo could not save edits.
-- ---------------------------------------------------------------------------

create or replace function public.limit_demo_rows()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  demo boolean := public.is_demo_user();
  cap int;
  n int;
begin
  if tg_table_name = 'notes' then
    if exists (select 1 from public.notes where id = new.id and user_id = new.user_id) then
      return new;
    end if;
    cap := case when demo then 60 else 10000 end;
    select count(*) into n from public.notes where user_id = new.user_id;
  elsif tg_table_name = 'folders' then
    if exists (select 1 from public.folders where id = new.id and user_id = new.user_id) then
      return new;
    end if;
    cap := case when demo then 20 else 500 end;
    select count(*) into n from public.folders where user_id = new.user_id;
  else
    -- note_versions: each note already keeps only its newest 50.
    if not demo then
      return new;
    end if;
    cap := 300;
    select count(*) into n from public.note_versions where user_id = new.user_id;
  end if;

  if n >= cap then
    if demo then
      raise exception 'The demo notebook is full. Create a free account to keep going' using errcode = '54000';
    end if;
    raise exception 'This account has reached its limit' using errcode = '54000';
  end if;
  return new;
end;
$$;
revoke all on function public.limit_demo_rows() from public, anon, authenticated;

drop trigger if exists note_versions_limit_demo on public.note_versions;
create trigger note_versions_limit_demo
  before insert on public.note_versions
  for each row execute function public.limit_demo_rows();

create index if not exists note_versions_user_idx on public.note_versions (user_id);

-- ---------------------------------------------------------------------------
-- 5. File storage: at most 250 MB per account. Before, one account could upload without limit
--    to a public bucket.
-- ---------------------------------------------------------------------------

create or replace function public.media_quota_ok()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum((o.metadata ->> 'size')::bigint), 0) < 250 * 1024 * 1024
  from storage.objects o
  where o.bucket_id = 'note-media'
    and o.name like (select auth.uid())::text || '/%';
$$;
revoke all on function public.media_quota_ok() from public, anon;
grant execute on function public.media_quota_ok() to authenticated;

drop policy if exists "note_media_insert_own" on storage.objects;
create policy "note_media_insert_own" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'note-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and not (select public.is_demo_user())
    and (select public.media_quota_ok())
  );

commit;

-- Should return 0. Anything higher is the number of files left behind by accounts deleted earlier.
select count(*) as files_from_deleted_accounts
from storage.objects o
where o.bucket_id = 'note-media'
  and not exists (select 1 from auth.users u where u.id::text = (storage.foldername(o.name))[1]);
