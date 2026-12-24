import { siteUrl } from "@/lib/siteUrl";
import { NextRequest, NextResponse, after } from "next/server";
import { createSupabaseServerClient } from "@/utils/supabase/server";
import { basicLead, createRateLimiter, isMissingColumn, parseLead } from "@/lib/leads";
import { adminInbox, buildLeadAlertEmail } from "@/lib/email/adminEmails";
import { sendEmail } from "@/lib/email/send";

export const dynamic = "force-dynamic";

/** 5 submissions per visitor address per 10 minutes, per server instance. */
const allow = createRateLimiter({ limit: 5, windowMs: 10 * 60_000 });

function clientIp(request: NextRequest) {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown";
}

/**
 * Public contact and lead forms post here. The server checks the fields,
 * slows down repeat senders, saves the lead (the database's insert rule still
 * applies), then emails the admin inbox straight away so no lead sits unseen.
 */
export async function POST(request: NextRequest) {
  if (!allow(clientIp(request))) {
    return NextResponse.json({ error: "Too many messages in a short time. Please wait a few minutes." }, { status: 429 });
  }

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Invalid form." }, { status: 400 });

  const parsed = parseLead(body);
  if (parsed.ok === "bot") return NextResponse.json({ ok: true });
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });

  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) {
    return NextResponse.json({ error: "The form isn't connected yet." }, { status: 503 });
  }

  const supabase = await createSupabaseServerClient();
  let { error } = await supabase.from("inquiries").insert(parsed.lead);
  if (error && isMissingColumn(error.code)) {
    // The live database hasn't had migration 0024 yet. Keep the lead rather than lose it.
    console.error("Run migration 0024 on this database: lead saved in the old shape.", error.message);
    ({ error } = await supabase.from("inquiries").insert(basicLead(parsed.lead)));
  }
  if (error) {
    console.error("Lead insert failed", error.message);
    return NextResponse.json({ error: "That didn't send." }, { status: 500 });
  }

  const to = adminInbox();
  if (to) {
    after(() => sendEmail(buildLeadAlertEmail(parsed.lead, to, siteUrl())));
  }
  return NextResponse.json({ ok: true });
}
