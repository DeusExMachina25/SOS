# Homeowner pilot: setup and daily routine

Decided by the owners on 2026-12-19:
- **Audience first:** homeowners (the Quote Check at `/quote-check`), not interior firms.
- **Order:** advertise first, then take paid sessions from the leads that come in.
- **Experts:** Shravani Reddy and Sudhamshu Reddy.
- **Business:** not registered yet; run as a partnership of Shravani Reddy and Sudhamshu Reddy.
- **Database:** the existing SOS Supabase project (not a new one).
- **Price:** Quote Check at ₹2,499 (set in `src/config/offers.ts`).

Do `docs/LAUNCH-SETUP.md` first (database, domain, Resend email). This file covers what's new for the pilot.

## 1. Apply the new migration
Migration `0024_leads_and_feedback.sql` adds lead fields (phone, city, budget, which ad) and post-session feedback.
In the Supabase SQL editor, run `supabase/deploy/all_migrations.sql` again (every migration is safe to re-run),
or run just the newer files in order: `0022_plans.sql`, `0023_email_log.sql`, `0024_leads_and_feedback.sql`
if the project predates them.

## 2. Mailboxes: one admin inbox and one per expert
Sending (sign-in links, booking emails, alerts) already goes through Resend. Resend can't *receive* mail, so the
team needs inboxes too. Pick one:

| Option | Cost | What you get |
|---|---|---|
| **Forwarding only** (Cloudflare Email Routing, or your domain registrar's forwarding) | Free | `admin@`, `shravani@`, `sudhamshu@your-domain` forward to your existing Gmail. Replies go out from Gmail unless you add "Send mail as" through Resend SMTP. Simplest for a pilot. |
| **Zoho Mail** | Free plan for a few users on a custom domain (check current limits on zoho.com/mail/pricing) | Real inboxes with their own login and app. |
| **Google Workspace** | Paid per user per month | Gmail on your domain. Most familiar, costs the most. |

Recommended for now: forwarding. Create these addresses:
- `admin@your-domain` → both of you. Set `ADMIN_EMAIL=admin@your-domain` in Vercel. New-lead alerts and the daily digest go here.
- `hello@your-domain` → both of you. Set `NEXT_PUBLIC_CONTACT_EMAIL=hello@your-domain` (shown on the site, used as reply-to).
- `shravani@your-domain` → Shravani's personal inbox.
- `sudhamshu@your-domain` → Sudhamshu's personal inbox.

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
| `NEXT_PUBLIC_WHATSAPP_NUMBER` | Support number, e.g. `919876543210`. Shows a WhatsApp link in the footer and on `/quote-check` |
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
experts are also the two partners this doesn't matter; once outside experts join, either switch them to Razorpay
(after KYC) or invoice them monthly for SOS's share (Admin → Payouts tracks what's owed).
