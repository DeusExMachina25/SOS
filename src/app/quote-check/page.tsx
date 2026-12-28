import type { Metadata } from "next";
import Link from "next/link";
import QuoteCheckForm from "@/components/leads/QuoteCheckForm";
import { QUOTE_CHECK } from "@/config/offers";
import { DEFAULT_EXPERTS } from "@/components/blocks/experts/expertsData";
import { formatInr } from "@/lib/data/format";
import { SITE, whatsappChatUrl } from "@/lib/site";

const price = formatInr(QUOTE_CHECK.priceInr);

export const metadata: Metadata = {
  title: "Quote Check: an architect reads your home quote | SOS",
  description: `Before you sign, an architect checks your contractor's or interior firm's quote and tells you what's overpriced, vague or missing. ${QUOTE_CHECK.minutes} minutes on video, ${price}.`,
  alternates: { canonical: "/quote-check" },
  openGraph: {
    title: "Get your home quote checked before you sign",
    description: `An architect reads your quote line by line, then walks you through it on a ${QUOTE_CHECK.minutes}-minute call. ${price}.`,
    type: "website",
    url: "/quote-check",
    images: ["/opengraph-image.jpg"],
  },
};

const STEPS = [
  { n: "01", title: "Send us your quote", body: "Fill in the form below. We call or WhatsApp you within a day and you share the quote, plus any drawings, in your private folder." },
  { n: "02", title: "We read it first", body: "Your architect goes through it line by line before the call: rates, quantities, materials and what isn't written down at all." },
  { n: "03", title: "Talk it through", body: `${QUOTE_CHECK.minutes} minutes on video. You leave with a short list of questions to put back to your contractor.` },
];

const CATCHES = [
  "Lump sums with no quantities, so you can't tell what you're paying for",
  "Brands or grades left open (\"equivalent\", \"as per site\") that let costs creep",
  "Rates well above what the same work usually costs in your city",
  "Things every project needs that aren't in the quote, and turn up later as extras",
  "Payment schedules that ask for most of the money before most of the work",
];

const FAQ = [
  { q: "Who will look at my quote?", a: "A practising architect from our panel. For the pilot that's mostly Shravani Reddy, who has run her own residential practice for ten years." },
  { q: "Do you take a cut from contractors?", a: "No. We're paid only by you, so there's no reason for us to push you towards anyone." },
  { q: "I live abroad. Does this work for me?", a: "Yes. Everything happens on video and in a shared folder, and we'll pick a time that suits your time zone." },
  { q: "How do I pay?", a: `After we've spoken and fixed a time, you pay ${price} by UPI. If we can't help with your kind of project, we'll tell you before you pay anything.` },
  { q: "What if my plans aren't final yet?", a: "That's fine and often the best time. A check while you're still choosing a contractor saves the most." },
];

export default function QuoteCheckPage() {
  const architect = DEFAULT_EXPERTS.find((e) => e.full_name === "Shravani Reddy");

  return (
    <div className="w-full">
      {/* Offer */}
      <section className="max-w-5xl mx-auto px-6 pt-12 md:pt-20 pb-16">
        <p className="font-mono-sos text-[10px] tracking-[0.3em] uppercase text-[var(--text-muted)] mb-6">For homeowners · Quote Check</p>
        <h1 className="font-display text-4xl md:text-6xl text-[var(--text-primary)] tracking-tight leading-[1.05] mb-6">
          Get your home quote checked by an architect before you sign.
        </h1>
        <p className="font-inter text-lg md:text-xl text-[var(--text-muted)] font-light max-w-2xl mb-10">
          Interior and construction quotes are hard to read on purpose. Send us yours and we&apos;ll tell you, in plain words,
          what looks overpriced, what&apos;s vague and what&apos;s missing.
        </p>
        <div className="flex flex-col sm:flex-row sm:items-center gap-6">
          <a
            href="#book"
            className="inline-block text-center bg-[var(--text-primary)] text-[var(--bg-base)] font-mono-sos text-xs tracking-[0.3em] uppercase px-10 py-4 hover:opacity-80 transition-opacity"
          >
            Check my quote
          </a>
          <p className="font-inter text-[var(--text-muted)]">
            <span className="font-display text-2xl text-[var(--text-primary)]">{price}</span> · {QUOTE_CHECK.minutes}-minute video call · pilot price
          </p>
        </div>
      </section>

      {/* What you get */}
      <section className="border-t border-[var(--border)]">
        <div className="max-w-5xl mx-auto px-6 py-16 grid md:grid-cols-2 gap-12">
          <div>
            <h2 className="font-display text-2xl md:text-3xl text-[var(--text-primary)] mb-6">What you get</h2>
            <ul className="space-y-4 font-inter text-[var(--text-muted)]">
              {QUOTE_CHECK.includes.map((item) => (
                <li key={item} className="flex gap-3"><span aria-hidden="true" className="text-[var(--text-primary)]">+</span>{item}</li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="font-display text-2xl md:text-3xl text-[var(--text-primary)] mb-6">What we often find</h2>
            <ul className="space-y-4 font-inter text-[var(--text-muted)]">
              {CATCHES.map((item) => (
                <li key={item} className="flex gap-3"><span aria-hidden="true" className="text-[var(--text-primary)]">!</span>{item}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="border-t border-[var(--border)]">
        <div className="max-w-5xl mx-auto px-6 py-16">
          <h2 className="font-display text-2xl md:text-3xl text-[var(--text-primary)] mb-10">How it works</h2>
          <ol className="grid md:grid-cols-3 gap-8">
            {STEPS.map((s) => (
              <li key={s.n}>
                <p className="font-mono-sos text-xs tracking-[0.3em] text-[var(--text-faint)] mb-3">{s.n}</p>
                <h3 className="font-display text-xl text-[var(--text-primary)] mb-2">{s.title}</h3>
                <p className="font-inter text-[var(--text-muted)]">{s.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Who reviews it */}
      {architect && (
        <section className="border-t border-[var(--border)]">
          <div className="max-w-5xl mx-auto px-6 py-16">
            <p className="font-mono-sos text-[10px] tracking-[0.3em] uppercase text-[var(--text-muted)] mb-4">Who reads your quote</p>
            <h2 className="font-display text-2xl md:text-3xl text-[var(--text-primary)] mb-2">{architect.full_name}</h2>
            <p className="font-inter text-sm text-[var(--text-faint)] mb-4">{architect.expert_role}</p>
            <p className="font-inter text-[var(--text-muted)] max-w-3xl">{architect.bio}</p>
            <Link href="/platter" className="inline-block mt-6 font-mono-sos text-xs tracking-[0.2em] uppercase text-[var(--text-primary)] underline underline-offset-4">
              Meet the panel
            </Link>
          </div>
        </section>
      )}

      {/* Lead form */}
      <section id="book" className="border-t border-[var(--border)] scroll-mt-24">
        <div className="max-w-3xl mx-auto px-6 py-16 relative">
          <h2 className="font-display text-3xl md:text-4xl text-[var(--text-primary)] mb-3">Book your quote check</h2>
          <p className="font-inter text-[var(--text-muted)] mb-10">
            Tell us a little about the project. We&apos;ll reply within {QUOTE_CHECK.replyWithinHours} hours.
          </p>
          <QuoteCheckForm />
        </div>
      </section>

      {/* FAQ */}
      <section className="border-t border-[var(--border)]">
        <div className="max-w-3xl mx-auto px-6 py-16">
          <h2 className="font-display text-2xl md:text-3xl text-[var(--text-primary)] mb-8">Questions</h2>
          <div className="divide-y divide-[var(--border)]">
            {FAQ.map((f) => (
              <details key={f.q} className="py-5 group">
                <summary className="font-inter text-lg text-[var(--text-primary)] cursor-pointer list-none flex justify-between gap-4">
                  {f.q}
                  <span aria-hidden="true" className="text-[var(--text-faint)] group-open:rotate-45 transition-transform">+</span>
                </summary>
                <p className="font-inter text-[var(--text-muted)] mt-3">{f.a}</p>
              </details>
            ))}
          </div>
          <p className="font-inter text-sm text-[var(--text-faint)] mt-10">
            Rather write? Email <a className="underline underline-offset-4" href={`mailto:${SITE.contactEmail}`}>{SITE.contactEmail}</a>
            {SITE.whatsapp && (
              <>
                {" "}or{" "}
                <a className="underline underline-offset-4" href={whatsappChatUrl("Hi SOS, I'd like a Quote Check on my interior quote.") ?? undefined} target="_blank" rel="noopener">
                  message us on WhatsApp
                </a>
              </>
            )}
            .
          </p>
        </div>
      </section>
    </div>
  );
}
