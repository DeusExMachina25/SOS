import { BADGE_CLASS, type PaymentBadge } from "@/lib/data/paymentBadge";

export default function PaymentBadgeChip({ badge, className = "" }: { badge: PaymentBadge; className?: string }) {
  return (
    <div
      title={badge.hint}
      className={`inline-block border px-2.5 py-1 font-mono-sos text-[11px] tracking-[0.12em] ${BADGE_CLASS[badge.tone]} ${className}`}
    >
      {badge.label}
    </div>
  );
}
