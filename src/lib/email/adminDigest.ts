import "server-only";
import { createSupabaseAdminClient } from "@/utils/supabase/admin";
import { adminInbox, buildAdminDigestEmail, type WaitingUpiSession } from "./adminEmails";
import { sendEmail } from "./send";

const DAY_MS = 86_400_000;

/**
 * Daily note to the admin inbox: leads from the last day, and direct UPI
 * payments the client marked as sent more than a day ago that the expert
 * still hasn't confirmed. Sends nothing when both lists are empty.
 */
export async function sendAdminDigest({ now = new Date() } = {}) {
  const to = adminInbox();
  if (!to) return { digest: "skipped: no ADMIN_EMAIL" };

  const admin = createSupabaseAdminClient();
  const dayAgo = new Date(now.getTime() - DAY_MS).toISOString();

  const [leads, upi] = await Promise.all([
    admin
      .from("inquiries")
      .select("full_name, city, source, created_at")
      .gte("created_at", dayAgo)
      .order("created_at", { ascending: false })
      .limit(100),
    admin
      .from("payments")
      .select("session_id, created_at")
      .eq("method", "upi_direct")
      .eq("status", "processing")
      .lt("created_at", dayAgo)
      .limit(100),
  ]);
  if (leads.error) throw new Error(leads.error.message);
  if (upi.error) throw new Error(upi.error.message);

  const waitingUpi: WaitingUpiSession[] = [];
  const sessionIds = (upi.data ?? []).map((p) => p.session_id);
  if (sessionIds.length) {
    const { data: sessions, error } = await admin
      .from("sessions")
      .select("id, title, amount_inr, starts_at, created_at, client_id, expert_id, status")
      .in("id", sessionIds);
    if (error) throw new Error(error.message);
    const live = (sessions ?? []).filter((s) => s.status !== "cancelled");
    const ids = [...new Set(live.flatMap((s) => [s.client_id, s.expert_id]).filter(Boolean))];
    const { data: people } = ids.length
      ? await admin.from("profiles").select("id, full_name").in("id", ids)
      : { data: [] as { id: string; full_name: string | null }[] };
    const name = (id: string | null) => people?.find((p) => p.id === id)?.full_name || "Unknown";
    for (const s of live) {
      waitingUpi.push({
        id: s.id,
        title: s.title,
        clientName: name(s.client_id),
        expertName: name(s.expert_id),
        amountInr: s.amount_inr,
        startsAt: s.starts_at,
        createdAt: s.created_at,
      });
    }
  }

  const email = buildAdminDigestEmail(
    { newLeads: leads.data ?? [], waitingUpi, siteUrl: (process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/$/, "") },
    to
  );
  if (!email) return { digest: "nothing to report" };
  return { digest: (await sendEmail(email)) ? "sent" : "failed" };
}
