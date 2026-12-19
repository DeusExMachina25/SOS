import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { emailConfigured } from "@/lib/email/send";
import { sendSessionReminders } from "@/lib/email/reminders";
import { sendAdminDigest } from "@/lib/email/adminDigest";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function sameSecret(given: string | null, expected: string) {
  if (!given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Daily job (scheduled in vercel.json): session reminders to clients and
 * experts, then the admin digest (new leads, UPI payments waiting). Vercel calls it with
 * "Authorization: Bearer <CRON_SECRET>"; anyone else gets 401.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !sameSecret(request.headers.get("authorization"), `Bearer ${secret}`)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!emailConfigured()) return NextResponse.json({ skipped: "Email is not set up" });

  let reminders: Awaited<ReturnType<typeof sendSessionReminders>> | { error: string };
  try {
    reminders = await sendSessionReminders();
  } catch (e) {
    console.error("Reminder job failed", e);
    reminders = { error: "Reminder job failed" };
  }
  // The digest runs even if reminders failed, so the admin still hears about leads.
  let digest: Awaited<ReturnType<typeof sendAdminDigest>> | { error: string };
  try {
    digest = await sendAdminDigest();
  } catch (e) {
    console.error("Admin digest failed", e);
    digest = { error: "Admin digest failed" };
  }
  const failed = "error" in reminders || "error" in digest;
  return NextResponse.json({ reminders, digest }, { status: failed ? 500 : 200 });
}
