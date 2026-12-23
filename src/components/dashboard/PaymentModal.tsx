"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, CreditCard, Smartphone, Copy, Check, Loader2, Printer } from "lucide-react";
import { payWithRazorpay, payMockRazorpay, markUpiPaymentSent, getPaymentForSession } from "@/lib/data/queries";
import { formatInr } from "@/lib/data/format";
import type { Payment, Session } from "@/lib/data/types";
import Receipt from "./Receipt";
import { PAYMENTS } from "@/config/payments";
import { SITE } from "@/lib/site";

/**
 * Post-booking payment step. The client pays the expert's own UPI ID and tells
 * us it's sent; the expert confirms it arrived. SOS never holds the money.
 * The Razorpay card only shows if PAYMENTS.onlineCheckout is turned on.
 *
 * Either way the modal ends on a printed receipt the client can print or save as PDF.
 */
export default function PaymentModal({
  sessionId,
  amountInr,
  expertName,
  expertUpiId,
  session,
  onClose,
  onPaid,
}: {
  sessionId: string;
  amountInr: number | null;
  expertName: string;
  expertUpiId: string | null;
  /** The session being paid for, printed on the receipt. */
  session?: Pick<Session, "title" | "date" | "time" | "duration">;
  onClose: () => void;
  onPaid?: (payment: Payment) => void;
}) {
  const [mode, setMode] = useState<"choose" | "receipt">("choose");
  const [payment, setPayment] = useState<Payment | null>(null);
  const [paidAt, setPaidAt] = useState<Date | null>(null);
  const [loading, setLoading] = useState<"razorpay" | "upi" | null>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  const isProd = process.env.NODE_ENV === "production";

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const handleRazorpay = async () => {
    setError("");
    setLoading("razorpay");
    try {
      const paid = await payWithRazorpay(sessionId);
      if (paid) {
        const p = await getPaymentForSession(sessionId);
        if (p) onPaid?.(p);
        showReceipt(p);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Payment failed");
    } finally {
      setLoading(null);
    }
  };

  const handleMockRazorpay = async () => {
    setError("");
    setLoading("razorpay");
    try {
      const p = await payMockRazorpay(sessionId);
      onPaid?.(p);
      showReceipt(p);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Payment failed");
    } finally {
      setLoading(null);
    }
  };

  const handleUpiSent = async () => {
    setError("");
    setLoading("upi");
    try {
      const p = await markUpiPaymentSent(sessionId, amountInr ?? 0);
      onPaid?.(p);
      showReceipt(p);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to record payment");
    } finally {
      setLoading(null);
    }
  };

  const showReceipt = (p: Payment | null) => {
    setPayment(p);
    setPaidAt(new Date());
    setMode("receipt");
  };

  const handleCopy = () => {
    if (!expertUpiId) return;
    navigator.clipboard
      .writeText(expertUpiId)
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      })
      .catch(() => setError("Couldn't copy automatically. Select the UPI ID and copy it manually."));
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[9999] bg-[var(--bg-overlay)] backdrop-blur-md flex items-center justify-center p-4"
        role="dialog"
        aria-modal="true"
        aria-label="Complete payment"
      >
        <motion.div
          initial={{ scale: 0.95, opacity: 0, y: 20 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.95, opacity: 0, y: 20 }}
          className="glass-panel p-10 max-w-lg w-full relative border-organic shadow-[0_40px_80px_rgba(0,0,0,0.8)]"
        >
          <button
            onClick={onClose}
            aria-label="Close"
            className="absolute top-8 right-8 text-[var(--text-muted)] hover:text-white transition-colors p-2 rounded-full hover:bg-[var(--bg-surface-2)] z-50"
          >
            <X size={24} />
          </button>

          {mode === "choose" ? (
            <>
              <h2 className="font-display text-4xl font-bold mb-4 text-embossed">Complete Payment</h2>
              <p className="text-lg text-[var(--text-muted)] mb-2">
                {formatInr(amountInr)} to {expertName}
              </p>
              <p className="text-xs text-[var(--text-faint)] font-mono-sos uppercase tracking-widest mb-10">
                {PAYMENTS.onlineCheckout ? "Choose how you'd like to pay" : "Paid directly, by UPI"}
              </p>

              {error && (
                <p className="text-sm text-[var(--color-orange)] font-mono-sos mb-6 text-center">{error}</p>
              )}

              <div className="space-y-4">
                {/* Direct UPI — real, functional */}
                <div className="p-6 bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-2xl">
                  <div className="flex items-center gap-3 mb-4">
                    <Smartphone size={20} className="text-[var(--color-green)]" />
                    <h3 className="font-bold text-[var(--text-primary)]">Pay via UPI</h3>
                  </div>
                  {expertUpiId ? (
                    <>
                      <p className="text-xs text-[var(--text-muted)] mb-4">
                        Send {formatInr(amountInr)} directly to your expert&apos;s UPI ID, then confirm below.
                      </p>
                      <div className="flex items-center gap-3 mb-4">
                        <code className="flex-1 bg-[var(--bg-base)] border border-[var(--border)] rounded-xl px-4 py-3 text-sm text-[var(--text-primary)] font-mono-sos">
                          {expertUpiId}
                        </code>
                        <button
                          onClick={handleCopy}
                          className="w-11 h-11 shrink-0 rounded-xl bg-[var(--bg-base)] border border-[var(--border)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--color-green)] hover:border-[var(--color-green)]/50 transition-all"
                          title="Copy UPI ID"
                          aria-label="Copy UPI ID"
                        >
                          {copied ? <Check size={16} className="text-[var(--color-green)]" /> : <Copy size={16} />}
                        </button>
                      </div>
                      <button
                        onClick={handleUpiSent}
                        disabled={loading !== null}
                        className="w-full py-3 rounded-xl bg-[var(--color-green)]/10 border border-[var(--color-green)]/40 text-[var(--color-green)] text-sm font-bold hover:bg-[var(--color-green)]/20 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                      >
                        {loading === "upi" ? <Loader2 size={16} className="animate-spin" /> : null}
                        I&apos;ve Sent the Payment
                      </button>
                    </>
                  ) : (
                    <p className="text-sm text-[var(--text-muted)] leading-relaxed">
                      {expertName} hasn&apos;t added a UPI ID yet. Your booking is saved: ask them for it in Messages, or write to{" "}
                      <a href={`mailto:${SITE.contactEmail}`} className="underline underline-offset-4">{SITE.contactEmail}</a>, then pay from your Sessions page.
                    </p>
                  )}
                </div>

                {/* Razorpay — card / UPI / netbanking checkout. Off: see src/config/payments.ts */}
                {PAYMENTS.onlineCheckout && <div className="p-6 bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl">
                  <div className="flex items-center gap-3 mb-2">
                    <CreditCard size={20} className="text-[var(--color-primary)]" />
                    <h3 className="font-bold text-[var(--text-primary)]">Pay online</h3>
                  </div>
                  <p className="text-xs text-[var(--text-muted)] mb-4">
                    Cards, UPI and netbanking via Razorpay. Your payment is held securely and released to your expert around the session.
                  </p>
                  <button
                    onClick={handleRazorpay}
                    disabled={loading !== null}
                    className="w-full py-3 rounded-xl bg-[var(--color-primary)]/10 border border-[var(--color-primary)]/40 text-[var(--text-primary)] text-sm font-bold hover:bg-[var(--color-primary)]/20 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {loading === "razorpay" ? <Loader2 size={16} className="animate-spin" /> : null}
                    Pay {formatInr(amountInr)}
                  </button>
                  {!isProd && (
                    <button
                      onClick={handleMockRazorpay}
                      disabled={loading !== null}
                      className="mt-3 w-full py-2 rounded-xl border border-dashed border-[var(--border-strong)] text-[var(--text-faint)] text-xs font-mono-sos uppercase tracking-widest hover:text-[var(--text-primary)] transition-all disabled:opacity-50"
                    >
                      Dev only: simulate payment
                    </button>
                  )}
                </div>}
              </div>
            </>
          ) : (
            <PaidReceipt
              payment={payment}
              paidAt={paidAt}
              amountInr={amountInr}
              expertName={expertName}
              session={session}
              onClose={onClose}
            />
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}

const METHOD_LABEL: Record<Payment["method"], string> = {
  razorpay: "Razorpay (online)",
  razorpay_mock: "Razorpay (test)",
  upi_direct: "UPI, direct to expert",
};

/** The full receipt shown once a payment is made or reported. */
function PaidReceipt({
  payment,
  paidAt,
  amountInr,
  expertName,
  session,
  onClose,
}: {
  payment: Payment | null;
  paidAt: Date | null;
  amountInr: number | null;
  expertName: string;
  session?: Pick<Session, "title" | "date" | "time" | "duration">;
  onClose: () => void;
}) {
  // A direct UPI payment is only "paid" once the expert confirms they received it.
  const confirmed = payment?.status === "paid";
  const amount = payment?.amountInr ?? amountInr;
  const ref = payment?.razorpayPaymentId ?? payment?.razorpayOrderId ?? null;

  return (
    <div>
      <h2 className="font-display text-3xl font-bold mb-2 text-[var(--text-primary)]">
        {confirmed ? "Payment received" : "Payment recorded"}
      </h2>
      <p className="text-sm text-[var(--text-muted)] leading-relaxed mb-6">
        {confirmed
          ? "Your receipt is below. You can also find this session under Sessions."
          : "We've told your expert. The session is marked paid once they confirm the money arrived."}
      </p>

      <div className="max-h-[50vh] overflow-y-auto scrollbar-thin">
        <Receipt
          printing
          heading="Payment receipt"
          reference={payment ? `No. ${payment.id.slice(0, 8).toUpperCase()}` : undefined}
          details={[
            { label: "Paid on", value: (paidAt ?? new Date()).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) },
            { label: "Expert", value: expertName },
            ...(session
              ? [
                  { label: "Session", value: session.title },
                  { label: "When", value: `${session.date} · ${session.time}` },
                ]
              : []),
            { label: "Method", value: payment ? METHOD_LABEL[payment.method] : "—" },
            ...(ref ? [{ label: "Reference", value: ref }] : []),
          ]}
          lines={[{ label: `Session fee${session ? ` (${session.duration})` : ""}`, value: formatInr(amount) }]}
          total={{ label: confirmed ? "Paid" : "Sent", value: formatInr(amount) }}
          stamp={confirmed ? { text: "Paid", tone: "paid" } : { text: "Pending", tone: "pending" }}
          note={
            payment?.method === "upi_direct"
              ? "Paid directly to your expert over UPI. Thank you."
              : "Held securely and released to your expert around the session. Thank you."
          }
        />
      </div>

      <div className="mt-8 flex gap-3">
        <button
          type="button"
          onClick={() => window.print()}
          className="flex-1 flex items-center justify-center gap-2 border border-[var(--border-strong)] rounded-2xl py-4 font-mono-sos text-xs tracking-widest uppercase text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
        >
          <Printer size={14} /> Print / PDF
        </button>
        <button
          type="button"
          onClick={onClose}
          className="btn-sos-filled flex-1 py-4 text-sm text-center justify-center rounded-2xl tracking-widest"
        >
          Done
        </button>
      </div>
    </div>
  );
}
