# Handoff

Read this first if you are picking up SOS work (human or agent). Update it after every big change.

_Last updated: 2026-12-30_

## What SOS is
An expert second-opinion marketplace for home design: clients book paid video sessions with independent
architects and designers, share files in a vault, chat, and sketch floor plans at `/sketch`.
Stack: Next.js 16 (App Router, `src/proxy.ts` instead of middleware), Supabase (Postgres + RLS, Auth, Storage,
Realtime), LiveKit video, direct UPI payments (Razorpay is in the code but off), Resend email, Sentry. Hosted on Vercel.

## Where things are
| Path | What |
|---|---|
| `src/app/` | Pages and API routes (`api/payments`, `api/livekit-token`, `api/admin`) |
| `src/proxy.ts` | Session refresh and role routing (the real gate is RLS in Postgres) |
| `src/lib/` | Payments, email, data queries, the floor-plan engine (`lib/plan`) |
| `src/config/` | Page layouts, home story timings, articles, session steps, payments switch |
| `src/components/story/` | Scroll engine, styles and wrapper for the Home, Us and Platter stories |
| `src/app/dashboard/dashboard.css` | The dashboard's look: colours, glow, ruler, pop-ups. Scoped to `.dash` |
| `src/config/articles.ts` | Editorial articles. An article goes live when it has a `date` and a `body` |
| `src/config/payments.ts` | Payments are direct UPI; the Razorpay route is off here |
| `supabase/migrations/` | Ordered, idempotent SQL; `supabase/deploy/all_migrations.sql` is the combined file CI checks |
| `docs/LAUNCH-SETUP.md` | Dashboard steps only the owner can do (domain, email, keys) |
| `docs/QA-CHECKLIST.md` | Manual and automated checks before launch |
| `docs/PILOT-SETUP.md` | Homeowner pilot: mailboxes, expert/admin logins, new env vars, daily routine |
| `docs/marketing/ad-launch-kit.md` | Ad links with utm tags, audiences, messages, budget, what to measure |
| `src/config/offers.ts` | Quote Check price, length and what's included (one place) |

## Release bundle (2026-12-30)
PR 20 now carries PRs 19 (sketch), 20 (dashboard look) and 21 (WhatsApp button), so one merge ships all three. It adds
migration 0026 (vault bucket and explicit table access) and `supabase/deploy/draft_logins.sql` (admin + first expert).
Merged and live on 2026-12-30.

## Live setup (2026-12-30)
- **Database:** resumed, migrations 0000 to 0026 applied and compared with the repo. The admin and first expert logins
  exist; the expert still has to complete a profile, be approved in Admin, and add hours before anyone can book.
- **Video:** built, but off until `NEXT_PUBLIC_LIVEKIT_URL`, `LIVEKIT_API_KEY` and `LIVEKIT_API_SECRET` are in the Vercel
  project `sos` (Production), followed by a redeploy.
- **Address:** https://sos-xi-eight.vercel.app. The owner wants `sopinions.app`; it was not registered yet. Every new
  address also needs `https://<address>/auth/accept` in Supabase's Redirect URLs.
- **Email:** nothing is set up yet, so new clients can't get a sign-in link (Supabase's own sender only reaches its team).
  The plan is a Gmail account now, Resend once there is a domain: `docs/LAUNCH-SETUP.md`, section 3.
  `src/lib/email/send.ts` uses Resend when it is set, otherwise the mailbox in `SMTP_USER` / `SMTP_PASSWORD`.
- **Phone sign-in:** hidden until an SMS provider exists (`NEXT_PUBLIC_PHONE_SIGNIN=true` shows it).
- **Not tested live yet:** a real booking, chat, a vault upload and a call.

## Logging out
`src/components/dashboard/SignOutButton.tsx` is the only way out of the dashboard: in Profile preferences on every screen
size, and as the icon at the foot of the desktop menu. It ends the session on this device only.

## Current state (2026-12-28): dashboard matches the site
Branch `sdzrdycl/project-thread-xjat01`, styling only (no database or payment change):
- `src/app/dashboard/dashboard.css` re-points the shared colour tokens inside `.dash`, using the values in
  `src/components/story/story.css`. Change dashboard colours there; the public pages and `/sketch` don't read it.
- Type follows the owner's reference, sarvam.ai (2026-12-29). Its fonts (Season Mix, Matter) are commercial, so the
  dashboard uses the closest free ones: Hedvig Letters Serif (`font-display`) for page, section and pop-up headings,
  Instrument Sans for everything else, with `dash-title` for card titles and figures. Normal case, no all-caps labels.
  If the owner buys licences, swap the names in `dashboard.css` and `DASH_FONTS` in `dashboard/layout.tsx`.
  Tried and replaced: Syne/Bodoni/Space Mono, then Geist alone. The public pages keep their own fonts.
- Kept from the owner's earlier picks: the layout, rounded cards, square chips.
- `tone="feature"` is the solid Ultra Violet card. Use it once per page, for what needs the person first.
- The role in the dashboard shell comes from `dashboardRole(pathname)`. Don't go back to `includes("/expert")`:
  it matched `/dashboard/admin/experts` and showed admins the expert menu.

## Latest fix (2026-12-28): sketch keeps one plan per kind
Branch `sdzrdycl/project-thread-vk2boe`. Picking Garden or Plot on `/sketch` used to relabel the open plan, so the
two-room flat stayed on screen. Now Home, Garden and Plot each keep their own sketch: the first visit shows that kind's
example (`src/lib/plan/examples.ts`), edits are kept per kind in memory and in this browser (`sos.plan.draft.<kind>`,
plus `sos.plan.draft` for the one open last), and undo stays within a kind. A stored draft that is still an untouched
example (`isUntouchedExample` in `src/lib/plan/storage.ts`) is redrawn for its own kind, which repairs browsers that
saved the old mislabelled flat. Opening a saved plan of another kind parks the current sketch.

## WhatsApp chat button (2026-12-28)
- `src/components/layout/WhatsAppButton.tsx`, mounted in `SiteChrome`: floating "Chat on WhatsApp" on public pages
  (icon only on phones), with a first message that depends on the page. Off on `/dashboard`, `/sketch`, `/login`, `/auth`.
- The number is the existing `NEXT_PUBLIC_WHATSAPP_NUMBER` (digits with country code). Empty means no button and no
  footer or Quote Check WhatsApp links. All WhatsApp links go through `whatsappChatUrl()` in `src/lib/site.ts`.
- Not done: sending messages from SOS (booking confirmations, reminders). That needs the WhatsApp Business API or a
  gateway such as WavePost on its own server; a normal number used for automated sending can be banned.

## Earlier state (2026-12-27): dashboards finished
Branch `sdzrdycl/project-thread-ox4ksf`:
- **Session notes** (`0025_session_notes.sql`, `src/lib/data/sessionNotes.ts`, `SessionNotesPanel.tsx`). The client
  writes a brief (at booking, or on Sessions until the call starts); the expert writes the follow-up (the Quote Check's
  "written list of questions") once the call has started. Writes go only through `set_session_brief` /
  `set_session_followup`, which check who and when. If the table is missing the pages hide the notes, so the code is
  safe to deploy before the owner runs 0025.
- **"Upcoming" now looks at the clock** (`src/lib/data/sessionTiming.ts`). A session stays `scheduled` until the expert
  marks it done, so status alone isn't enough. Use `isUpcoming` / `upcomingSorted` / `needsWrapUp`, never
  `status === "scheduled"`, when you mean "still ahead".
- Sessions pages share `src/components/dashboard/SessionCard.tsx` (header, filter tabs, card, buttons). The look rule:
  rounded cards (`dash-card`), square buttons, chips and inputs. Avatars stay round.
- Not done: experts can't cancel or reschedule (a paid cancel needs an admin refund), no email when a follow-up is
  posted, and Quote Check is booked as 60 minutes (slots are hourly) although the offer says 45.

## Earlier state (2026-12-24)
Branch `feat/scroll-story-site` stacks on the pilot branch below (PR #14) and adds:
- Home, Us and The Platter rebuilt as scroll stories, from the mockups the owner approved.
- **Direct payment only** (owner decision, 2026-12-23): no escrow, no money held by SOS. Pay screen, booking summary, Terms, Privacy, Refunds and docs all say so, and the server refuses Razorpay orders. `src/__tests__/directPayment.test.tsx` guards it.
- Editorial articles system. The owner will supply the real articles; until then the three cards read "Coming soon" with no link.
- Public pages stay up on a deployment that has no Supabase keys.
- A share image (`src/app/opengraph-image.jpg`).
- Sketch and the dashboard joined to the site: the home story's session beat links to `/sketch`, the dashboard rail and client Overview link to it, and the menu shows Dashboard instead of Login when a sign-in cookie is present (a label only; `src/proxy.ts` and RLS do the real checks).
- Contact forms survive a database without migration 0024: the extra answers go into the message (`basicLead` in `src/lib/leads.ts`). Admin → Leads, feedback and booking emails still need 0023 and 0024.

### How the scroll stories work
A tall `.stage` holds a `.pin` that sticks to the screen. `drive(stage, render)` in `src/components/story/engine.ts` calls
`render` each frame with the progress `p` (0 to 1), and `render` moves elements directly, so React doesn't re-render on
scroll. `beatOf` splits `p` into beats; `captions` shows one caption at a time. Rules worth keeping:
- Never put `overflow: hidden` on a parent of a `.stage`: it stops the pin sticking. Use `overflow: clip`.
- Every effect returns its clean-up. Captions stay in the page for screen readers; tabbing to a hidden link scrolls to it.
- Reduced motion gets cuts and fades instead of flights and spins. Check it after any change.
- Styles live under `.story` in `story.css`. The narrow layout starts at 820px, the same number as `NARROW` in the engine.
- The morphing letters (the SOS logo, ACT, ANGLE) pick from `FACES` in `engine.ts`: 22 typefaces, each with the weight it
  really has. The ten newer ones load from `EXTRA_FONTS` in `StoryPage.tsx`, cut to the letters S O A C T N G L E, so a new
  morphing word needs its letters added to that `text=` list. The logo also tilts, italicises and outlines letters
  (`flair`). A very wide face gets a `fit` below 1 so it doesn't touch its neighbour; check new faces on a phone.

**The home compass** has two needles, `yours` and `ours`, in `HomeDrawing.tsx`. `HomeStory.tsx` turns them: apart until the
"why" beat, then closing with the scroll (`asked`, 0 to 1). `STEADY` is where the expert's needle rests.

**Adding a field to the platter:** add it to `experts/fields.ts` (with a colour token in `story.css`), draw its model in
`platter/platterDrawing.ts`, make `.serve` about 140svh taller, and give its experts that `field` in `expertsData.ts`. An
expert from the database whose name isn't in that file lands under Architecture, because the database has no field column yet.

## Earlier state (2026-12-19)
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
1. Owner: `docs/LAUNCH-SETUP.md` (domain, Resend, Vercel env) then `docs/PILOT-SETUP.md` (mailboxes, logins, new env vars, run migrations to 0026). Set `NEXT_PUBLIC_WHATSAPP_NUMBER` in Vercel to turn on the WhatsApp button.
2. Owner: start free channels and a small paid test per `docs/marketing/ad-launch-kit.md`.
3. Owner: send the real articles, expert photos, and confirm every expert has a UPI ID.
4. Next code: email the client when the follow-up is posted; reschedule for both sides; 45-minute Quote Check slots.
5. Later: a `field` column on experts, invoices for SOS's share, rate limiting at the edge (Vercel firewall) if spam appears.

## Habits
- Work on a branch, open a PR, let CI go green, then merge. Never push straight to `main`.
- After adding a migration, run `node scripts/build-all-migrations.mjs` and commit the combined file.
- Log every merged change in `docs/CHANGELOG.md`.
