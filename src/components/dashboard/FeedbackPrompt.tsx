"use client";

import { useState } from "react";
import { Star } from "lucide-react";
import { submitFeedback, type SessionFeedback } from "@/lib/data/feedback";

/**
 * "How was it?" under a finished session. One rating, an optional comment and
 * permission to quote. Once sent it shows the stars and can't be edited.
 */
export default function FeedbackPrompt({
  sessionId,
  clientId,
  existing,
  onSent,
}: {
  sessionId: string;
  clientId: string;
  existing?: SessionFeedback;
  onSent: (f: SessionFeedback) => void;
}) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [mayQuote, setMayQuote] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (existing) {
    return (
      <p className="mt-4 text-xs font-mono-sos uppercase tracking-widest text-[var(--text-muted)] flex items-center gap-2">
        Your rating
        <span aria-label={`${existing.rating} out of 5`} className="flex">
          {[1, 2, 3, 4, 5].map((n) => (
            <Star key={n} size={12} className={n <= existing.rating ? "fill-[var(--color-orange)] text-[var(--color-orange)]" : "text-[var(--text-faint)]"} />
          ))}
        </span>
      </p>
    );
  }

  const send = async () => {
    if (!rating) return setError("Pick a rating first.");
    setBusy(true);
    setError("");
    try {
      await submitFeedback({ sessionId, clientId, rating, comment, mayQuote });
      onSent({ sessionId, rating, comment: comment.trim() || null, mayQuote });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not send feedback.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-4 pt-4 border-t border-[var(--border)] flex flex-col gap-3">
      <p className="text-sm font-inter text-[var(--text-primary)]">How useful was this session?</p>
      <div role="radiogroup" aria-label="Rating" className="flex gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={rating === n}
            aria-label={`${n} out of 5`}
            onClick={() => setRating(n)}
            className="p-1"
          >
            <Star size={20} className={n <= rating ? "fill-[var(--color-orange)] text-[var(--color-orange)]" : "text-[var(--text-faint)]"} />
          </button>
        ))}
      </div>
      <textarea
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        maxLength={2000}
        rows={2}
        placeholder="What helped most? What could be better?"
        aria-label="Comment"
        className="w-full bg-transparent border border-[var(--border-strong)] rounded-2xl px-4 py-3 text-sm text-[var(--text-primary)] font-inter focus:outline-none focus:border-[var(--text-primary)]"
      />
      <label className="flex items-center gap-2 text-xs font-inter text-[var(--text-muted)] cursor-pointer">
        <input type="checkbox" checked={mayQuote} onChange={(e) => setMayQuote(e.target.checked)} />
        SOS may quote my comment with my first name and city
      </label>
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={send}
          disabled={busy}
          className="px-5 py-2 text-xs font-bold rounded-2xl bg-[var(--color-primary)]/10 text-[var(--color-primary)] border border-[var(--color-primary)]/30 hover:bg-[var(--color-primary)] hover:text-[var(--bg-base)] transition-colors disabled:opacity-50"
        >
          {busy ? "Sending…" : "Send feedback"}
        </button>
        {error && <p role="alert" className="text-xs text-[var(--color-orange)]">{error}</p>}
      </div>
    </div>
  );
}
