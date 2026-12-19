-- Pilot weak spots: ad leads and post-session feedback.
--
-- 1. inquiries become "leads". The homeowner quote-check page (the page ads
--    point at) asks for a phone number, city, project stage and budget, and
--    remembers which ad brought the visitor (utm_* tags). Admins can move a
--    lead through new -> contacted -> booked -> closed and keep a note.
-- 2. session_feedback: after a session the client rates it, leaves a comment
--    and says whether we may quote them (testimonials for marketing).
--
-- Idempotent; safe to re-run.

-- --- 1. Leads ------------------------------------------------------------------
alter table public.inquiries add column if not exists phone         text;
alter table public.inquiries add column if not exists city          text;
alter table public.inquiries add column if not exists project_stage text;
alter table public.inquiries add column if not exists budget_band   text;
alter table public.inquiries add column if not exists lives_abroad  boolean not null default false;
alter table public.inquiries add column if not exists utm_source    text;
alter table public.inquiries add column if not exists utm_medium    text;
alter table public.inquiries add column if not exists utm_campaign  text;
alter table public.inquiries add column if not exists utm_content   text;
alter table public.inquiries add column if not exists utm_term      text;
alter table public.inquiries add column if not exists referrer      text;
alter table public.inquiries add column if not exists status        text not null default 'new';
alter table public.inquiries add column if not exists admin_note    text;

do $$ begin
  alter table public.inquiries add constraint inquiries_status_check
    check (status in ('new', 'contacted', 'booked', 'closed'));
exception when duplicate_object then null; end $$;

do $$ begin
  alter table public.inquiries add constraint inquiries_source_check
    check (source in ('platter', 'us', 'quote_check'));
exception when duplicate_object then null; end $$;

-- Every free-text column is bounded so the open insert can't be used to store
-- large blobs.
do $$ begin
  alter table public.inquiries add constraint inquiries_lead_lengths_check check (
        (phone         is null or char_length(phone)         <= 30)
    and (city          is null or char_length(city)          <= 120)
    and (project_stage is null or char_length(project_stage) <= 60)
    and (budget_band   is null or char_length(budget_band)   <= 60)
    and (utm_source    is null or char_length(utm_source)    <= 120)
    and (utm_medium    is null or char_length(utm_medium)    <= 120)
    and (utm_campaign  is null or char_length(utm_campaign)  <= 200)
    and (utm_content   is null or char_length(utm_content)   <= 200)
    and (utm_term      is null or char_length(utm_term)      <= 200)
    and (referrer      is null or char_length(referrer)      <= 500)
    and (admin_note    is null or char_length(admin_note)    <= 2000)
  );
exception when duplicate_object then null; end $$;

-- A visitor submits a lead, but can't pre-set the admin's pipeline fields.
drop policy if exists "Anyone can submit an inquiry." on public.inquiries;
create policy "Anyone can submit an inquiry."
on public.inquiries for insert
with check (status = 'new' and admin_note is null);

drop policy if exists "Admins can update inquiries." on public.inquiries;
create policy "Admins can update inquiries."
on public.inquiries for update
using (private.is_admin())
with check (private.is_admin());

create index if not exists inquiries_status_idx on public.inquiries (status, created_at desc);

-- --- 2. Session feedback -------------------------------------------------------
create table if not exists public.session_feedback (
  session_id uuid primary key references public.sessions(id) on delete cascade,
  client_id  uuid not null references public.profiles(id) on delete cascade,
  rating     smallint not null check (rating between 1 and 5),
  comment    text check (comment is null or char_length(comment) <= 2000),
  may_quote  boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.session_feedback enable row level security;

-- Only the session's own client, only once the session is over (completed, or
-- its end time has passed), and only once (the primary key).
drop policy if exists "Clients leave feedback on their finished sessions." on public.session_feedback;
create policy "Clients leave feedback on their finished sessions."
on public.session_feedback for insert to authenticated
with check (
  client_id = (select auth.uid())
  and exists (
    select 1 from public.sessions s
    where s.id = session_id
      and s.client_id = (select auth.uid())
      and s.status <> 'cancelled'
      and (s.status = 'completed' or s.ends_at < now())
  )
);

-- The client, the session's expert and admins can read it. Nobody edits it.
drop policy if exists "Participants and admins read feedback." on public.session_feedback;
create policy "Participants and admins read feedback."
on public.session_feedback for select to authenticated
using (
  client_id = (select auth.uid())
  or private.is_admin()
  or exists (
    select 1 from public.sessions s
    where s.id = session_id and s.expert_id = (select auth.uid())
  )
);

revoke all on public.session_feedback from anon;
revoke update, delete on public.session_feedback from authenticated;
