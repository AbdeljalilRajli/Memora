-- Memora: live demo accounts.
-- Visitors who click "Try the live demo" get a private anonymous account (Supabase anonymous sign-in)
-- filled with sample notes. These rules keep those accounts small, private and short-lived.
-- Before running: Authentication → Sign In / Providers → turn on "Allow anonymous sign-ins".

begin;

-- True when the request comes from a demo (anonymous) account.
create or replace function public.is_demo_user()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false);
$$;

-- ---------------------------------------------------------------------------
-- No public share links from demo accounts
-- ---------------------------------------------------------------------------

drop policy if exists "Users can create their own note shares" on public.note_shares;
create policy "Users can create their own note shares" on public.note_shares
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and not (select public.is_demo_user())
    and exists (select 1 from public.notes n where n.id = note_id and n.user_id = (select auth.uid()))
  );

drop policy if exists "Users can update their own note shares" on public.note_shares;
create policy "Users can update their own note shares" on public.note_shares
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and not (select public.is_demo_user())
    and exists (select 1 from public.notes n where n.id = note_id and n.user_id = (select auth.uid()))
  );

-- ---------------------------------------------------------------------------
-- No uploads from demo accounts (the media bucket is public)
-- ---------------------------------------------------------------------------

drop policy if exists "note_media_insert_own" on storage.objects;
create policy "note_media_insert_own" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'note-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and not (select public.is_demo_user())
  );

-- ---------------------------------------------------------------------------
-- Demo accounts stay small: at most 60 notes and 20 folders
-- ---------------------------------------------------------------------------

create or replace function public.limit_demo_rows()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  cap int := case tg_table_name when 'notes' then 60 else 20 end;
  n int;
begin
  if not public.is_demo_user() then
    return new;
  end if;
  if tg_table_name = 'notes' then
    select count(*) into n from public.notes where user_id = new.user_id;
  else
    select count(*) into n from public.folders where user_id = new.user_id;
  end if;
  if n >= cap then
    raise exception 'The demo notebook is full. Create a free account to keep going' using errcode = '54000';
  end if;
  return new;
end;
$$;

drop trigger if exists notes_limit_demo on public.notes;
create trigger notes_limit_demo
  before insert on public.notes
  for each row execute function public.limit_demo_rows();

drop trigger if exists folders_limit_demo on public.folders;
create trigger folders_limit_demo
  before insert on public.folders
  for each row execute function public.limit_demo_rows();

commit;

-- ---------------------------------------------------------------------------
-- Delete demo accounts after 24 hours (their notes, folders and versions go with them)
-- ---------------------------------------------------------------------------

create extension if not exists pg_cron;

select cron.unschedule(jobid) from cron.job where jobname = 'memora-delete-demo-accounts';

select cron.schedule(
  'memora-delete-demo-accounts',
  '17 * * * *',
  $$ delete from auth.users where is_anonymous and created_at < now() - interval '24 hours' $$
);
