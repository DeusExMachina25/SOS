-- Gives two accounts their roles for the working draft. Safe to run again.
--
-- First, in Supabase: Authentication -> Users -> Add user -> Create new user,
-- once for each person, with a password and "Auto confirm user" ticked.
-- Then put the same two emails below and run this file in the SQL editor.

do $$
declare
  admin_email  text := 'ADMIN_EMAIL_HERE';
  expert_email text := 'EXPERT_EMAIL_HERE';
  expert_name  text := 'Shravani Reddy';
  admin_id  uuid;
  expert_id uuid;
begin
  select id into admin_id  from auth.users where lower(email) = lower(trim(admin_email));
  select id into expert_id from auth.users where lower(email) = lower(trim(expert_email));
  if admin_id is null then
    raise exception 'No user with the admin email. Add it under Authentication -> Users first.';
  end if;
  if expert_id is null then
    raise exception 'No user with the expert email. Add it under Authentication -> Users first.';
  end if;
  if admin_id = expert_id then
    raise exception 'Use two different emails: one person can be admin or expert, not both.';
  end if;

  insert into public.profiles (id, email, role) values (admin_id, admin_email, 'admin')
    on conflict (id) do update set role = 'admin';
  insert into public.profiles (id, email, full_name, role) values (expert_id, expert_email, expert_name, 'expert')
    on conflict (id) do update set role = 'expert', full_name = excluded.full_name;

  -- Same placeholder the admin invite makes. She fills in her profile, then the admin approves it.
  insert into public.expert_profiles (profile_id, professional_title, session_rate_inr, status, invited_by)
  values (expert_id, '', 1, 'invited', admin_id)
  on conflict (profile_id) do nothing;
end $$;

-- What you should see: one admin row, one expert row, and vault_ready = true.
select p.role, p.full_name, e.status as expert_status,
       exists (select 1 from storage.buckets where id = 'vault' and not public) as vault_ready
from public.profiles p
left join public.expert_profiles e on e.profile_id = p.id
where p.role in ('admin', 'expert')
order by p.role;
