# Handoff

Read this first if you are picking up SOS work (human or agent). Update it after every big change.

_Last updated: 2026-12-19_

## What SOS is
An expert second-opinion marketplace for home design: clients book paid video sessions with independent
architects and designers, share files in a vault, chat, and sketch floor plans at `/sketch`.
Stack: Next.js 16 (App Router, `src/proxy.ts` instead of middleware), Supabase (Postgres + RLS, Auth, Storage,
Realtime), LiveKit video, Razorpay and direct UPI payments, Resend email, Sentry. Hosted on Vercel.

## Where things are
| Path | What |
|---|---|
| `src/app/` | Pages and API routes (`api/payments`, `api/livekit-token`, `api/admin`) |
| `src/proxy.ts` | Session refresh and role routing (the real gate is RLS in Postgres) |
| `src/lib/` | Payments, email, data queries, the floor-plan engine (`lib/plan`) |
| `src/config/` | Page layouts and home story order (block codes) |
| `supabase/migrations/` | Ordered, idempotent SQL; `supabase/deploy/all_migrations.sql` is the combined file CI checks |
| `docs/LAUNCH-SETUP.md` | Dashboard steps only the owner can do (domain, email, keys) |
| `docs/QA-CHECKLIST.md` | Manual and automated checks before launch |
| `docs/PILOT-SETUP.md` | Homeowner pilot: mailboxes, expert/admin logins, new env vars, daily routine |
| `docs/marketing/ad-launch-kit.md` | Ad links with utm tags, audiences, messages, budget, what to measure |
| `src/config/offers.ts` | Quote Check price, length and what's included (one place) |

## Current state (2026-12-19)
Owner decisions (2026-12-19): homeowners first (Quote Check), advertise before taking paid sessions, pilot experts
Shravani Reddy and Sudhamshu Reddy, business run as an unregistered partnership of the two, reuse the existing SOS
Supabase project (it isn't on the Supabase account the Claude connector sees, so migrations must be run by the owner
or the connector pointed at that org).

Branch `claude/project-thread-q1p8c5` (PR "Finish pilot weak spots for homeowners") stacks the four open PRs
#10, #11, #12, #13 and adds:
- `/quote-check` landing page for ads, with a lead form that records utm tags (`src/components/leads/QuoteCheckForm.tsx`)
- `POST /api/inquiries`: validation (`src/lib/leads.ts`), per-instance rate limit, instant admin alert email
- Daily cron now also sends an admin digest: new leads and UPI payments unconfirmed for a day (`src/lib/email/adminDigest.ts`)
- Admin → Leads page: status (new/contacted/booked/closed), notes, leads per campaign
- Post-session feedback with testimonial permission on the client Sessions page
- Migration 0024: lead columns, `session_feedback` table, RLS, db tests
- Privacy: lead/ad-tag data, consent withdrawal, grievance officer; Terms: legal form; footer WhatsApp link
- Only the fonts the site's CSS uses load on every page; the home logo loads its extra fonts itself
- `e2e/public-smoke.spec.ts` (runs against any URL with `PLAYWRIGHT_BASE_URL`)

Merging that PR merges #10 to #13 too; close those after. #6 is still superseded.

## Next steps
1. Owner: `docs/LAUNCH-SETUP.md` (domain, Resend, Vercel env) then `docs/PILOT-SETUP.md` (mailboxes, logins, new env vars, run migrations to 0024).
2. Owner: start free channels and a small paid test per `docs/marketing/ad-launch-kit.md`.
3. Razorpay KYC in parallel; until then payment is direct UPI.
4. Later: invoices, Razorpay Route split, rate limiting at the edge (Vercel firewall) if spam appears.

## Habits
- Work on a branch, open a PR, let CI go green, then merge. Never push straight to `main`.
- After adding a migration, run `node scripts/build-all-migrations.mjs` and commit the combined file.
- Log every merged change in `docs/CHANGELOG.md`.
