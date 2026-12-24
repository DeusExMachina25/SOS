import { SITE } from "@/lib/site";
import { UTM_KEYS, type LeadSource } from "@/lib/leads";

export type InquirySource = LeadSource;

export type InquiryResult = { ok: true } | { ok: false; error: string };

const ATTRIBUTION_KEY = "sos_attribution";

/**
 * Remembers which ad or link brought this visitor (utm_* tags and the
 * referring site) for the rest of the browser session, so a lead sent from a
 * later page is still credited to the right ad. First-party only: nothing is
 * sent anywhere until the visitor submits a form.
 */
export function captureAttribution() {
  if (typeof window === "undefined") return;
  try {
    const params = new URLSearchParams(window.location.search);
    const found: Record<string, string> = {};
    for (const k of UTM_KEYS) {
      const v = params.get(k);
      if (v) found[k] = v.slice(0, 200);
    }
    const existing = sessionStorage.getItem(ATTRIBUTION_KEY);
    if (Object.keys(found).length === 0 && existing) return;
    if (document.referrer && !document.referrer.startsWith(window.location.origin)) {
      found.referrer = document.referrer.slice(0, 500);
    }
    if (Object.keys(found).length) sessionStorage.setItem(ATTRIBUTION_KEY, JSON.stringify(found));
  } catch {
    // Private mode or storage blocked: attribution is a nice-to-have.
  }
}

function readAttribution(): Record<string, string> {
  try {
    return JSON.parse(sessionStorage.getItem(ATTRIBUTION_KEY) ?? "{}");
  } catch {
    return {};
  }
}

/**
 * Sends a public form to the server, which validates it, saves it to the
 * `inquiries` table and emails the admin inbox.
 *
 * `website` is a honeypot: hidden from people, so only bots fill it in.
 */
export async function submitInquiry(data: FormData, source: InquirySource): Promise<InquiryResult> {
  captureAttribution();
  const body: Record<string, unknown> = { ...readAttribution(), source };
  data.forEach((v, k) => {
    if (typeof v === "string") body[k] = v;
  });

  try {
    const res = await fetch("/api/inquiries", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (res.ok) return { ok: true };
    const { error } = (await res.json().catch(() => ({}))) as { error?: string };
    if (res.status === 400 || res.status === 429) return { ok: false, error: error ?? "Please check the form." };
  } catch (e) {
    console.error("Inquiry submission failed", e);
  }
  return { ok: false, error: `That didn't send. Try again, or email us at ${SITE.contactEmail}.` };
}
