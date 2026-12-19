import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  // Outside a real request there is no "after the response"; run it now.
  after: (fn: () => unknown) => {
    void fn();
  },
}));
vi.mock("@/utils/supabase/server", () => ({ createSupabaseServerClient: vi.fn() }));
vi.mock("@/lib/email/notifyBookingPaid", () => ({ notifySessionPaid: vi.fn() }));
vi.mock("@/lib/email/reminders", () => ({ sendSessionReminders: vi.fn(async () => ({ due: 1, sent: 2 })) }));
vi.mock("@/lib/email/adminDigest", () => ({ sendAdminDigest: vi.fn(async () => ({ digest: "sent" })) }));
vi.mock("@/lib/email/send", () => ({ emailConfigured: vi.fn(() => true), sendEmail: vi.fn(async () => true) }));

import { NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/utils/supabase/server";
import { notifySessionPaid } from "@/lib/email/notifyBookingPaid";
import { sendSessionReminders } from "@/lib/email/reminders";
import { sendAdminDigest } from "@/lib/email/adminDigest";
import { sendEmail } from "@/lib/email/send";
import { POST as inquiry } from "@/app/api/inquiries/route";
import { POST as confirmed } from "@/app/api/payments/confirmed/route";
import { GET as reminders } from "@/app/api/cron/reminders/route";

const EXPERT = "expert-1";
const CLIENT = "client-1";

function signedInAs(userId: string | null, session: { id: string; client_id: string; expert_id: string } | null) {
  const query = { select: () => query, eq: () => query, maybeSingle: async () => ({ data: session, error: null }) };
  vi.mocked(createSupabaseServerClient).mockResolvedValue({
    auth: { getUser: async () => ({ data: { user: userId ? { id: userId } : null } }) },
    from: () => query,
  } as never);
}

const post = (body: unknown) =>
  new NextRequest("http://localhost/api/payments/confirmed", { method: "POST", body: JSON.stringify(body) });

beforeEach(() => vi.clearAllMocks());

describe("POST /api/payments/confirmed", () => {
  it("asks for the confirmation email when the expert of the session calls", async () => {
    signedInAs(EXPERT, { id: "s1", client_id: CLIENT, expert_id: EXPERT });
    const res = await confirmed(post({ sessionId: "s1" }));
    expect(res.status).toBe(200);
    expect(notifySessionPaid).toHaveBeenCalledWith("s1");
  });

  it("refuses someone who isn't signed in", async () => {
    signedInAs(null, null);
    expect((await confirmed(post({ sessionId: "s1" }))).status).toBe(401);
    expect(notifySessionPaid).not.toHaveBeenCalled();
  });

  it("refuses a session that isn't theirs", async () => {
    signedInAs("stranger", { id: "s1", client_id: CLIENT, expert_id: EXPERT });
    expect((await confirmed(post({ sessionId: "s1" }))).status).toBe(404);
    expect(notifySessionPaid).not.toHaveBeenCalled();
  });

  it("rejects a bad payload", async () => {
    signedInAs(EXPERT, null);
    expect((await confirmed(post({ sessionId: 42 }))).status).toBe(400);
  });
});

describe("GET /api/cron/reminders", () => {
  const call = (auth?: string) =>
    reminders(new NextRequest("http://localhost/api/cron/reminders", { headers: auth ? { authorization: auth } : {} }));

  beforeEach(() => vi.stubEnv("CRON_SECRET", "s3cret-value-for-tests"));
  afterEach(() => vi.unstubAllEnvs());

  it("runs the job for the scheduler's secret", async () => {
    const res = await call("Bearer s3cret-value-for-tests");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ reminders: { due: 1, sent: 2 }, digest: { digest: "sent" } });
    expect(sendSessionReminders).toHaveBeenCalledOnce();
    expect(sendAdminDigest).toHaveBeenCalledOnce();
  });

  it("still sends the admin digest when reminders fail, and reports the failure", async () => {
    vi.mocked(sendSessionReminders).mockRejectedValueOnce(new Error("db down"));
    const res = await call("Bearer s3cret-value-for-tests");
    expect(res.status).toBe(500);
    expect(sendAdminDigest).toHaveBeenCalledOnce();
  });

  it("refuses a missing or wrong secret", async () => {
    expect((await call()).status).toBe(401);
    expect((await call("Bearer nope")).status).toBe(401);
    expect(sendSessionReminders).not.toHaveBeenCalled();
  });

  it("refuses everything when no secret is configured", async () => {
    vi.stubEnv("CRON_SECRET", "");
    expect((await call("Bearer ")).status).toBe(401);
    expect(sendSessionReminders).not.toHaveBeenCalled();
  });
});

describe("POST /api/inquiries", () => {
  const inserted: unknown[] = [];
  const send = (body: unknown, ip = "1.2.3.4") =>
    inquiry(
      new NextRequest("http://localhost/api/inquiries", {
        method: "POST",
        body: JSON.stringify(body),
        headers: { "x-forwarded-for": ip },
      })
    );
  const lead = {
    source: "quote_check",
    full_name: "Asha",
    email: "asha@example.com",
    phone: "98765 43210",
    city: "Pune",
    utm_source: "instagram",
  };

  beforeEach(() => {
    inserted.length = 0;
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://db.test");
    vi.stubEnv("ADMIN_EMAIL", "admin@sos.test");
    vi.mocked(createSupabaseServerClient).mockResolvedValue({
      from: () => ({ insert: async (row: unknown) => (inserted.push(row), { error: null }) }),
    } as never);
  });
  afterEach(() => vi.unstubAllEnvs());

  it("saves a quote-check lead and emails the admin inbox", async () => {
    const res = await send(lead, "10.0.0.1");
    expect(res.status).toBe(200);
    expect(inserted).toHaveLength(1);
    expect(inserted[0]).toMatchObject({ source: "quote_check", phone: "98765 43210", utm_source: "instagram", city: "Pune" });
    expect(vi.mocked(sendEmail).mock.calls[0][0]).toMatchObject({ to: "admin@sos.test" });
    expect(vi.mocked(sendEmail).mock.calls[0][0].subject).toMatch(/^New lead: Asha, Pune/);
  });

  it("rejects a quote-check lead with no phone number", async () => {
    const res = await send({ ...lead, phone: "" }, "10.0.0.2");
    expect(res.status).toBe(400);
    expect(inserted).toHaveLength(0);
  });

  it("pretends to accept a bot (honeypot filled) but stores nothing", async () => {
    const res = await send({ ...lead, website: "spam.example" }, "10.0.0.3");
    expect(res.status).toBe(200);
    expect(inserted).toHaveLength(0);
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("slows down a visitor who sends too many in a row", async () => {
    const codes = [];
    for (let i = 0; i < 7; i++) codes.push((await send(lead, "10.0.0.4")).status);
    expect(codes.slice(0, 5).every((c) => c === 200)).toBe(true);
    expect(codes[6]).toBe(429);
  });
});
