"use client";

import { useEffect, useState } from "react";
import { MessageCircle } from "lucide-react";
import { LEAD_STATUSES, leadsByCampaign, listLeads, updateLead, type AdminLead, type LeadStatus } from "@/lib/data/admin";
import { BUDGET_BANDS, PROJECT_STAGES, labelFor } from "@/config/offers";
import { whatsappLink } from "@/lib/leads";

const STATUS_LABEL: Record<LeadStatus, string> = { new: "New", contacted: "Contacted", booked: "Booked", closed: "Closed" };

/** Every contact and quote-check form, newest first, with which ad brought it. */
export default function AdminLeadsPage() {
  const [leads, setLeads] = useState<AdminLead[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<LeadStatus | "all">("new");
  const [notes, setNotes] = useState<Record<string, string>>({});

  useEffect(() => {
    listLeads()
      .then(setLeads)
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load leads"))
      .finally(() => setLoading(false));
  }, []);

  const change = async (lead: AdminLead, patch: { status?: LeadStatus; adminNote?: string }) => {
    setError("");
    try {
      await updateLead(lead.id, patch);
      setLeads((prev) =>
        prev.map((l) => (l.id === lead.id ? { ...l, ...(patch.status ? { status: patch.status } : {}), ...(patch.adminNote !== undefined ? { adminNote: patch.adminNote } : {}) } : l))
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update that lead");
    }
  };

  const visible = leads.filter((l) => filter === "all" || l.status === filter);
  const campaigns = leadsByCampaign(leads);

  return (
    <div className="w-full flex flex-col gap-5">
      <div>
        <h1 className="font-display text-3xl font-bold text-[var(--text-primary)]">Leads</h1>
        <p className="font-mono-sos text-[10px] tracking-[0.25em] text-[var(--text-faint)] mt-2">EVERY FORM SENT FROM THE SITE · REPLY WITHIN A DAY</p>
      </div>

      {error && <p role="alert" className="text-sm text-[var(--color-orange)]">{error}</p>}

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        {LEAD_STATUSES.map((s) => (
          <button
            key={s}
            onClick={() => setFilter(s)}
            className={`text-left border p-5 bg-[var(--bg-surface)] ${filter === s ? "border-[var(--text-primary)]" : "border-[var(--border)]"}`}
          >
            <p className="font-mono-sos text-[9px] tracking-[0.25em] text-[var(--text-faint)] mb-4">{STATUS_LABEL[s].toUpperCase()}</p>
            <p className="font-display text-3xl text-[var(--text-primary)]">{leads.filter((l) => l.status === s).length}</p>
          </button>
        ))}
      </div>
      <button onClick={() => setFilter("all")} className="self-start text-xs font-mono-sos tracking-widest uppercase text-[var(--text-muted)] underline underline-offset-4">
        Show all {leads.length}
      </button>

      {loading ? (
        <p className="text-sm text-[var(--text-muted)]">Loading…</p>
      ) : visible.length === 0 ? (
        <p className="text-sm text-[var(--text-muted)]">No leads here.</p>
      ) : (
        <div className="flex flex-col gap-4">
          {visible.map((l) => {
            const wa = whatsappLink(l.phone);
            return (
              <div key={l.id} className="border border-[var(--border)] bg-[var(--bg-surface)] p-5 flex flex-col gap-3">
                <div className="flex flex-wrap justify-between gap-3">
                  <div>
                    <p className="font-display text-lg text-[var(--text-primary)]">
                      {l.fullName}
                      {l.city ? <span className="text-[var(--text-muted)]">, {l.city}</span> : null}
                      {l.livesAbroad ? <span className="ml-2 text-[10px] font-mono-sos tracking-widest text-[var(--color-orange)]">ABROAD</span> : null}
                    </p>
                    <p className="text-xs text-[var(--text-muted)] font-inter">
                      {new Date(l.createdAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })} · {l.source.replace("_", " ")}
                      {l.campaign ? ` · ${l.campaign}` : ""}
                      {l.utmContent ? ` · ${l.utmContent}` : ""}
                    </p>
                  </div>
                  <select
                    aria-label="Lead status"
                    value={l.status}
                    onChange={(e) => change(l, { status: e.target.value as LeadStatus })}
                    className="bg-[var(--bg-base)] border border-[var(--border-strong)] px-3 py-2 text-sm text-[var(--text-primary)] self-start"
                  >
                    {LEAD_STATUSES.map((s) => (
                      <option key={s} value={s}>{STATUS_LABEL[s]}</option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm font-inter text-[var(--text-muted)]">
                  <a className="underline underline-offset-4" href={`mailto:${l.email}`}>{l.email}</a>
                  {l.phone && <a className="underline underline-offset-4" href={`tel:${l.phone.replace(/[^\d+]/g, "")}`}>{l.phone}</a>}
                  {wa && (
                    <a className="flex items-center gap-1 underline underline-offset-4" href={wa} target="_blank" rel="noopener">
                      <MessageCircle size={14} /> WhatsApp
                    </a>
                  )}
                  {l.projectStage && <span>{labelFor(PROJECT_STAGES, l.projectStage)}</span>}
                  {l.budgetBand && <span>{labelFor(BUDGET_BANDS, l.budgetBand)}</span>}
                </div>
                <p className="text-sm font-inter text-[var(--text-primary)] whitespace-pre-wrap">{l.message}</p>
                <div className="flex gap-2">
                  <input
                    aria-label="Note"
                    value={notes[l.id] ?? l.adminNote ?? ""}
                    onChange={(e) => setNotes((n) => ({ ...n, [l.id]: e.target.value }))}
                    maxLength={2000}
                    placeholder="Note (only admins see this)"
                    className="flex-1 bg-transparent border border-[var(--border-strong)] px-3 py-2 text-sm text-[var(--text-primary)]"
                  />
                  <button
                    onClick={() => change(l, { adminNote: notes[l.id] ?? l.adminNote ?? "" })}
                    className="px-4 py-2 text-xs font-mono-sos tracking-widest uppercase border border-[var(--border-strong)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  >
                    Save
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {campaigns.length > 0 && (
        <div className="border border-[var(--border)] bg-[var(--bg-surface)] p-5">
          <p className="font-mono-sos text-[9px] tracking-[0.25em] text-[var(--text-faint)] mb-4">WHICH ADS BRING LEADS</p>
          <table className="w-full text-sm font-inter text-[var(--text-muted)]">
            <thead>
              <tr className="text-left text-[var(--text-faint)]"><th className="py-1 font-normal">Campaign</th><th className="py-1 font-normal text-right">Leads</th><th className="py-1 font-normal text-right">Booked</th></tr>
            </thead>
            <tbody>
              {campaigns.map((c) => (
                <tr key={c.campaign} className="border-t border-[var(--border)]">
                  <td className="py-2 text-[var(--text-primary)]">{c.campaign}</td>
                  <td className="py-2 text-right">{c.leads}</td>
                  <td className="py-2 text-right">{c.booked}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
