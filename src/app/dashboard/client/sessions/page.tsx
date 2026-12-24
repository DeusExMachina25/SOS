"use client";

import { Calendar as CalIcon, Video, Plus, Search, CalendarDays, CreditCard } from "lucide-react";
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
import { canRate, getMyFeedback, type SessionFeedback } from "@/lib/data/feedback";

export default function ClientSessionsPage() {
  const confirm = useConfirm();
  const [activeFilter, setActiveFilter] = useState("all");
  const [sessions, setSessions] = useState<Session[]>([]);
  const [paymentsBySession, setPaymentsBySession] = useState<Map<string, Payment>>(new Map());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [cancelling, setCancelling] = useState<string | null>(null);

  const [payingSession, setPayingSession] = useState<Session | null>(null);
  const [payingExpertUpiId, setPayingExpertUpiId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Map<string, SessionFeedback>>(new Map());

  useEffect(() => {
    Promise.all([getMySessions(), getMyPayments()])
      .then(([sess, payments]) => {
        setSessions(sess);
        setPaymentsBySession(new Map(payments.map((p) => [p.sessionId, p])));
        // Feedback is a nice-to-have: if it fails to load, the sessions still show.
        getMyFeedback(sess.filter((s) => canRate(s)).map((s) => s.id))
          .then(setFeedback)
          .catch((err) => console.error(err));
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load sessions"))
      .finally(() => setLoading(false));
  }, []);

  const needle = query.trim().toLowerCase();
  const filteredSessions = sessions.filter(
    (s) =>
      (activeFilter === "all" || s.status === activeFilter) &&
      (!needle || `${s.title} ${s.expertName} ${s.clientName}`.toLowerCase().includes(needle))
  );
  // A call is only joinable once paid; unpaid sessions show a payment prompt and refunded ones are over.
  const canJoin = (s: Session) => s.status === "scheduled" && s.paymentStatus !== "unpaid" && s.paymentStatus !== "refunded";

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
    <div className="w-full relative flex flex-col">
      {/* HEADER SECTION */}
      <header className="mb-10 flex flex-col md:flex-row justify-between items-start md:items-end gap-6 border-b border-[var(--border)] pb-8">
        <div>
          <h1 className="font-display text-4xl font-bold text-[var(--text-primary)] flex items-center gap-4">
            <CalendarDays size={32} className="text-[var(--color-orange)]" /> Sessions Tracker
          </h1>
          <p className="font-mono-sos text-sm text-[var(--text-muted)] mt-3 tracking-widest uppercase">Manage your expert consultations</p>
        </div>
        <div className="flex gap-4 items-start w-full md:w-auto">
          <div className="relative flex-1 md:w-64">
            <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="text"
              placeholder="Search sessions..."
              aria-label="Search sessions"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full bg-[var(--bg-surface-2)] border border-[var(--border-strong)] rounded-full pl-10 pr-4 py-3 text-sm outline-none focus:border-[var(--color-orange)] text-[var(--text-primary)] transition-colors placeholder:text-[var(--text-faint)]"
            />
          </div>
          <Link
            href="/dashboard/client"
            className="btn-sos-filled flex-shrink-0 bg-[var(--bg-surface-2)] text-[var(--text-primary)] border border-[var(--border-strong)] hover:border-[var(--color-orange)] hover:text-[var(--color-orange)] transition-colors"
          >
            <Plus size={16} className="mr-2 inline" /> Book Session
          </Link>
        </div>
      </header>

      {/* Moved here from the Overview, which now leads with what needs you today */}
      {!loading && sessions.length > 0 && (
        <Panel title="Sessions over time" subtitle="LAST 6 MONTHS" className="mb-8">
          <MonthlyBarChart
            data={lastMonths(sessions.filter((s) => s.status !== "cancelled").map((s) => ({ at: s.startsAt, value: 1 })), 6)}
            caption="Sessions booked per month over the last six months"
          />
        </Panel>
      )}

      {/* FILTERS */}
      <div className="flex gap-4 mb-8">
        {["all", "scheduled", "completed", "cancelled"].map(filter => (
          <button
            key={filter}
            onClick={() => setActiveFilter(filter)}
            className={`px-6 py-2 rounded-full text-xs font-bold uppercase tracking-widest transition-all ${
              activeFilter === filter
                ? "bg-[var(--bg-surface-2)] text-[var(--color-orange)] border border-[var(--color-orange)]/50 shadow-sm"
                : "bg-transparent text-[var(--text-muted)] border border-transparent hover:border-[var(--border)] hover:bg-[var(--bg-surface)]"
            }`}
          >
            {filter}
          </button>
        ))}
      </div>

      {error && (
        <p className="text-sm text-[var(--color-orange)] font-mono-sos mb-8">{error}</p>
      )}

      {loading ? (
        <p className="text-sm text-[var(--text-muted)] font-mono-sos">Loading sessions…</p>
      ) : filteredSessions.length === 0 ? (
        <p className="text-sm text-[var(--text-muted)] font-mono-sos">No sessions yet.</p>
      ) : (
        /* SESSIONS LIST */
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {filteredSessions.map((session) => {
            const badge = badgeFor(session);
            const payment = paymentsBySession.get(session.id);
            const needsPayment = session.status === "scheduled" && session.paymentStatus === "unpaid" && payment?.status !== "processing";

            return (
              <div key={session.id} className={`glass-panel p-6 rounded-[32px] border transition-all hover:border-[var(--border-strong)] ${session.status !== 'scheduled' ? 'border-[var(--border)] bg-[var(--bg-surface-2)]/30 opacity-70' : 'border-[var(--border-strong)] bg-[var(--bg-surface)]'}`}>
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h3 className="font-display text-xl font-bold text-[var(--text-primary)] mb-1">{session.title}</h3>
                    <p className="text-sm text-[var(--text-muted)] font-inter">{session.expertName}</p>
                  </div>
                  {session.status === 'scheduled' && session.paymentStatus === 'unpaid' ? (
                    <p className="text-[11px] font-mono-sos uppercase tracking-widest text-[var(--text-muted)] self-center text-center sm:text-right">
                      The call room opens once payment is complete
                    </p>
                  ) : session.status === 'scheduled' ? (
                    <div className="px-3 py-1 bg-[var(--color-orange)]/10 text-[var(--color-orange)] text-[10px] font-bold rounded-full uppercase tracking-widest border border-[var(--color-orange)]/20">
                      Upcoming
                    </div>
                  ) : session.status === 'cancelled' ? (
                    <div className="px-3 py-1 bg-[var(--bg-surface-2)] text-[var(--text-muted)] text-[10px] font-bold rounded-full uppercase tracking-widest border border-[var(--border-strong)]">
                      Cancelled
                    </div>
                  ) : (
                    <div className="px-3 py-1 bg-[var(--bg-surface-2)] text-[var(--text-muted)] text-[10px] font-bold rounded-full uppercase tracking-widest border border-[var(--border-strong)]">
                      Completed
                    </div>
                  )}
                </div>

                <PaymentBadgeChip badge={badge} className="mb-6" />

                <div className="flex items-center gap-6 text-sm font-mono-sos text-[var(--text-faint)] mb-8">
                  <div className="flex items-center gap-2"><CalIcon size={14} className={session.status === 'scheduled' ? "text-[var(--color-orange)]" : ""} /> {session.date}</div>
                  <div className="flex items-center gap-2 text-[var(--text-muted)]">• {session.time}</div>
                  <div className="flex items-center gap-2 text-[var(--text-muted)]">• {session.duration}</div>
                </div>

                <div className="flex flex-col sm:flex-row gap-3 justify-end pt-6 border-t border-[var(--border)]">
                  {needsPayment && (
                    <button
                      onClick={() => handleOpenPayment(session)}
                      className="px-6 py-3 text-xs w-full sm:w-auto text-center justify-center font-bold text-[var(--color-primary)] hover:text-[var(--bg-base)] hover:bg-[var(--color-primary)] transition-colors rounded-2xl bg-[var(--color-primary)]/10 border border-[var(--color-primary)]/30 flex items-center gap-2 justify-center"
                    >
                      <CreditCard size={14} /> Complete Payment
                    </button>
                  )}
                  {session.status === 'scheduled' && session.paymentStatus === 'unpaid' && payment?.status !== 'processing' && (
                    <button
                      onClick={() => handleCancel(session)}
                      disabled={cancelling === session.id}
                      className="px-6 py-3 text-xs w-full sm:w-auto text-center justify-center font-bold text-[var(--text-muted)] hover:text-[var(--color-orange)] transition-colors rounded-2xl border border-[var(--border-strong)] disabled:opacity-50"
                    >
                      {cancelling === session.id ? "Cancelling…" : "Cancel booking"}
                    </button>
                  )}
                  {session.status === 'scheduled' ? (
                    canJoin(session) && (
                      <Link
                        href={`/dashboard/video-call?sessionId=${session.id}&sessionName=${encodeURIComponent(session.title)}`}
                        className="btn-sos-filled px-6 py-3 text-xs w-full sm:w-auto text-center justify-center bg-[var(--color-orange)] hover:bg-[var(--color-orange)]/90 text-[var(--bg-base)] border-transparent shadow-md transition-colors rounded-2xl"
                      >
                        <Video size={16} className="mr-2 inline" /> Join Video Call
                      </Link>
                    )
                  ) : (
                    <Link
                      href="/dashboard/client/vault"
                      className="px-6 py-3 text-xs w-full sm:w-auto text-center justify-center font-bold text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors rounded-2xl bg-[var(--bg-surface-2)] border border-[var(--border-strong)]"
                    >
                      Files &amp; notes
                    </Link>
                  )}
                </div>

                {canRate(session) && session.paymentStatus !== "unpaid" && (
                  <FeedbackPrompt
                    sessionId={session.id}
                    clientId={session.clientId}
                    existing={feedback.get(session.id)}
                    onSent={(f) => setFeedback((prev) => new Map(prev).set(f.sessionId, f))}
                  />
                )}
              </div>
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
