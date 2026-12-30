"use client";

import { usePathname } from "next/navigation";
import { whatsappChatUrl } from "@/lib/site";

/** Pages where a floating button would sit on top of tools or forms the visitor is using. */
const HIDDEN_ON = ["/dashboard", "/sketch", "/login", "/auth"];

/** The first message typed in for the visitor, so the chat opens with context. */
export function whatsappGreeting(pathname: string): string {
  if (pathname.startsWith("/quote-check")) return "Hi SOS, I'd like a Quote Check on my interior quote.";
  if (pathname.startsWith("/platter")) return "Hi SOS, I have a question about your services.";
  return "Hi SOS, I have a question about my home project.";
}

/**
 * Floating "Chat on WhatsApp" button on the public site.
 *
 * Shows only when NEXT_PUBLIC_WHATSAPP_NUMBER is set (see src/lib/site.ts),
 * so a deployment without a number simply has no button.
 * Phone: round icon button. Laptop: icon plus the words "Chat on WhatsApp".
 */
export default function WhatsAppButton({ number }: { number?: string }) {
  const pathname = usePathname() ?? "/";
  if (HIDDEN_ON.some((p) => pathname.startsWith(p))) return null;

  const href = whatsappChatUrl(whatsappGreeting(pathname), number);
  if (!href) return null;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener"
      aria-label="Chat with SOS on WhatsApp"
      className="sos-whatsapp fixed bottom-5 right-5 md:bottom-28 md:right-8 z-[90] flex items-center gap-2.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg-overlay)] p-3.5 md:px-5 md:py-3 text-[var(--text-primary)] shadow-[0_8px_30px_rgba(0,0,0,0.25)] backdrop-blur-xl transition-[transform,border-color] duration-200 hover:-translate-y-0.5 hover:border-[var(--color-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)]"
    >
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" className="shrink-0 fill-[#25D366]">
        <path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.22 3.08.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.7.63.71.23 1.36.2 1.87.12.57-.08 1.76-.72 2-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35M12.05 21.5h-.01a9.4 9.4 0 0 1-4.8-1.31l-.34-.2-3.57.94.95-3.48-.22-.36a9.43 9.43 0 0 1-1.44-5.03c0-5.2 4.23-9.44 9.44-9.44 2.52 0 4.89.99 6.67 2.77a9.37 9.37 0 0 1 2.76 6.68c0 5.2-4.24 9.43-9.44 9.43m8.03-17.47A11.28 11.28 0 0 0 12.05.7C5.79.7.7 5.79.7 12.04c0 2 .52 3.95 1.52 5.67L.6 23.3l5.7-1.5a11.3 11.3 0 0 0 5.75 1.47h.01c6.25 0 11.34-5.09 11.34-11.35 0-3.03-1.18-5.88-3.32-8.02" />
      </svg>
      <span className="hidden md:inline font-mono-sos text-xs font-bold uppercase tracking-widest">Chat on WhatsApp</span>
    </a>
  );
}
