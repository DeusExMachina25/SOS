import { describe, it, expect } from "vitest";
import { endMs, isUpcoming, hasStarted, needsWrapUp, upcomingSorted } from "@/lib/data/sessionTiming";
import { canEditBrief, canWriteFollowup, isMissingTable } from "@/lib/data/sessionNotes";
import { matchesFilter, sortForList, statusLabel, filterCounts } from "@/components/dashboard/SessionCard";
import type { Session } from "@/lib/data/types";

const NOW = Date.parse("2026-12-27T10:00:00Z");
const h = 3600e3;

function session(over: Partial<Session> = {}): Session {
  const startsAt = over.startsAt === undefined ? new Date(NOW + 24 * h).toISOString() : over.startsAt;
  return {
    id: Math.random().toString(36).slice(2),
    title: "Quote Check",
    clientId: "c",
    expertId: "e",
    clientName: "Asha",
    expertName: "Shravani",
    date: "Dec 28, 2026",
    time: "3:30 PM",
    startsAt,
    endsAt: startsAt ? new Date(Date.parse(startsAt) + h).toISOString() : null,
    status: "scheduled",
    durationMinutes: 60,
    duration: "60 min",
    amountInr: 2499,
    paymentStatus: "released",
    ...over,
  };
}

describe("session timing", () => {
  it("treats a scheduled session that already ended as not upcoming", () => {
    const past = session({ startsAt: new Date(NOW - 48 * h).toISOString() });
    expect(isUpcoming(past, NOW)).toBe(false);
    expect(needsWrapUp(past, NOW)).toBe(true);
  });

  it("keeps a session in progress upcoming until it ends", () => {
    const live = session({ startsAt: new Date(NOW - 0.5 * h).toISOString() });
    expect(isUpcoming(live, NOW)).toBe(true);
    expect(hasStarted(live, NOW)).toBe(true);
    expect(needsWrapUp(live, NOW)).toBe(false);
  });

  it("falls back to start + duration when there is no end time", () => {
    const s = session({ startsAt: new Date(NOW - 2 * h).toISOString(), endsAt: null, durationMinutes: 180 });
    expect(endMs(s)).toBe(NOW + h);
    expect(isUpcoming(s, NOW)).toBe(true);
  });

  it("never counts completed or cancelled sessions as upcoming", () => {
    expect(isUpcoming(session({ status: "completed" }), NOW)).toBe(false);
    expect(isUpcoming(session({ status: "cancelled" }), NOW)).toBe(false);
    expect(hasStarted(session({ status: "cancelled", startsAt: new Date(NOW - h).toISOString() }), NOW)).toBe(false);
  });

  it("sorts upcoming sessions soonest first", () => {
    const later = session({ startsAt: new Date(NOW + 72 * h).toISOString(), title: "later" });
    const sooner = session({ startsAt: new Date(NOW + 2 * h).toISOString(), title: "sooner" });
    const gone = session({ startsAt: new Date(NOW - 72 * h).toISOString(), title: "gone" });
    expect(upcomingSorted([later, gone, sooner], NOW).map((s) => s.title)).toEqual(["sooner", "later"]);
  });
});

describe("session notes rules", () => {
  it("lets the client edit the brief only before the session starts", () => {
    expect(canEditBrief(session(), NOW)).toBe(true);
    expect(canEditBrief(session({ startsAt: new Date(NOW - 60000).toISOString() }), NOW)).toBe(false);
    expect(canEditBrief(session({ status: "cancelled" }), NOW)).toBe(false);
  });

  it("lets the expert write the follow-up once the session has started", () => {
    expect(canWriteFollowup(session(), NOW)).toBe(false);
    expect(canWriteFollowup(session({ startsAt: new Date(NOW - 60000).toISOString() }), NOW)).toBe(true);
    expect(canWriteFollowup(session({ status: "completed" }), NOW)).toBe(true);
    expect(canWriteFollowup(session({ status: "cancelled", startsAt: new Date(NOW - h).toISOString() }), NOW)).toBe(false);
  });

  it("recognises a database that hasn't run migration 0025", () => {
    expect(isMissingTable({ code: "PGRST205", message: "Could not find the table 'public.session_notes' in the schema cache" })).toBe(true);
    expect(isMissingTable({ code: "42P01" })).toBe(true);
    expect(isMissingTable({ code: "42501", message: "permission denied for table session_notes" })).toBe(false);
  });
});

describe("sessions list filters", () => {
  const upcoming = session({ title: "up" });
  const overdue = session({ title: "overdue", startsAt: new Date(NOW - 30 * h).toISOString() });
  const done = session({ title: "done", status: "completed", startsAt: new Date(NOW - 10 * h).toISOString() });
  const cancelled = session({ title: "cancelled", status: "cancelled", startsAt: new Date(NOW - 50 * h).toISOString() });
  const all = [cancelled, done, overdue, upcoming];

  it("puts an overdue scheduled session under Past, not Upcoming", () => {
    expect(matchesFilter(overdue, "upcoming", NOW)).toBe(false);
    expect(matchesFilter(overdue, "past", NOW)).toBe(true);
    expect(filterCounts(all, NOW)).toEqual({ upcoming: 1, past: 2, cancelled: 1, all: 4 });
  });

  it("lists upcoming first, then the most recent past", () => {
    expect(sortForList(all, NOW).map((s) => s.title)).toEqual(["up", "done", "overdue", "cancelled"]);
  });

  it("asks the expert to mark an overdue session completed", () => {
    expect(statusLabel(overdue, "expert", NOW)).toBe("Mark completed");
    expect(statusLabel(overdue, "client", NOW)).toBe("Finished");
    expect(statusLabel(session({ paymentStatus: "unpaid" }), "client", NOW)).toBe("Pay to unlock");
  });
});
