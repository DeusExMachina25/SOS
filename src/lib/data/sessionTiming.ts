/**
 * When is a session "upcoming"? Pure helpers, unit-tested in
 * src/__tests__/sessionTiming.test.ts.
 *
 * A session stays "scheduled" in the database until the expert marks it
 * completed, so status alone can't tell a session next week from one that
 * ended yesterday. These look at the clock too.
 */
import type { Session } from "./types";

type Timed = Pick<Session, "status" | "startsAt" | "endsAt" | "durationMinutes">;

/** When the session ends, in ms, or null when we can't tell. */
export function endMs(s: Timed): number | null {
  if (s.endsAt) {
    const t = new Date(s.endsAt).getTime();
    if (!Number.isNaN(t)) return t;
  }
  if (s.startsAt) {
    const t = new Date(s.startsAt).getTime();
    if (!Number.isNaN(t)) return t + (s.durationMinutes || 60) * 60000;
  }
  return null;
}

/** Scheduled and not over yet. A session with no time at all counts as upcoming. */
export function isUpcoming(s: Timed, now = Date.now()): boolean {
  if (s.status !== "scheduled") return false;
  const end = endMs(s);
  return end === null || end > now;
}

/** Has started (or been completed) and wasn't cancelled. */
export function hasStarted(s: Pick<Session, "status" | "startsAt">, now = Date.now()): boolean {
  if (s.status === "cancelled") return false;
  if (s.status === "completed") return true;
  return !!s.startsAt && new Date(s.startsAt).getTime() <= now;
}

/** Still "scheduled" although its end time has passed: the expert should wrap it up. */
export function needsWrapUp(s: Timed, now = Date.now()): boolean {
  if (s.status !== "scheduled") return false;
  const end = endMs(s);
  return end !== null && end <= now;
}

/** Upcoming sessions, soonest first. */
export function upcomingSorted<T extends Timed>(list: T[], now = Date.now()): T[] {
  return list
    .filter((s) => isUpcoming(s, now))
    .sort((a, b) => (a.startsAt ?? "").localeCompare(b.startsAt ?? ""));
}
