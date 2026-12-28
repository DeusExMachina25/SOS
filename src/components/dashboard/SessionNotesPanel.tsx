"use client";

import { useState } from "react";
import Link from "next/link";
import { ClipboardList, NotebookPen } from "lucide-react";
import {
  BRIEF_MAX,
  FOLLOWUP_MAX,
  canEditBrief,
  canWriteFollowup,
  saveSessionBrief,
  saveSessionFollowup,
  type SessionNotes,
} from "@/lib/data/sessionNotes";
import { formatMessageTime } from "@/lib/data/format";
import type { Session } from "@/lib/data/types";

type Viewer = "client" | "expert";

interface Props {
  viewer: Viewer;
  session: Session;
  notes?: SessionNotes;
  onSaved: (notes: SessionNotes) => void;
}

const label = "font-mono-sos text-[11px] tracking-[0.12em] text-[var(--text-faint)]";
const body = "whitespace-pre-wrap font-inter text-sm leading-relaxed text-[var(--text-primary)]";
const textarea =
  "w-full resize-y border border-[var(--border-strong)] bg-[var(--bg-base)] px-4 py-3 font-inter text-sm text-[var(--text-primary)] outline-none transition-colors focus:border-[var(--color-primary)] placeholder:text-[var(--text-faint)]";
const btn =
  "border border-[var(--border-strong)] bg-[var(--bg-base)] px-4 py-2.5 font-mono-sos text-[11px] tracking-[0.12em] text-[var(--text-primary)] transition-colors hover:border-[var(--color-primary)] disabled:opacity-50";

/**
 * The two pieces of writing on a session: the client's brief (what to check)
 * and the expert's follow-up (the written list of questions promised by the
 * Quote Check). Each side edits only its own part; the other reads it.
 */
export default function SessionNotesPanel({ viewer, session, notes, onSaved }: Props) {
  const brief = notes?.clientBrief ?? "";
  const followup = notes?.expertFollowup ?? "";
  const vault = `/dashboard/${viewer}/vault`;

  return (
    <div className="mt-5 flex flex-col gap-5 border-t border-[var(--border)] pt-5">
      <NoteBlock
        icon={ClipboardList}
        title={viewer === "client" ? "Your brief" : "Client's brief"}
        text={brief}
        updatedAt={notes?.briefUpdatedAt ?? null}
        editable={viewer === "client" && canEditBrief(session)}
        max={BRIEF_MAX}
        placeholder="Which quote should the expert check, and what worries you about it? Put the quote itself in the vault."
        empty={
          viewer === "client"
            ? "No brief. You can't add one once the session has started."
            : "The client didn't write a brief. Check the vault for their quote."
        }
        emptyEditable="Tell your expert what to look at before the call."
        save={async (text) => {
          await saveSessionBrief(session.id, text);
          onSaved({
            sessionId: session.id,
            clientBrief: text.trim() || null,
            briefUpdatedAt: new Date().toISOString(),
            expertFollowup: notes?.expertFollowup ?? null,
            followupUpdatedAt: notes?.followupUpdatedAt ?? null,
          });
        }}
        footer={
          viewer === "client" && canEditBrief(session) ? (
            <Link href={vault} className="font-inter text-xs text-[var(--text-muted)] underline underline-offset-4 hover:text-[var(--text-primary)]">
              Upload the quote to your vault
            </Link>
          ) : null
        }
      />

      <NoteBlock
        icon={NotebookPen}
        title={viewer === "client" ? "Your expert's follow-up" : "Your follow-up"}
        text={followup}
        updatedAt={notes?.followupUpdatedAt ?? null}
        editable={viewer === "expert" && canWriteFollowup(session)}
        max={FOLLOWUP_MAX}
        placeholder={"Questions to put back to the contractor, one per line.\n1. …"}
        empty={
          viewer === "client"
            ? session.status === "cancelled"
              ? "This session was cancelled."
              : "Your expert's written list of questions appears here after the call."
            : session.status === "cancelled"
            ? "This session was cancelled."
            : "You can write the follow-up once the session starts."
        }
        emptyEditable="Write the short list of questions the client should put back to their contractor."
        save={async (text) => {
          await saveSessionFollowup(session.id, text);
          onSaved({
            sessionId: session.id,
            clientBrief: notes?.clientBrief ?? null,
            briefUpdatedAt: notes?.briefUpdatedAt ?? null,
            expertFollowup: text.trim() || null,
            followupUpdatedAt: new Date().toISOString(),
          });
        }}
      />
    </div>
  );
}

function NoteBlock({
  icon: Icon,
  title,
  text,
  updatedAt,
  editable,
  max,
  placeholder,
  empty,
  emptyEditable,
  save,
  footer,
}: {
  icon: typeof ClipboardList;
  title: string;
  text: string;
  updatedAt: string | null;
  editable: boolean;
  max: number;
  placeholder: string;
  empty: string;
  emptyEditable: string;
  save: (text: string) => Promise<void>;
  footer?: React.ReactNode;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(text);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      await save(draft);
      setEditing(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        <h4 className={`${label} flex items-center gap-2`}>
          <Icon size={12} strokeWidth={1.75} aria-hidden /> {title}
        </h4>
        {updatedAt && text && !editing && (
          <span className={label}>{formatMessageTime(updatedAt)}</span>
        )}
      </div>

      {editing ? (
        <div className="flex flex-col gap-2">
          <textarea
            aria-label={title}
            value={draft}
            maxLength={max}
            rows={5}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={placeholder}
            className={textarea}
          />
          <div className="flex items-center justify-between gap-3">
            <span className={label}>{draft.length} / {max}</span>
            <div className="flex gap-2">
              <button type="button" className={btn} disabled={busy} onClick={() => { setDraft(text); setEditing(false); setError(""); }}>
                Cancel
              </button>
              <button type="button" className={`${btn} border-[var(--color-primary)]`} disabled={busy} onClick={submit}>
                {busy ? "Saving…" : "Save"}
              </button>
            </div>
          </div>
        </div>
      ) : text ? (
        <p className={body}>{text}</p>
      ) : (
        <p className="font-inter text-sm text-[var(--text-muted)]">{editable ? emptyEditable : empty}</p>
      )}

      {!editing && editable && (
        <div className="flex flex-wrap items-center gap-4">
          <button type="button" className={btn} onClick={() => { setDraft(text); setEditing(true); }}>
            {text ? "Edit" : "Write"}
          </button>
          {footer}
        </div>
      )}
      {error && <p role="alert" className="font-mono-sos text-xs text-[var(--color-orange)]">{error}</p>}
    </section>
  );
}
