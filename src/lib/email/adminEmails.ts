/**
 * Emails to the SOS admin mailbox: an alert for every new lead, and a daily
 * digest of anything waiting on a person. Pure functions, so they're tested
 * without a database or email provider.
 */
import { BUDGET_BANDS, PROJECT_STAGES, labelFor } from "@/config/offers";
import { formatInr } from "@/lib/data/format";
import type { Lead } from "@/lib/leads";
import type { Email } from "./send";

/** The central admin inbox. Falls back to the public contact address. */
export function adminInbox(): string | null {
  return process.env.ADMIN_EMAIL || process.env.NEXT_PUBLIC_CONTACT_EMAIL || null;
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

function rows(pairs: [string, string | null | undefined][]) {
  const kept = pairs.filter(([, v]) => v);
  return {
    text: kept.map(([k, v]) => `${k}: ${v}`).join("\n"),
    html:
      `<table style="border-collapse:collapse;font-family:Arial,sans-serif;font-size:14px">` +
      kept
        .map(
          ([k, v]) =>
            `<tr><td style="padding:4px 12px 4px 0;color:#666;vertical-align:top">${escapeHtml(k)}</td><td style="padding:4px 0">${escapeHtml(String(v)).replace(/\n/g, "<br>")}</td></tr>`
        )
        .join("") +
      `</table>`,
  };
}

/** WhatsApp click-to-chat link for an Indian or international number, or null. */
export function whatsappLink(phone: string | null | undefined): string | null {
  if (!phone) return null;
  let digits = phone.replace(/\D/g, "");
  if (digits.length === 10) digits = `91${digits}`; // a bare Indian mobile number
  return digits.length >= 8 ? `https://wa.me/${digits}` : null;
}

const SOURCE_LABEL: Record<Lead["source"], string> = {
  quote_check: "Quote check page",
  platter: "Platter page form",
  us: "Us page form",
};

export function buildLeadAlertEmail(lead: Lead, to: string, siteUrl: string): Email {
  const campaign = [lead.utm_source, lead.utm_medium, lead.utm_campaign].filter(Boolean).join(" / ");
  const wa = whatsappLink(lead.phone);
  const t = rows([
    ["Name", lead.full_name],
    ["Email", lead.email],
    ["Phone", lead.phone],
    ["WhatsApp", wa],
    ["City", lead.city],
    ["Lives abroad", lead.lives_abroad ? "Yes" : null],
    ["Stage", lead.project_stage ? labelFor(PROJECT_STAGES, lead.project_stage) : null],
    ["Budget", lead.budget_band ? labelFor(BUDGET_BANDS, lead.budget_band) : null],
    ["Subject", lead.subject],
    ["Message", lead.message],
    ["Came from", SOURCE_LABEL[lead.source]],
    ["Ad campaign", campaign || null],
    ["Ad variant", lead.utm_content],
    ["Referrer", lead.referrer],
  ]);
  const who = lead.city ? `${lead.full_name}, ${lead.city}` : lead.full_name;
  return {
    to,
    subject: `New lead: ${who}${lead.source === "quote_check" ? " (quote check)" : ""}`,
    text: `${t.text}\n\nReply within a day. All leads: ${siteUrl}/dashboard/admin/leads`,
    html:
      `<p style="font-family:Arial,sans-serif">A new lead just came in. Reply within a day.</p>${t.html}` +
      `<p style="font-family:Arial,sans-serif"><a href="${escapeHtml(siteUrl)}/dashboard/admin/leads">Open all leads</a></p>`,
  };
}

export interface WaitingUpiSession {
  id: string;
  title: string | null;
  clientName: string;
  expertName: string;
  amountInr: number | null;
  startsAt: string | null;
  createdAt: string;
}

export interface DigestInput {
  newLeads: { full_name: string; city: string | null; source: string; created_at: string }[];
  waitingUpi: WaitingUpiSession[];
  siteUrl: string;
}

/** The daily admin digest, or null when there's nothing to report. */
export function buildAdminDigestEmail(d: DigestInput, to: string): Email | null {
  if (d.newLeads.length === 0 && d.waitingUpi.length === 0) return null;

  const leadLines = d.newLeads.map((l) => `- ${l.full_name}${l.city ? `, ${l.city}` : ""} (${l.source.replace("_", " ")})`);
  const upiLines = d.waitingUpi.map(
    (s) =>
      `- ${s.clientName} with ${s.expertName}: ${s.title ?? "Session"}, ${formatInr(s.amountInr)}` +
      (s.startsAt ? `, starts ${new Date(s.startsAt).toISOString().slice(0, 16).replace("T", " ")} UTC` : "")
  );

  const parts: string[] = [];
  if (d.newLeads.length) parts.push(`New leads in the last day (${d.newLeads.length}):\n${leadLines.join("\n")}`);
  if (d.waitingUpi.length)
    parts.push(
      `Bookings waiting more than a day for a UPI payment to be confirmed (${d.waitingUpi.length}). ` +
        `Nudge the client to pay or the expert to confirm:\n${upiLines.join("\n")}`
    );

  const text = `${parts.join("\n\n")}\n\nLeads: ${d.siteUrl}/dashboard/admin/leads\nSessions: ${d.siteUrl}/dashboard/admin/sessions`;
  const html =
    `<div style="font-family:Arial,sans-serif;font-size:14px">` +
    parts.map((p) => `<p>${escapeHtml(p).replace(/\n/g, "<br>")}</p>`).join("") +
    `<p><a href="${escapeHtml(d.siteUrl)}/dashboard/admin/leads">Leads</a> · <a href="${escapeHtml(d.siteUrl)}/dashboard/admin/sessions">Sessions</a></p></div>`;

  const bits = [
    d.newLeads.length ? `${d.newLeads.length} new lead${d.newLeads.length === 1 ? "" : "s"}` : null,
    d.waitingUpi.length ? `${d.waitingUpi.length} UPI payment${d.waitingUpi.length === 1 ? "" : "s"} waiting` : null,
  ].filter(Boolean);
  return { to, subject: `SOS daily: ${bits.join(", ")}`, text, html };
}
