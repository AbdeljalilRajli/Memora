-- Memora: keep stars, trash and colours in the database, tighten integrity, and let people delete their account.
--
-- Safe to run more than once. Run it in the Supabase SQL Editor after 20261218000100_secure_shared_notes.sql.
-- Existing notes are kept; legacy colour names are converted to the current ones.

begin;

-- ---------------------------------------------------------------------------
-- Notes: stars, trash, colours
-- ---------------------------------------------------------------------------

alter table public.notes add column if not exists starred boolean not null default false;
alter table public.notes add column if not exists trashed_at timestamptz;

-- Any palette name or a #rrggbb custom colour (the old check only allowed six legacy names).
alter table public.notes drop constraint if exists notes_color_check;
update public.notes
set color = case color
  when 'default' then 'cream'
  when 'peach' then 'pink'
  when 'lilac' then 'lavender'
  when 'sand' then 'sun'
  else color
end
where color in ('default', 'peach', 'lilac', 'sand');
alter table public.notes alter column color set default 'cream';
alter table public.notes add constraint notes_color_check
  check (color ~ '^(#[0-9a-fA-F]{6}|[a-z]{1,20})$');

-- Size limits so a single account cannot fill the database. NOT VALID: checked on new writes only.
alter table public.notes drop constraint if exists notes_content_size_check;
alter table public.notes add constraint notes_content_size_check
  check (octet_length(content::text) <= 1000000) not valid;
alter table public.notes drop constraint if exists notes_description_length_check;
alter table public.notes add constraint notes_description_length_check
  check (description is null or char_length(description) <= 1000) not valid;

-- ---------------------------------------------------------------------------
-- Folders
-- ---------------------------------------------------------------------------

alter table public.folders alter column id set default gen_random_uuid();

alter table public.folders drop constraint if exists folders_name_length_check;
alter table public.folders add constraint folders_name_length_check
  check (char_length(name) between 1 and 100) not valid;
alter table public.folders drop constraint if exists folders_color_check;
alter table public.folders add constraint folders_color_check
  check (color ~ '^[a-z]{1,20}$') not valid;

drop trigger if exists folders_set_updated_at on public.folders;
create trigger folders_set_updated_at
  before update on public.folders
  for each row execute function public.handle_updated_at();

-- A note can only sit in a folder owned by the same person. Deleting a folder leaves its notes unfiled.
update public.notes n
set folder_id = null
where folder_id is not null
  and not exists (select 1 from public.folders f where f.id = n.folder_id and f.user_id = n.user_id);

alter table public.folders drop constraint if exists folders_id_user_id_key;
alter table public.folders add constraint folders_id_user_id_key unique (id, user_id);

alter table public.notes drop constraint if exists notes_folder_fkey;
alter table public.notes add constraint notes_folder_fkey
  foreign key (folder_id, user_id) references public.folders (id, user_id)
  on delete set null (folder_id);

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------

create index if not exists notes_user_updated_idx on public.notes (user_id, updated_at desc);
create index if not exists notes_folder_idx on public.notes (folder_id) where folder_id is not null;
create index if not exists folders_user_idx on public.folders (user_id);

-- ---------------------------------------------------------------------------
-- Row-level security: same rules, scoped to signed-in users, auth.uid() evaluated once per query
-- ---------------------------------------------------------------------------

drop policy if exists notes_select_own on public.notes;
drop policy if exists notes_insert_own on public.notes;
drop policy if exists notes_update_own on public.notes;
drop policy if exists notes_delete_own on public.notes;
create policy notes_select_own on public.notes for select to authenticated using ((select auth.uid()) = user_id);
create policy notes_insert_own on public.notes for insert to authenticated with check ((select auth.uid()) = user_id);
create policy notes_update_own on public.notes for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy notes_delete_own on public.notes for delete to authenticated using ((select auth.uid()) = user_id);

drop policy if exists folders_select_own on public.folders;
drop policy if exists folders_insert_own on public.folders;
drop policy if exists folders_update_own on public.folders;
drop policy if exists folders_delete_own on public.folders;
create policy folders_select_own on public.folders for select to authenticated using ((select auth.uid()) = user_id);
create policy folders_insert_own on public.folders for insert to authenticated with check ((select auth.uid()) = user_id);
create policy folders_update_own on public.folders for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy folders_delete_own on public.folders for delete to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "Users can view their own note shares" on public.note_shares;
create policy "Users can view their own note shares" on public.note_shares
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "Users can delete their own note shares" on public.note_shares;
create policy "Users can delete their own note shares" on public.note_shares
  for delete to authenticated using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- Shared notes: a note in the trash is no longer shown through its link
-- ---------------------------------------------------------------------------

create or replace function public.fetch_shared_note(p_share_id uuid)
returns table (
  share_id uuid,
  note_title text,
  note_content jsonb,
  note_color text,
  note_updated_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select ns.share_id, n.title, n.content, n.color, n.updated_at
  from public.note_shares ns
  join public.notes n on n.id = ns.note_id and n.user_id = ns.user_id
  where ns.share_id = p_share_id
    and ns.revoked = false
    and n.trashed_at is null
  limit 1;
$$;
revoke all on function public.fetch_shared_note(uuid) from public;
grant execute on function public.fetch_shared_note(uuid) to anon, authenticated;

alter function public.set_updated_at() set search_path = '';

-- ---------------------------------------------------------------------------
-- Contact form: limit what anonymous visitors can insert
-- ---------------------------------------------------------------------------

alter table public.contact_messages drop constraint if exists contact_messages_email_check;
alter table public.contact_messages add constraint contact_messages_email_check
  check (char_length(email) <= 254 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$') not valid;
alter table public.contact_messages drop constraint if exists contact_messages_message_check;
alter table public.contact_messages add constraint contact_messages_message_check
  check (char_length(message) between 1 and 5000) not valid;

drop policy if exists "Enable insert for everyone" on public.contact_messages;
create policy "Enable insert for everyone" on public.contact_messages
  for insert to anon, authenticated
  with check (status is null or status = 'new');

-- ---------------------------------------------------------------------------
-- Account deletion: removes the user; notes, folders and share links go with it (ON DELETE CASCADE)
-- ---------------------------------------------------------------------------

create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  delete from auth.users where id = uid;
end;
$$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

commit;
