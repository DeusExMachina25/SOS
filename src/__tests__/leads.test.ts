import { describe, it, expect } from "vitest";
import { basicLead, createRateLimiter, isMissingColumn, normalizePhone, parseLead } from "@/lib/leads";
import { buildAdminDigestEmail, buildLeadAlertEmail, whatsappLink } from "@/lib/email/adminEmails";

const base = { source: "quote_check", full_name: " Ravi ", email: "ravi@example.com", phone: "+1 (415) 555-0100" };

describe("parseLead", () => {
  it("cleans a valid quote-check lead and keeps only known options", () => {
    const r = parseLead({ ...base, project_stage: "have_quote", budget_band: "bogus", lives_abroad: "on" });
    expect(r.ok).toBe(true);
    if (r.ok !== true) return;
    expect(r.lead.full_name).toBe("Ravi");
    expect(r.lead.project_stage).toBe("have_quote");
    expect(r.lead.budget_band).toBeNull();
    expect(r.lead.lives_abroad).toBe(true);
    expect(r.lead.message).toBe("Quote check request");
  });

  it("asks for a message on the general contact forms", () => {
    expect(parseLead({ source: "us", full_name: "A", email: "a@b.co" })).toEqual({ ok: false, error: "Please add a message." });
  });

  it("refuses unknown forms, bad emails and bad phones", () => {
    expect(parseLead({ ...base, source: "admin" }).ok).toBe(false);
    expect(parseLead({ ...base, email: "not-an-email" }).ok).toBe(false);
    expect(parseLead({ ...base, phone: "call me" }).ok).toBe(false);
  });

  it("flags the honeypot", () => {
    expect(parseLead({ ...base, website: "x" })).toEqual({ ok: "bot" });
  });
});

describe("normalizePhone", () => {
  it("accepts Indian and international numbers and rejects junk", () => {
    expect(normalizePhone("98765 43210")).toBe("98765 43210");
    expect(normalizePhone("+44 20 7946 0958")).toBe("+44 20 7946 0958");
    expect(normalizePhone("12345")).toBe("invalid");
    expect(normalizePhone("")).toBeNull();
  });
});

describe("whatsappLink", () => {
  it("adds India's code to a bare 10-digit mobile", () => {
    expect(whatsappLink("98765 43210")).toBe("https://wa.me/919876543210");
    expect(whatsappLink("+1 415 555 0100")).toBe("https://wa.me/14155550100");
    expect(whatsappLink(null)).toBeNull();
  });
});

describe("createRateLimiter", () => {
  it("allows up to the limit per window, then resets", () => {
    const allow = createRateLimiter({ limit: 2, windowMs: 1000 });
    expect([allow("a", 0), allow("a", 1), allow("a", 2)]).toEqual([true, true, false]);
    expect(allow("b", 2)).toBe(true);
    expect(allow("a", 1001)).toBe(true);
  });
});

describe("admin emails", () => {
  it("escapes lead text in the alert's HTML", () => {
    const r = parseLead({ ...base, full_name: "<script>x</script>" });
    if (r.ok !== true) throw new Error("expected a lead");
    const email = buildLeadAlertEmail(r.lead, "admin@x.test", "https://sos.test");
    expect(email.html).not.toContain("<script>");
    expect(email.text).toContain("WhatsApp: https://wa.me/14155550100");
  });

  it("sends no digest when nothing is waiting", () => {
    expect(buildAdminDigestEmail({ newLeads: [], waitingUpi: [], siteUrl: "" }, "a@x.test")).toBeNull();
  });

  it("summarises leads and waiting UPI payments in the subject", () => {
    const email = buildAdminDigestEmail(
      {
        newLeads: [{ full_name: "Ravi", city: null, source: "quote_check", created_at: "" }],
        waitingUpi: [
          { id: "s", title: "Kitchen", clientName: "Ravi", expertName: "Shravani Reddy", amountInr: 999, startsAt: null, createdAt: "" },
        ],
        siteUrl: "https://sos.test",
      },
      "a@x.test"
    );
    expect(email?.subject).toBe("SOS daily: 1 new lead, 1 UPI payment waiting");
    expect(email?.text).toContain("Ravi with Shravani Reddy: Kitchen");
  });
});

import { canRate } from "@/lib/data/feedback";

describe("canRate", () => {
  const now = Date.parse("2026-12-19T10:00:00Z");
  it("allows completed sessions and ones whose end time has passed", () => {
    expect(canRate({ status: "completed", endsAt: null }, now)).toBe(true);
    expect(canRate({ status: "scheduled", endsAt: "2026-12-19T09:00:00Z" }, now)).toBe(true);
  });
  it("refuses upcoming and cancelled sessions", () => {
    expect(canRate({ status: "scheduled", endsAt: "2026-12-19T11:00:00Z" }, now)).toBe(false);
    expect(canRate({ status: "cancelled", endsAt: "2026-12-01T09:00:00Z" }, now)).toBe(false);
  });
});

describe("saving a lead before migration 0024", () => {
  it("keeps every answer in the message, using only the original columns", () => {
    const r = parseLead({ ...base, city: "Hyderabad", lives_abroad: "on", utm_source: "meta" });
    if (r.ok !== true) throw new Error("expected a valid lead");
    const row = basicLead(r.lead);
    expect(Object.keys(row).sort()).toEqual(["email", "full_name", "message", "source", "subject"]);
    expect(row.message).toContain("phone: +1 (415) 555-0100");
    expect(row.message).toContain("city: Hyderabad");
    expect(row.message).toContain("lives abroad: yes");
    expect(basicLead({ ...r.lead, message: "x".repeat(5000) }).message.length).toBeLessThanOrEqual(5000);
  });

  it("only applies when a column is missing", () => {
    expect(isMissingColumn("PGRST204")).toBe(true);
    expect(isMissingColumn("42501")).toBe(false);
    expect(isMissingColumn(undefined)).toBe(false);
  });
});
