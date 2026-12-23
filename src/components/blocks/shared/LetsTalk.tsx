"use client";

import { useState } from "react";
import { submitInquiry, type InquirySource } from "@/lib/inquiries";

/**
 * "We've got a lot to talk about." and the inquiry form (blocks U8 and P8).
 * `source` is the page the inquiry is filed under. One component, so a fix to
 * the form lands on every page that shows it.
 */
export default function LetsTalk({ source }: { source: InquirySource }) {
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    setState("sending");
    setError("");
    const result = await submitInquiry(new FormData(form), source);
    if (!result.ok) {
      setState("error");
      setError(result.error);
      return;
    }
    form.reset();
    setState("sent");
  };

  return (
    <section className="talk" id="talk">
      <div className="wrap cols">
        <div>
          <h2 className="t-display">We&rsquo;ve got a lot to talk about.</h2>
          <p className="quote t-editorial">&ldquo;Good projects start with a conversation.&rdquo;</p>
        </div>
        <form onSubmit={handleSubmit}>
          {/* Hidden from people; only bots fill it in. */}
          <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
            <label>Leave this field empty<input type="text" name="website" tabIndex={-1} autoComplete="off" /></label>
          </div>
          <label className="t-mono">Full name *<input className="input" name="full_name" maxLength={200} autoComplete="name" required placeholder="Jane Doe" /></label>
          <label className="t-mono">E-mail *<input className="input" type="email" name="email" maxLength={320} autoComplete="email" required placeholder="jane@example.com" /></label>
          <label className="t-mono">Subject<input className="input" name="subject" maxLength={300} placeholder="Project Inquiry" /></label>
          <label className="t-mono">Message *<textarea className="input" name="message" maxLength={5000} required placeholder="What are you working on?" /></label>
          <label className="consent">
            <input type="checkbox" required />
            <span>I acknowledge the <a href="/privacy" target="_blank" rel="noopener">privacy policy</a>.</span>
          </label>
          <div>
            <button type="submit" className="pill t-mono" disabled={state === "sending"}>{state === "sending" ? "Sending…" : "Submit inquiry"}</button>
          </div>
          <p role="status" aria-live="polite">
            {state === "sent" && "Thanks, we've got it. We'll reply within two working days."}
            {state === "error" && error}
          </p>
        </form>
      </div>
    </section>
  );
}
