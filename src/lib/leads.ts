/**
 * Lead (contact form) validation and a small rate limiter, as pure functions
 * so they can be tested without a server or database.
 */
import { BUDGET_BANDS, PROJECT_STAGES } from "@/config/offers";

export const LEAD_SOURCES = ["platter", "us", "quote_check"] as const;
export type LeadSource = (typeof LEAD_SOURCES)[number];

export const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"] as const;

export interface Lead {
  full_name: string;
  email: string;
  message: string;
  subject: string | null;
  source: LeadSource;
  phone: string | null;
  city: string | null;
  project_stage: string | null;
  budget_band: string | null;
  lives_abroad: boolean;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_content: string | null;
  utm_term: string | null;
  referrer: string | null;
}

export type LeadParse =
  | { ok: true; lead: Lead }
  | { ok: false; error: string }
  /** The hidden bot trap was filled in: pretend it worked, store nothing. */
  | { ok: "bot" };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function text(v: unknown, max: number): string | null {
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t ? t.slice(0, max) : null;
}

/** Keeps digits, spaces, +, - and brackets; needs 8 to 15 digits. */
export function normalizePhone(v: unknown): string | null | "invalid" {
  const t = text(v, 30);
  if (!t) return null;
  if (!/^[+\d][\d\s()-]*$/.test(t)) return "invalid";
  const digits = t.replace(/\D/g, "");
  return digits.length >= 8 && digits.length <= 15 ? t : "invalid";
}

/** Turns a submitted body (JSON object) into a clean lead, or says what's wrong. */
export function parseLead(body: Record<string, unknown>): LeadParse {
  if (text(body.website, 200)) return { ok: "bot" };

  const source = LEAD_SOURCES.includes(body.source as LeadSource) ? (body.source as LeadSource) : null;
  if (!source) return { ok: false, error: "Unknown form." };

  const full_name = text(body.full_name, 200);
  if (!full_name) return { ok: false, error: "Please add your name." };

  const email = text(body.email, 320);
  if (!email || !EMAIL_RE.test(email)) return { ok: false, error: "Please check your email address." };

  const phone = normalizePhone(body.phone);
  if (phone === "invalid") return { ok: false, error: "Please check your phone number, with country code if you're outside India." };
  if (source === "quote_check" && !phone) return { ok: false, error: "Please add a phone or WhatsApp number so we can reach you." };

  const message = text(body.message, 5000) ?? (source === "quote_check" ? "Quote check request" : null);
  if (!message) return { ok: false, error: "Please add a message." };

  const stage = text(body.project_stage, 60);
  const budget = text(body.budget_band, 60);

  const lead: Lead = {
    full_name,
    email,
    message,
    subject: text(body.subject, 300),
    source,
    phone,
    city: text(body.city, 120),
    project_stage: PROJECT_STAGES.some((s) => s.value === stage) ? stage : null,
    budget_band: BUDGET_BANDS.some((b) => b.value === budget) ? budget : null,
    lives_abroad: body.lives_abroad === true || body.lives_abroad === "on" || body.lives_abroad === "true",
    utm_source: text(body.utm_source, 120),
    utm_medium: text(body.utm_medium, 120),
    utm_campaign: text(body.utm_campaign, 200),
    utm_content: text(body.utm_content, 200),
    utm_term: text(body.utm_term, 200),
    referrer: text(body.referrer, 500),
  };
  return { ok: true, lead };
}

/** What the database says when a column doesn't exist: PostgREST's code, then Postgres's own. */
export const isMissingColumn = (code: string | undefined) => code === "PGRST204" || code === "42703";

/**
 * A lead for a database without migration 0024, which only knows name, email,
 * subject, message and source. The other answers go at the end of the message.
 */
export function basicLead({ full_name, email, subject, message, source, ...extra }: Lead) {
  const answers = Object.entries(extra)
    .filter(([, v]) => v)
    .map(([k, v]) => `${k.replace(/_/g, " ")}: ${v === true ? "yes" : v}`);
  const tail = answers.length ? `\n\n${answers.join("\n")}` : "";
  return { full_name, email, subject, source, message: message.slice(0, 5000 - tail.length) + tail };
}

/**
 * A fixed-window limiter kept in memory. On a serverless host each warm
 * instance has its own memory, so this slows a single spammer down rather
 * than guaranteeing a hard cap; the database's length checks bound the rest.
 */
export function createRateLimiter({ limit, windowMs }: { limit: number; windowMs: number }) {
  const hits = new Map<string, { count: number; resetAt: number }>();
  return function allow(key: string, now = Date.now()): boolean {
    if (hits.size > 5000) {
      for (const [k, v] of hits) if (v.resetAt <= now) hits.delete(k);
    }
    const entry = hits.get(key);
    if (!entry || entry.resetAt <= now) {
      hits.set(key, { count: 1, resetAt: now + windowMs });
      return true;
    }
    entry.count += 1;
    return entry.count <= limit;
  };
}

/** WhatsApp click-to-chat link for an Indian or international number, or null. */
export function whatsappLink(phone: string | null | undefined): string | null {
  if (!phone) return null;
  let digits = phone.replace(/\D/g, "");
  if (digits.length === 10) digits = `91${digits}`; // a bare Indian mobile number
  return digits.length >= 8 ? `https://wa.me/${digits}` : null;
}
