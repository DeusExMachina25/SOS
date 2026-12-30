/**
 * Single source of truth for company details shown on the site and in the
 * legal pages. Override per deployment with env vars (NEXT_PUBLIC_*), so the
 * real registered details never need a code change.
 */
export const SITE = {
  name: "SOS",
  contactEmail: process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? "hello@sos.com",
  /** Registered business name, as it should appear in the Terms and Privacy Policy. */
  legalName: process.env.NEXT_PUBLIC_LEGAL_NAME ?? "SOS",
  /** Registered office address. Leave empty to omit. */
  address: process.env.NEXT_PUBLIC_LEGAL_ADDRESS ?? "",
  /**
   * How the business is set up, as said in the legal pages, e.g. "a partnership
   * firm of Shravani Reddy and Sudhamshu Reddy". Leave empty to omit.
   */
  legalForm: process.env.NEXT_PUBLIC_LEGAL_FORM ?? "",
  /** Person who answers privacy complaints (DPDP Act grievance contact). */
  grievanceOfficer: process.env.NEXT_PUBLIC_GRIEVANCE_OFFICER ?? "",
  /** WhatsApp support number with country code, digits only (e.g. 919876543210). Leave empty to hide. */
  whatsapp: (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "").replace(/\D/g, ""),
  /** Last time the legal pages were materially revised. */
  legalUpdated: "24 December 2026",
} as const;

/**
 * A wa.me link that opens a chat with the SOS WhatsApp number, with an optional
 * first message typed in for the visitor. Returns null while no number is set,
 * so every WhatsApp link on the site hides itself until NEXT_PUBLIC_WHATSAPP_NUMBER is filled in.
 */
export function whatsappChatUrl(text?: string, number: string = SITE.whatsapp): string | null {
  if (!number) return null;
  return text ? `https://wa.me/${number}?text=${encodeURIComponent(text)}` : `https://wa.me/${number}`;
}
