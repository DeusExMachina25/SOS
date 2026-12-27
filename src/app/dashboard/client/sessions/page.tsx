"use client";

import { Video, CreditCard } from "lucide-react";
import Link from "next/link";
import { useState, useEffect } from "react";
import { getMySessions, getMyPayments, getExpertById, updateSessionStatus } from "@/lib/data/queries";
import type { Session, Payment } from "@/lib/data/types";
import PaymentModal from "@/components/dashboard/PaymentModal";
import PaymentBadgeChip from "@/components/dashboard/PaymentBadgeChip";
import { paymentBadge } from "@/lib/data/paymentBadge";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import Panel from "@/components/dashboard/Panel";
import MonthlyBarChart from "@/components/dashboard/MonthlyBarChart";
import { lastMonths } from "@/components/dashboard/metrics";
import FeedbackPrompt from "@/components/dashboard/FeedbackPrompt";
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
import { canRate, getMyFeedback, type SessionFeedback } from "@/lib/data/feedback";
import { getSessionNotes, type SessionNotes } from "@/lib/data/sessionNotes";
import { isUpcoming } from "@/lib/data/sessionTiming";

export default function ClientSessionsPage() {
  const confirm = useConfirm();
  const [activeFilter, setActiveFilter] = useState<SessionFilter>("upcoming");
  const [sessions, setSessions] = useState<Session[]>([]);
  const [paymentsBySession, setPaymentsBySession] = useState<Map<string, Payment>>(new Map());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [cancelling, setCancelling] = useState<string | null>(null);
  // Captured once so "has it started?" is stable across renders.
  const [now] = useState(() => Date.now());

  const [payingSession, setPayingSession] = useState<Session | null>(null);
  const [payingExpertUpiId, setPayingExpertUpiId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Map<string, SessionFeedback>>(new Map());
  const [notes, setNotes] = useState<Map<string, SessionNotes>>(new Map());
  const [notesAvailable, setNotesAvailable] = useState(false);

  useEffect(() => {
    Promise.all([getMySessions(), getMyPayments()])
      .then(([sess, payments]) => {
        setSessions(sess);
        setPaymentsBySession(new Map(payments.map((p) => [p.sessionId, p])));
        // Start on Upcoming only when there is something upcoming.
        if (!sess.some((s) => isUpcoming(s))) setActiveFilter("all");
        // Feedback and notes are extras: if they fail to load, the sessions still show.
        getMyFeedback(sess.filter((s) => canRate(s)).map((s) => s.id))
          .then(setFeedback)
          .catch((err) => console.error(err));
        getSessionNotes(sess.map((s) => s.id))
          .then((r) => {
            setNotes(r.notes);
            setNotesAvailable(r.available);
          })
          .catch((err) => console.error(err));
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load sessions"))
      .finally(() => setLoading(false));
  }, []);

  const needle = query.trim().toLowerCase();
  const searched = sessions.filter((s) => !needle || `${s.title} ${s.expertName} ${s.clientName}`.toLowerCase().includes(needle));
  const filteredSessions = sortForList(searched.filter((s) => matchesFilter(s, activeFilter, now)), now);
  // A call is only joinable once paid; unpaid sessions show a payment prompt and refunded ones are over.
  const canJoin = (s: Session) => isUpcoming(s, now) && s.paymentStatus !== "unpaid" && s.paymentStatus !== "refunded";

  const badgeFor = (session: Session) =>
    paymentBadge({ viewer: "client", session, payment: paymentsBySession.get(session.id) });

  const handleOpenPayment = async (session: Session) => {
    setPayingSession(session);
    setPayingExpertUpiId(null);
    try {
      const expert = await getExpertById(session.expertId);
      setPayingExpertUpiId(expert?.upiId ?? null);
    } catch (err) {
      console.error("Failed to load expert UPI details", err);
    }
  };

  const handleCancel = async (session: Session) => {
    if (!(await confirm({ title: `Cancel "${session.title}"?`, message: "You haven't paid, so there is nothing to refund.", action: "Cancel session" }))) return;
    setError("");
    setCancelling(session.id);
    try {
      await updateSessionStatus(session.id, "cancelled");
      setSessions((prev) => prev.map((s) => (s.id === session.id ? { ...s, status: "cancelled" } : s)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not cancel this session");
    } finally {
      setCancelling(null);
    }
  };

  return (
    <div className="flex w-full flex-col gap-8">
      <PageHeader
        title="Sessions"
        subtitle="Your bookings, briefs and your expert's follow-ups"
        query={query}
        onQuery={setQuery}
        searchLabel="Search sessions"
        action={
          <Link href="/dashboard/client?book=1" className={dashButton}>
            <Video size={12} strokeWidth={1.75} /> Book
          </Link>
        }
      />

      {/* Moved here from the Overview, which now leads with what needs you today */}
      {!loading && sessions.length > 0 && (
        <Panel title="Sessions over time" subtitle="LAST 6 MONTHS">
          <MonthlyBarChart
            data={lastMonths(sessions.filter((s) => s.status !== "cancelled").map((s) => ({ at: s.startsAt, value: 1 })), 6)}
            caption="Sessions booked per month over the last six months"
          />
        </Panel>
      )}

      <FilterTabs value={activeFilter} onChange={setActiveFilter} counts={filterCounts(searched, now)} />

      {error && <p role="alert" className="font-mono-sos text-xs text-[var(--color-orange)]">{error}</p>}

      {loading ? (
        <p className="font-mono-sos text-xs text-[var(--text-muted)]">Loading sessions…</p>
      ) : filteredSessions.length === 0 ? (
        <p className="font-inter text-sm text-[var(--text-muted)]">
          {sessions.length === 0 ? "No sessions yet. Book one from the Overview." : "Nothing here."}
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filteredSessions.map((session) => {
            const payment = paymentsBySession.get(session.id);
            const unpaidOpen = isUpcoming(session, now) && session.paymentStatus === "unpaid" && payment?.status !== "processing";

            return (
              <SessionCard
                key={session.id}
                session={session}
                person={`With ${session.expertName}`}
                status={statusLabel(session, "client", now)}
                muted={!isUpcoming(session, now)}
                badge={<PaymentBadgeChip badge={badgeFor(session)} />}
                actions={
                  <>
                    {unpaidOpen && (
                      <button type="button" onClick={() => handleOpenPayment(session)} className={dashButton}>
                        <CreditCard size={12} strokeWidth={1.75} /> Pay by UPI
                      </button>
                    )}
                    {unpaidOpen && (
                      <button type="button" onClick={() => handleCancel(session)} disabled={cancelling === session.id} className={dashButton}>
                        {cancelling === session.id ? "Cancelling…" : "Cancel booking"}
                      </button>
                    )}
                    {canJoin(session) && <CallLink session={session} />}
                    {!isUpcoming(session, now) && (
                      <Link href="/dashboard/client/vault" className={dashButton}>Files</Link>
                    )}
                  </>
                }
              >
                {notesAvailable && (
                  <SessionNotesPanel
                    viewer="client"
                    session={session}
                    notes={notes.get(session.id)}
                    onSaved={(n) => setNotes((prev) => new Map(prev).set(n.sessionId, n))}
                  />
                )}
                {canRate(session) && session.paymentStatus !== "unpaid" && (
                  <FeedbackPrompt
                    sessionId={session.id}
                    clientId={session.clientId}
                    existing={feedback.get(session.id)}
                    onSent={(f) => setFeedback((prev) => new Map(prev).set(f.sessionId, f))}
                  />
                )}
              </SessionCard>
            );
          })}
        </div>
      )}

      {payingSession && (
        <PaymentModal
          sessionId={payingSession.id}
          amountInr={payingSession.amountInr}
          expertName={payingSession.expertName}
          expertUpiId={payingExpertUpiId}
          session={payingSession}
          onClose={() => setPayingSession(null)}
          onPaid={(payment) => {
            setPaymentsBySession((prev) => new Map(prev).set(payment.sessionId, payment));
            getMySessions().then(setSessions).catch((err) => console.error("Refresh failed", err));
          }}
        />
      )}
    </div>
  );
}
