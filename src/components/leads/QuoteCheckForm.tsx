"use client";

import { useEffect, useId, useState } from "react";
import { BUDGET_BANDS, PROJECT_STAGES, QUOTE_CHECK } from "@/config/offers";
import { captureAttribution, submitInquiry } from "@/lib/inquiries";

const field =
  "w-full bg-transparent border border-[var(--border-strong)] px-4 py-3 text-base text-[var(--text-primary)] font-inter rounded-none placeholder:text-[var(--text-faint)] focus:outline-none focus:border-[var(--text-primary)] transition-colors";
const label = "block font-mono-sos text-[10px] tracking-[0.2em] uppercase text-[var(--text-muted)] mb-2";

/**
 * The lead form on the quote-check page. It asks for the least we need to
 * call someone back, and remembers which ad brought them (see captureAttribution).
 */
export default function QuoteCheckForm() {
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [error, setError] = useState("");
  const ids = { privacy: useId(), abroad: useId() };

  // Record the ad's utm_* tags as soon as the page opens, before any navigation drops them.
  useEffect(() => captureAttribution(), []);

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    setState("sending");
    setError("");
    const result = await submitInquiry(new FormData(form), "quote_check");
    if (!result.ok) {
      setState("error");
      setError(result.error);
      return;
    }
    form.reset();
    setState("sent");
  };

  if (state === "sent") {
    return (
      <div role="status" className="border border-[var(--border-strong)] p-8 text-center">
        <p className="font-display text-2xl text-[var(--text-primary)] mb-3">Got it. Thank you.</p>
        <p className="font-inter text-[var(--text-muted)]">
          We&apos;ll call or WhatsApp you within {QUOTE_CHECK.replyWithinHours} hours to set up your quote check. Keep your
          quote and any drawings handy.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-5" aria-describedby="qc-status">
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Leave this field empty
          <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <div>
        <label className={label} htmlFor="qc-name">Your name *</label>
        <input id="qc-name" name="full_name" required maxLength={200} autoComplete="name" className={field} />
      </div>
      <div>
        <label className={label} htmlFor="qc-phone">Phone or WhatsApp *</label>
        <input id="qc-phone" name="phone" type="tel" required maxLength={30} autoComplete="tel" inputMode="tel" placeholder="+91" className={field} />
      </div>
      <div>
        <label className={label} htmlFor="qc-email">Email *</label>
        <input id="qc-email" name="email" type="email" required maxLength={320} autoComplete="email" className={field} />
      </div>
      <div>
        <label className={label} htmlFor="qc-city">City where you&apos;re building</label>
        <input id="qc-city" name="city" maxLength={120} autoComplete="address-level2" className={field} />
      </div>
      <div>
        <label className={label} htmlFor="qc-stage">Where are you now?</label>
        <select id="qc-stage" name="project_stage" defaultValue="" className={`${field} bg-[var(--bg-base)]`}>
          <option value="">Choose one</option>
          {PROJECT_STAGES.map((s) => (
            <option key={s.value} value={s.value}>{s.label}</option>
          ))}
        </select>
      </div>
      <div>
        <label className={label} htmlFor="qc-budget">Rough project budget</label>
        <select id="qc-budget" name="budget_band" defaultValue="" className={`${field} bg-[var(--bg-base)]`}>
          <option value="">Choose one</option>
          {BUDGET_BANDS.map((b) => (
            <option key={b.value} value={b.value}>{b.label}</option>
          ))}
        </select>
      </div>
      <div className="md:col-span-2">
        <label className={label} htmlFor="qc-message">What&apos;s the project? (optional)</label>
        <textarea id="qc-message" name="message" rows={3} maxLength={5000} placeholder="3BHK interiors, contractor quoted ₹18 lakh, not sure about the kitchen and electrical lines" className={`${field} resize-y`} />
      </div>

      <div className="md:col-span-2 flex flex-col gap-3">
        <label htmlFor={ids.abroad} className="flex items-center gap-3 font-inter text-sm text-[var(--text-muted)] cursor-pointer">
          <input id={ids.abroad} type="checkbox" name="lives_abroad" className="w-4 h-4" />
          I live outside India and I&apos;m building back home
        </label>
        <label htmlFor={ids.privacy} className="flex items-center gap-3 font-inter text-sm text-[var(--text-muted)] cursor-pointer">
          <input id={ids.privacy} type="checkbox" required className="w-4 h-4" />
          <span>
            You can contact me about this request. I&apos;ve read the{" "}
            <a href="/privacy" target="_blank" rel="noopener" className="text-[var(--text-primary)] underline underline-offset-4">privacy policy</a>.
          </span>
        </label>
      </div>

      <div className="md:col-span-2 flex flex-col items-start gap-3">
        <button
          type="submit"
          disabled={state === "sending"}
          className="bg-[var(--text-primary)] text-[var(--bg-base)] font-mono-sos text-xs tracking-[0.3em] uppercase px-10 py-4 hover:opacity-80 transition-opacity w-full md:w-auto cursor-pointer disabled:opacity-50 disabled:cursor-wait"
        >
          {state === "sending" ? "Sending…" : "Book my quote check"}
        </button>
        <p id="qc-status" role="status" aria-live="polite" className="font-inter text-sm min-h-[20px] text-[var(--color-orange)]">
          {state === "error" && error}
        </p>
        <p className="font-inter text-xs text-[var(--text-faint)]">No payment now. We call you first, then you pay only once a time is fixed.</p>
      </div>
    </form>
  );
}
