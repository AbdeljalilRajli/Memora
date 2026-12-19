-- Memora: make public share links safe.
--
-- Before: fetch_shared_note returned a note even after its link was revoked (the browser
-- hid it, but anyone could call the function directly), and it exposed the owner's user id.
-- After: revoked links return nothing, only the fields a reader needs are returned, and the
-- SECURITY DEFINER function has a fixed search_path.
--
-- Safe to run more than once. Run it in the Supabase SQL Editor.

begin;

drop function if exists public.fetch_shared_note(uuid);

create function public.fetch_shared_note(p_share_id uuid)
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
  select ns.share_id,
         n.title,
         n.content,
         n.color,
         n.updated_at
  from public.note_shares ns
  join public.notes n on n.id = ns.note_id and n.user_id = ns.user_id
  where ns.share_id = p_share_id
    and ns.revoked = false
  limit 1;
$$;

revoke all on function public.fetch_shared_note(uuid) from public;
grant execute on function public.fetch_shared_note(uuid) to anon, authenticated;

-- A share row may only point at a note owned by the same user.
-- (Without this, a user could create a share row for someone else's note id.)
drop policy if exists "Users can create their own note shares" on public.note_shares;
create policy "Users can create their own note shares" on public.note_shares
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.notes n where n.id = note_id and n.user_id = (select auth.uid()))
  );

drop policy if exists "Users can update their own note shares" on public.note_shares;
create policy "Users can update their own note shares" on public.note_shares
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.notes n where n.id = note_id and n.user_id = (select auth.uid()))
  );

-- Fixed search_path on the trigger helper too.
alter function public.handle_updated_at() set search_path = '';

commit;
