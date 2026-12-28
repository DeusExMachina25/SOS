"use client";

import { Check, Loader2 } from "lucide-react";
import Link from "next/link";
import { useState, useEffect } from "react";
import { getMySessions, getMyPayments, getMyPayoutRows, confirmUpiPaymentReceived, updateSessionStatus } from "@/lib/data/queries";
import PaymentBadgeChip from "@/components/dashboard/PaymentBadgeChip";
import SessionNotesPanel from "@/components/dashboard/SessionNotesPanel";
import {
  PageHeader,
  FilterTabs,
  SessionCard,
  CallLink,
  dashButton,
  filterCounts,
  matchesFilter,
  sortForList,
  statusLabel,
  type SessionFilter,
} from "@/components/dashboard/SessionCard";
import { paymentBadge, payoutProgressBySession, type PayoutProgress } from "@/lib/data/paymentBadge";
import { getSessionNotes, type SessionNotes } from "@/lib/data/sessionNotes";
import { isUpcoming, hasStarted } from "@/lib/data/sessionTiming";
import type { Session, Payment } from "@/lib/data/types";
import { useConfirm } from "@/components/ui/ConfirmDialog";

export default function ExpertSessionsPage() {
  const confirm = useConfirm();
  const [activeFilter, setActiveFilter] = useState<SessionFilter>("upcoming");
  const [sessions, setSessions] = useState<Session[]>([]);
  const [paymentsBySession, setPaymentsBySession] = useState<Map<string, Payment>>(new Map());
  const [payoutProgress, setPayoutProgress] = useState<Map<string, PayoutProgress>>(new Map());
  const [notes, setNotes] = useState<Map<string, SessionNotes>>(new Map());
  const [notesAvailable, setNotesAvailable] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [confirming, setConfirming] = useState<string | null>(null);
  const [completing, setCompleting] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  // Captured once so "has it started?" is stable across renders.
  const [now] = useState(() => Date.now());

  useEffect(() => {
    Promise.all([getMySessions(), getMyPayments()])
      .then(([sess, payments]) => {
        setSessions(sess);
        setPaymentsBySession(new Map(payments.map((p) => [p.sessionId, p])));
        if (!sess.some((s) => isUpcoming(s))) setActiveFilter("all");
        getSessionNotes(sess.map((s) => s.id))
          .then((r) => {
            setNotes(r.notes);
            setNotesAvailable(r.available);
          })
          .catch((err) => console.error("Failed to load session notes", err));
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load consultations"))
      .finally(() => setLoading(false));

    // Payout progress only refines the badge; if it can't load, the page still works.
    getMyPayoutRows()
      .then((rows) => setPayoutProgress(payoutProgressBySession(rows)))
      .catch((err) => console.error("Failed to load payout progress", err));
  }, []);

  const needle = query.trim().toLowerCase();
  const searched = sessions.filter((s) => !needle || `${s.title} ${s.expertName} ${s.clientName}`.toLowerCase().includes(needle));
  const filteredSessions = sortForList(searched.filter((s) => matchesFilter(s, activeFilter, now)), now);
  const isPaid = (s: Session) => s.paymentStatus !== "unpaid" && s.paymentStatus !== "refunded";
  const canJoin = (s: Session) => isUpcoming(s, now) && isPaid(s);
  // The database only lets a paid, started session be completed.
  const canComplete = (s: Session) => s.status === "scheduled" && isPaid(s) && hasStarted(s, now);

  const badgeFor = (session: Session) =>
    paymentBadge({ viewer: "expert", session, payment: paymentsBySession.get(session.id), payouts: payoutProgress.get(session.id) });

  const handleConfirmPayment = async (sessionId: string) => {
    setError("");
    setConfirming(sessionId);
    try {
      await confirmUpiPaymentReceived(sessionId);
      setPaymentsBySession((prev) => {
        const next = new Map(prev);
        const existing = next.get(sessionId);
        if (existing) next.set(sessionId, { ...existing, status: "paid" });
        return next;
      });
      setSessions((prev) => prev.map((s) => (s.id === sessionId ? { ...s, paymentStatus: "released" } : s)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to confirm payment");
    } finally {
      setConfirming(null);
    }
  };

  const handleComplete = async (session: Session) => {
    if (!(await confirm({ title: `Mark "${session.title}" as completed?`, message: "This can't be undone. You can still write or edit the follow-up afterwards.", action: "Complete", tone: "primary" }))) return;
    setError("");
    setCompleting(session.id);
    try {
      await updateSessionStatus(session.id, "completed");
      setSessions((prev) => prev.map((s) => (s.id === session.id ? { ...s, status: "completed" } : s)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not mark this consultation completed");
    } finally {
      setCompleting(null);
    }
  };

  return (
    <div className="flex w-full flex-col gap-8">
      <PageHeader
        title="Consultations"
        subtitle="Briefs before the call, your follow-up after it"
        query={query}
        onQuery={setQuery}
        searchLabel="Search consultations"
      />

      <FilterTabs value={activeFilter} onChange={setActiveFilter} counts={filterCounts(searched, now)} />

      {error && <p role="alert" className="font-mono-sos text-xs text-[var(--color-orange)]">{error}</p>}

      {loading ? (
        <p className="font-mono-sos text-xs text-[var(--text-muted)]">Loading consultations…</p>
      ) : filteredSessions.length === 0 ? (
        <p className="font-inter text-sm text-[var(--text-muted)]">
          {sessions.length === 0 ? "No consultations yet. Clients can book once your weekly hours are set." : "Nothing here."}
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filteredSessions.map((session) => {
            const payment = paymentsBySession.get(session.id);
            const awaitingConfirmation = payment?.method === "upi_direct" && payment?.status === "processing";

            return (
              <SessionCard
                key={session.id}
                session={session}
                person={`Client: ${session.clientName}`}
                status={statusLabel(session, "expert", now)}
                muted={!isUpcoming(session, now)}
                badge={<PaymentBadgeChip badge={badgeFor(session)} />}
                actions={
                  <>
                    {awaitingConfirmation && (
                      <button type="button" onClick={() => handleConfirmPayment(session.id)} disabled={confirming === session.id} className={dashButton}>
                        {confirming === session.id ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} />}
                        Confirm payment received
                      </button>
                    )}
                    {canJoin(session) && <CallLink session={session} label="Start the call" />}
                    {canComplete(session) && (
                      <button type="button" onClick={() => handleComplete(session)} disabled={completing === session.id} className={dashButton}>
                        {completing === session.id ? "Saving…" : "Mark completed"}
                      </button>
                    )}
                    <Link href="/dashboard/expert/vault" className={dashButton}>Files</Link>
                  </>
                }
              >
                {notesAvailable && (
                  <SessionNotesPanel
                    viewer="expert"
                    session={session}
                    notes={notes.get(session.id)}
                    onSaved={(n) => setNotes((prev) => new Map(prev).set(n.sessionId, n))}
                  />
                )}
              </SessionCard>
            );
          })}
        </div>
      )}
    </div>
  );
}
