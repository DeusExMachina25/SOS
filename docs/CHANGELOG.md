# Changelog

Newest first. One line per merged change. Add an entry with every PR.

| Date | PR | Change |
|---|---|---|
| 2026-12-30 | #22 | "Log out" button in Profile preferences (client, expert, admin; the only one on phones). The menu's sign-out icon now ends the session; before, it only opened the login page and left the person signed in. Handoff updated: the live database is set up |
| 2026-12-30 | sdzrdycl/project-thread-xjat01 | Release bundle: PRs 19, 20 and 21 together; migration 0026 makes the private vault bucket and grants table access explicitly, so a new Supabase project needs one paste; `supabase/deploy/draft_logins.sql` sets up the admin and first expert; db tests cover both |
| 2026-12-28 | sdzrdycl/project-thread-xjat01 | Dashboard (client, expert, admin) restyled to match the scroll-story site: violet glow, ruler and scan line, violet-tinted cards with one solid Ultra Violet lead card, larger and higher-contrast labels in both themes; layout, rounded cards and square chips unchanged. Pop-ups scroll on short screens; Vault picker no longer runs off a phone; initials replace the outside avatar image; the admin Experts page keeps the admin menu; dashboard type follows the owner's reference (sarvam.ai) with free fonts, Hedvig Letters Serif headings and Instrument Sans for the rest, in normal case instead of all-caps labels |
| 2026-12-28 | sdzrdycl/project-thread-vk2boe | Sketch: Home, Garden and Plot each keep their own plan, starting from that kind's example, instead of relabelling the flat; browsers holding the old mislabelled example get the right one back |
| 2026-12-28 | sdzrdycl/project-thread-34iitf | Floating "Chat on WhatsApp" button on public pages with a page-specific first message; shows once `NEXT_PUBLIC_WHATSAPP_NUMBER` is set; footer and Quote Check links share one `whatsappChatUrl()` helper |
| 2026-12-24 | (this PR) | SOS logo on the home opening cycles through 22 typefaces instead of 12 (ten new display faces, loaded as a few-kilobyte subset), each at its real weight, with random tilt, italics and outlines; no two letters share a face and none repeats its last; very wide faces shrink to fit |
| 2026-12-27 | sdzrdycl/project-thread-ox4ksf | Finish the dashboards: client brief at booking and an expert written follow-up per session (migration 0025, writes only through checked functions, db tests); Quote Check is a session type; sessions that ended without being marked done no longer show as "next" or count as upcoming or due; expert Overview flags sessions to wrap up; client Overview shows a new follow-up; Sessions pages rebuilt with Upcoming/Past/Cancelled/All filters in the Overview style; Chat, Vault, Availability, booking and payment pop-ups lose the old pill shapes; Book links open the booking form (`?book=1`) |
| 2026-12-24 | feat/two-needle-compass | New home compass: a dashed needle (yours) follows the pointer, a solid one (ours) holds steady, and they meet at north during "Why a Second Opinion"; share image updated; old unused compass removed |
| 2026-12-24 | feat/scroll-story-site | Home, Us and The Platter rebuilt as scroll stories (shared engine in `src/components/story`); payment is direct UPI only, with the held-payment route switched off and every page and legal text updated; articles published from `src/config/articles.ts`; share image; public pages survive missing Supabase keys; sketch tool and dashboard linked from the home story, menu and each other; contact forms keep working before migration 0024; old animation components, their styles and `@gsap/react` removed |
| 2026-12-19 | (this PR) | Homeowner pilot (Quote Check at ₹2,499, owner's pick): `/quote-check` ad landing page with utm tracking, server-side lead route with rate limit and admin alerts, daily admin digest, Admin → Leads, post-session feedback, migration 0024, DPDP grievance lines, lighter font loading, public smoke test, pilot setup and ad launch docs. Includes #10 to #13 |
| 2026-11-23 | (this PR) | Add `docs/HANDOFF.md` and this changelog; README migration range no longer hard-coded |
| 2026-11-09 | #9 | Home, Us and Platter built from reorderable blocks; floorplan sketch on home; sketcher at `/sketch` |
| 2026-11-09 | #8 | Plainer site copy |
| 2026-11-09 | #7 | CI on every PR, Sentry, Resend booking emails, repo cleanup, `docs/LAUNCH-SETUP.md` |
| 2026-10-28 | #5 | Production-readiness pass: payments hardening, admin console, expert invites |
| 2026-10-07 | #4 | Backend stage 1: marketplace core, RLS, bookings, vault, chat |
| 2026-08-13 | #1 | Combined home and Us pages |
