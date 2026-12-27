-- Session notes for the homeowner Quote Check.
--
-- Two pieces of writing per session:
--   * client_brief    - written by the client when booking (or later, before
--                       the call): what they want checked, which quote, what
--                       worries them. The expert reads it before the call.
--   * expert_followup - written by the expert once the call has started or is
--                       done: the promised short list of questions to put back
--                       to the contractor, and anything else worth keeping.
--
-- The notes live in their own table, not as columns on sessions, because the
-- sessions update trigger guards price and payment fields and a participant's
-- own text should never go through that path.
--
-- Writes go only through set_session_brief() and set_session_followup(), which
-- check who is writing and when. Participants and admins can read. Idempotent.

create table if not exists public.session_notes (
  session_id          uuid primary key references public.sessions(id) on delete cascade,
  client_brief        text check (client_brief is null or char_length(client_brief) <= 4000),
  brief_updated_at    timestamptz,
  expert_followup     text check (expert_followup is null or char_length(expert_followup) <= 8000),
  followup_updated_at timestamptz
);

alter table public.session_notes enable row level security;

drop policy if exists "Participants and admins read session notes." on public.session_notes;
create policy "Participants and admins read session notes."
on public.session_notes for select to authenticated
using (
  private.is_admin()
  or exists (
    select 1 from public.sessions s
    where s.id = session_id
      and (select auth.uid()) in (s.client_id, s.expert_id)
  )
);

-- Read-only through the API; the two functions below are the only writers.
revoke all on public.session_notes from anon, authenticated;
grant select on public.session_notes to authenticated;

-- The client's brief. Only the session's client, only while it is still
-- scheduled and has not started. An empty brief clears it.
create or replace function public.set_session_brief(p_session_id uuid, p_brief text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_me    uuid := (select auth.uid());
  v_text  text := nullif(btrim(coalesce(p_brief, '')), '');
  v_ok    boolean;
begin
  if v_me is null then
    raise exception 'Sign in to write a brief';
  end if;

  select exists (
    select 1 from public.sessions s
     where s.id = p_session_id
       and s.client_id = v_me
       and s.status::text = 'scheduled'
       and (s.starts_at is null or s.starts_at > now())
  ) into v_ok;
  if not v_ok then
    raise exception 'You can only change the brief of your own session before it starts';
  end if;

  if v_text is not null and char_length(v_text) > 4000 then
    raise exception 'Keep the brief under 4000 characters';
  end if;

  insert into public.session_notes (session_id, client_brief, brief_updated_at)
  values (p_session_id, v_text, now())
  on conflict (session_id) do update
     set client_brief = excluded.client_brief,
         brief_updated_at = excluded.brief_updated_at;
end $$;

-- The expert's written follow-up. Only the session's expert, only once the
-- session has started (or been marked completed), never on a cancelled one.
create or replace function public.set_session_followup(p_session_id uuid, p_followup text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_me    uuid := (select auth.uid());
  v_text  text := nullif(btrim(coalesce(p_followup, '')), '');
  v_ok    boolean;
begin
  if v_me is null then
    raise exception 'Sign in to write a follow-up';
  end if;

  select exists (
    select 1 from public.sessions s
     where s.id = p_session_id
       and s.expert_id = v_me
       and s.status::text <> 'cancelled'
       and (s.status::text = 'completed' or s.starts_at <= now())
  ) into v_ok;
  if not v_ok then
    raise exception 'You can only write the follow-up for your own session once it has started';
  end if;

  if v_text is not null and char_length(v_text) > 8000 then
    raise exception 'Keep the follow-up under 8000 characters';
  end if;

  insert into public.session_notes (session_id, expert_followup, followup_updated_at)
  values (p_session_id, v_text, now())
  on conflict (session_id) do update
     set expert_followup = excluded.expert_followup,
         followup_updated_at = excluded.followup_updated_at;
end $$;

revoke all on function public.set_session_brief(uuid, text) from public, anon;
revoke all on function public.set_session_followup(uuid, text) from public, anon;
grant execute on function public.set_session_brief(uuid, text) to authenticated;
grant execute on function public.set_session_followup(uuid, text) to authenticated;
