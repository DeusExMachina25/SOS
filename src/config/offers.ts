/**
 * What SOS sells to homeowners, in one place, so the ad landing page, emails
 * and docs never disagree about the price or what's included.
 *
 * Change the price here (or per deployment with NEXT_PUBLIC_QUOTE_CHECK_PRICE_INR)
 * and every page that shows it updates.
 */
const envPrice = Number(process.env.NEXT_PUBLIC_QUOTE_CHECK_PRICE_INR);

export const QUOTE_CHECK = {
  name: "Quote Check",
  /** Pilot price in rupees for one homeowner quote check. */
  priceInr: Number.isFinite(envPrice) && envPrice > 0 ? envPrice : 2499,
  minutes: 45,
  /** How soon we promise to get back to a new lead. */
  replyWithinHours: 24,
  includes: [
    "An architect reads your contractor's or interior firm's quote line by line before the call",
    "A 45-minute video call to walk you through what looks overpriced, vague or missing",
    "A short written list of questions to put back to your contractor",
    "Your drawings and quote stay private to you and your expert",
  ],
} as const;

/** Options on the lead form. Short values are stored; labels are shown. */
export const PROJECT_STAGES = [
  { value: "planning", label: "Still planning" },
  { value: "have_quote", label: "I have a quote in hand" },
  { value: "comparing", label: "Comparing two or more quotes" },
  { value: "work_started", label: "Work has started" },
] as const;

export const BUDGET_BANDS = [
  { value: "under_10l", label: "Under ₹10 lakh" },
  { value: "10_25l", label: "₹10 to 25 lakh" },
  { value: "25_50l", label: "₹25 to 50 lakh" },
  { value: "50l_1cr", label: "₹50 lakh to 1 crore" },
  { value: "over_1cr", label: "Over ₹1 crore" },
] as const;

export function labelFor(list: readonly { value: string; label: string }[], value: string | null | undefined) {
  return list.find((o) => o.value === value)?.label ?? value ?? "";
}
