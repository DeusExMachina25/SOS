# Homeowner pilot: setup and daily routine

Decided by the owners on 2026-12-19:
- **Audience first:** homeowners (the Quote Check at `/quote-check`), not interior firms.
- **Order:** advertise first, then take paid sessions from the leads that come in.
- **Experts:** Shravani Reddy and Sudhamshu Reddy.
- **Business:** not registered yet; run as a partnership of Shravani Reddy and Sudhamshu Reddy.
- **Database:** the existing SOS Supabase project (not a new one).
- **Price:** Quote Check at ₹2,499 (set in `src/config/offers.ts`).

Do `docs/LAUNCH-SETUP.md` first (database, domain, Resend email). This file covers what's new for the pilot.

## 1. Apply the new migrations
Migration `0024_leads_and_feedback.sql` adds lead fields (phone, city, budget, which ad) and post-session feedback.
Migration `0025_session_notes.sql` adds the client's brief and the expert's written follow-up on each session.
In the Supabase SQL editor, run `supabase/deploy/all_migrations.sql` again (every migration is safe to re-run),
or run just the newer files in order: `0022_plans.sql`, `0023_email_log.sql`, `0024_leads_and_feedback.sql`,
`0025_session_notes.sql` if the project predates them. Until 0025 runs, the dashboard simply hides the notes.
Migration `0026_bucket_and_grants.sql` makes the private file storage and spells out table access; run it on every project.

## 2. Mailboxes and a free support helpdesk
Sending (sign-in links, booking emails, alerts) goes through Resend, which can't *receive* mail. For receiving:

- **Cloudflare Email Routing** (free; the domain's DNS must be on Cloudflare): forwards `admin@`, `shravani@` and
  `sudhamshu@` to each person's Gmail.
- **Zoho Desk Free** (free for up to 3 agents, one support address, web form and help centre): `support@` becomes a
  shared ticket inbox both partners answer from. In Zoho Desk, add `support@your-domain` as the support email and
  follow its steps to forward that address into Desk (a Cloudflare routing rule pointing at the Desk address works).
- Freshdesk's free program is hidden and time-limited, so it isn't recommended.

Addresses and settings:
- `support@your-domain` → Zoho Desk. Set `NEXT_PUBLIC_CONTACT_EMAIL=support@your-domain`. It's shown on the site
  and is the reply-to on every booking email, so client replies become tickets.
- `admin@your-domain` → both partners' Gmail. Set `ADMIN_EMAIL=admin@your-domain` (new-lead alerts, daily digest).
- `shravani@your-domain`, `sudhamshu@your-domain` → personal Gmail; used for the expert logins.

## 3. Expert and admin logins
1. Sign in once on the site as yourself with `admin@your-domain`, then in the Supabase SQL editor:
   `update public.profiles set role = 'admin' where email = 'admin@your-domain';`
2. Dashboard → **Admin → Experts → Invite**: invite `shravani@your-domain` and `sudhamshu@your-domain`.
   Each opens the email, fills in the expert profile (title, bio, session rate, **UPI ID**) and submits.
3. Back in **Admin → Experts**, approve both. They then appear on Platter and can take bookings.
4. Set each expert's session rate to the quote-check price (₹2,499 unless you changed it in `src/config/offers.ts`).

Keep the admin account separate from the expert accounts: one person, two logins, so the admin console and the
expert dashboard don't mix.

## 4. Settings to add in Vercel
| Variable | Value |
|---|---|
| `ADMIN_EMAIL` | `admin@your-domain` |
| `NEXT_PUBLIC_WHATSAPP_NUMBER` | Support number, e.g. `919876543210`. Shows the floating "Chat on WhatsApp" button on public pages and WhatsApp links in the footer and on `/quote-check`. Empty hides them all. Redeploy after changing it (it is read at build time) |
| `NEXT_PUBLIC_LEGAL_NAME` | e.g. `SOS (Second Opinion Studios)` |
| `NEXT_PUBLIC_LEGAL_FORM` | `a partnership firm of Shravani Reddy and Sudhamshu Reddy` |
| `NEXT_PUBLIC_GRIEVANCE_OFFICER` | The partner who answers privacy complaints |
| `NEXT_PUBLIC_LEGAL_ADDRESS` | Business address (can be a home address for now) |

A written partnership deed (even unregistered) and a joint bank account are worth doing before money flows;
they make Razorpay KYC and a later GST registration easier. Ask a CA; this isn't legal advice.

## 5. Daily routine during the pilot
- **Morning:** read the daily digest email (new leads, UPI payments waiting more than a day).
- **Within a day of each lead:** call or WhatsApp them (the alert email has a one-tap WhatsApp link). Then set the
  lead to *Contacted* in **Admin → Leads**, and to *Booked* once they book. That's how the Leads page shows which ads pay.
- **After each session:** the client's Sessions page asks for a rating, a comment and permission to quote. Use the
  ones marked "may quote" on the site and in ads.

### First reply to a new lead (WhatsApp)
> Hi {name}, this is {Shravani/Sudhamshu} from SOS. Thanks for asking for a quote check. Could you send the quote
> (photo or PDF is fine) and tell me roughly when you need to decide? I'll suggest a time for a 45-minute call.
> It's ₹2,499, paid by UPI once we've fixed the time.

### After they agree a time
Ask them to sign up at `your-domain/login` with their email, book the agreed slot with the expert, and pay by UPI
from the booking. The expert confirms the payment in their dashboard; both get a confirmation email and a reminder
the day before.

## 6. Money: the UPI caveat
With direct UPI the client pays the expert's UPI ID, so SOS's share isn't collected automatically. While both
experts are also the two partners this doesn't matter; once outside experts join, agree SOS's
share with them in writing and invoice them monthly for it. Admin → Sessions lists every paid session to invoice from.
