/**
 * Session notes for the Quote Check: the client's brief before the call and
 * the expert's written follow-up after it. The database decides who may write
 * what and when (0025_session_notes.sql); the helpers here mirror those rules
 * so the page only offers what will be accepted.
 */
import { supabase } from "@/utils/supabase/client";
import type { Session } from "./types";

export const BRIEF_MAX = 4000;
export const FOLLOWUP_MAX = 8000;

export interface SessionNotes {
  sessionId: string;
  clientBrief: string | null;
  briefUpdatedAt: string | null;
  expertFollowup: string | null;
  followupUpdatedAt: string | null;
}

/** The client can change the brief until the session starts. */
export function canEditBrief(s: Pick<Session, "status" | "startsAt">, now = Date.now()) {
  return s.status === "scheduled" && (!s.startsAt || new Date(s.startsAt).getTime() > now);
}

/** The expert can write the follow-up once the session has started, unless it was cancelled. */
export function canWriteFollowup(s: Pick<Session, "status" | "startsAt">, now = Date.now()) {
  if (s.status === "cancelled") return false;
  return s.status === "completed" || (!!s.startsAt && new Date(s.startsAt).getTime() <= now);
}

/** True when the error means the notes table isn't there yet (migration 0025 not run). */
export function isMissingTable(error: { code?: string; message?: string }) {
  if (error.code === "42P01" || error.code === "PGRST205") return true;
  const msg = error.message ?? "";
  return /session_notes/.test(msg) && /exist|schema cache/.test(msg);
}

export interface NotesResult {
  notes: Map<string, SessionNotes>;
  /** False when the database doesn't have session notes yet; the page then hides them. */
  available: boolean;
}

export async function getSessionNotes(sessionIds: string[]): Promise<NotesResult> {
  if (!supabase) return { notes: new Map(), available: false };
  if (sessionIds.length === 0) return { notes: new Map(), available: true };
  const { data, error } = await supabase
    .from("session_notes")
    .select("session_id, client_brief, brief_updated_at, expert_followup, followup_updated_at")
    .in("session_id", sessionIds);
  if (error) {
    if (isMissingTable(error)) return { notes: new Map(), available: false };
    throw new Error(`Failed to load session notes: ${error.message}`);
  }
  return {
    available: true,
    notes: new Map(
      (data ?? []).map((r) => [
        r.session_id,
        {
          sessionId: r.session_id,
          clientBrief: r.client_brief,
          briefUpdatedAt: r.brief_updated_at,
          expertFollowup: r.expert_followup,
          followupUpdatedAt: r.followup_updated_at,
        },
      ])
    ),
  };
}

export async function saveSessionBrief(sessionId: string, brief: string) {
  if (!supabase) throw new Error("Supabase is not configured.");
  const text = brief.trim();
  if (text.length > BRIEF_MAX) throw new Error(`Keep the brief under ${BRIEF_MAX} characters.`);
  const { error } = await supabase.rpc("set_session_brief", { p_session_id: sessionId, p_brief: text });
  if (error) throw new Error(error.message);
}

export async function saveSessionFollowup(sessionId: string, followup: string) {
  if (!supabase) throw new Error("Supabase is not configured.");
  const text = followup.trim();
  if (text.length > FOLLOWUP_MAX) throw new Error(`Keep the follow-up under ${FOLLOWUP_MAX} characters.`);
  const { error } = await supabase.rpc("set_session_followup", { p_session_id: sessionId, p_followup: text });
  if (error) throw new Error(error.message);
}
