"use client";

import React from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { isUpcoming, needsWrapUp } from "@/lib/data/sessionTiming";
import type { Session } from "@/lib/data/types";

/**
 * Shared pieces of the client and expert Sessions pages, in the Overview's
 * style: rounded cards (--dash-radius), square chips and buttons, Syne
 * titles, mono labels.
 */

export type SessionFilter = "upcoming" | "past" | "cancelled" | "all";

export const SESSION_FILTERS: { value: SessionFilter; label: string }[] = [
  { value: "upcoming", label: "Upcoming" },
  { value: "past", label: "Past" },
  { value: "cancelled", label: "Cancelled" },
  { value: "all", label: "All" },
];

/** Upcoming means scheduled and not over yet; past is everything that happened or should have. */
export function matchesFilter(s: Session, filter: SessionFilter, now = Date.now()) {
  if (filter === "all") return true;
  if (filter === "cancelled") return s.status === "cancelled";
  if (filter === "upcoming") return isUpcoming(s, now);
  return s.status !== "cancelled" && !isUpcoming(s, now);
}

/** Upcoming sessions soonest first, then past ones newest first. */
export function sortForList(list: Session[], now = Date.now()) {
  const up = list.filter((s) => isUpcoming(s, now)).sort((a, b) => (a.startsAt ?? "").localeCompare(b.startsAt ?? ""));
  const rest = list.filter((s) => !isUpcoming(s, now)).sort((a, b) => (b.startsAt ?? "").localeCompare(a.startsAt ?? ""));
  return [...up, ...rest];
}

export const dashButton =
  "inline-flex items-center justify-center gap-2 border border-[var(--border-strong)] bg-[var(--bg-base)] px-4 py-2.5 font-mono-sos text-[11px] tracking-[0.12em] text-[var(--text-primary)] transition-colors hover:border-[var(--color-primary)] disabled:opacity-50";

export const dashButtonFilled =
  "inline-flex items-center justify-center gap-2 border border-[var(--text-primary)] bg-[var(--text-primary)] px-4 py-2.5 font-mono-sos text-[11px] tracking-[0.12em] text-[var(--bg-base)] transition-opacity hover:opacity-90 disabled:opacity-50";

export function PageHeader({
  title,
  subtitle,
  query,
  onQuery,
  searchLabel,
  action,
}: {
  title: string;
  subtitle: string;
  query?: string;
  onQuery?: (q: string) => void;
  searchLabel?: string;
  action?: React.ReactNode;
}) {
  return (
    <header className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
      <div>
        {/* The big page title lives in the shared top bar; this is a section label for screen readers. */}
        <h2 className="sr-only">{title}</h2>
        <p className="font-mono-sos text-[11px] tracking-[0.12em] text-[var(--text-faint)]">{subtitle}</p>
      </div>
      <div className="flex w-full items-stretch gap-3 md:w-auto">
        {onQuery && (
          <label className="flex flex-1 items-center gap-2 border border-[var(--border-strong)] bg-[var(--bg-base)] px-3 md:w-64">
            <Search size={13} strokeWidth={1.75} className="text-[var(--text-faint)]" aria-hidden />
            <input
              type="search"
              value={query}
              onChange={(e) => onQuery(e.target.value)}
              placeholder="Search"
              aria-label={searchLabel}
              className="w-full bg-transparent py-2.5 font-inter text-[12px] text-[var(--text-primary)] placeholder:text-[var(--text-faint)] focus:outline-none"
            />
          </label>
        )}
        {action}
      </div>
    </header>
  );
}

export function FilterTabs({
  value,
  onChange,
  counts,
}: {
  value: SessionFilter;
  onChange: (f: SessionFilter) => void;
  counts: Record<SessionFilter, number>;
}) {
  return (
    <div role="tablist" aria-label="Filter sessions" className="flex flex-wrap gap-2">
      {SESSION_FILTERS.map((f) => (
        <button
          key={f.value}
          type="button"
          role="tab"
          aria-selected={value === f.value}
          onClick={() => onChange(f.value)}
          className={`border px-3 py-2 font-mono-sos text-[11px] tracking-[0.12em] transition-colors ${
            value === f.value
              ? "border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-base)]"
              : "border-[var(--border-strong)] bg-[var(--bg-base)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          }`}
        >
          {f.label} <span className="tabular-nums opacity-85">({counts[f.value]})</span>
        </button>
      ))}
    </div>
  );
}

export function filterCounts(list: Session[], now = Date.now()): Record<SessionFilter, number> {
  return {
    upcoming: list.filter((s) => matchesFilter(s, "upcoming", now)).length,
    past: list.filter((s) => matchesFilter(s, "past", now)).length,
    cancelled: list.filter((s) => matchesFilter(s, "cancelled", now)).length,
    all: list.length,
  };
}

/** The status chip in a card's corner. */
export function statusLabel(s: Session, viewer: "client" | "expert", now = Date.now()) {
  if (s.status === "cancelled") return "Cancelled";
  if (s.status === "completed") return "Completed";
  if (needsWrapUp(s, now)) return viewer === "expert" ? "Mark completed" : "Finished";
  if (s.startsAt && new Date(s.startsAt).getTime() <= now) return "In progress";
  if (s.paymentStatus === "unpaid") return viewer === "client" ? "Pay to unlock" : "Awaiting payment";
  return "Upcoming";
}

export function SessionCard({
  session,
  person,
  status,
  badge,
  actions,
  muted,
  children,
}: {
  session: Session;
  /** "with" line, e.g. the expert's or client's name */
  person: string;
  status: string;
  badge?: React.ReactNode;
  actions?: React.ReactNode;
  muted?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <article className={`dash-card flex flex-col p-5 sm:p-6 ${muted ? "bg-[var(--tint-plain)]" : "bg-[var(--tint-1)]"}`}>
      <div className="flex items-start justify-between gap-3">
        <p className="font-mono-sos text-[11px] tracking-[0.12em] text-[var(--text-muted)]">
          {session.date} • {session.time} • {session.duration}
        </p>
        <span className="shrink-0 border border-[var(--border-strong)] bg-[var(--bg-base)] px-2.5 py-1 font-mono-sos text-[11px] tracking-[0.12em] text-[var(--text-primary)]">
          {status}
        </span>
      </div>
      <h3 className="mt-4 font-display font-bold text-[19px] leading-[1.15] tracking-[-0.02em] text-[var(--text-primary)] sm:text-[21px]">{session.title}</h3>
      <p className="mt-1 font-inter text-sm text-[var(--text-muted)]">{person}</p>
      {badge && <div className="mt-4">{badge}</div>}
      {actions && <div className="mt-5 flex flex-wrap gap-2">{actions}</div>}
      {children}
    </article>
  );
}

export function CallLink({ session, label = "Join the call" }: { session: Session; label?: string }) {
  return (
    <Link
      href={`/dashboard/video-call?sessionId=${session.id}&sessionName=${encodeURIComponent(session.title)}`}
      className={dashButtonFilled}
    >
      {label}
    </Link>
  );
}
