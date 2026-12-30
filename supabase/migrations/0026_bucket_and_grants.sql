-- One paste sets up storage and access, so a new project needs no script.
--
-- 1. The private `vault` bucket (scripts/setup-storage.mjs made it before).
--    Who can read and write its files is in 0003.
-- 2. Explicit table access. Older Supabase projects gave the API roles access
--    to every new table by default; newer ones may not. RLS still decides
--    which rows anyone sees.

begin;

insert into storage.buckets (id, name, public, file_size_limit)
values ('vault', 'vault', false, 52428800) -- private, 50 MB a file
on conflict (id) do update set public = false;

-- Server code only (invites, booking emails, payment records).
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;

-- The contact forms: visitors may send, admins may read and update (RLS in 0011 and 0024).
grant usage on schema public to anon, authenticated;
grant insert on public.inquiries to anon;
grant select, insert, update on public.inquiries to authenticated;

-- Feedback after a session (RLS in 0024).
grant select, insert on public.session_feedback to authenticated;

commit;
