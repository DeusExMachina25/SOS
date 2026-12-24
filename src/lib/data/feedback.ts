/**
 * Post-session feedback. The database decides who may leave it (only the
 * session's client, once, after the session): see 0024_leads_and_feedback.sql.
 */
import { supabase } from "@/utils/supabase/client";
import type { Session } from "./types";

export interface SessionFeedback {
  sessionId: string;
  rating: number;
  comment: string | null;
  mayQuote: boolean;
}

/** A session can be rated once it's over and wasn't cancelled. */
export function canRate(s: Pick<Session, "status" | "endsAt">, now = Date.now()) {
  if (s.status === "cancelled") return false;
  return s.status === "completed" || (!!s.endsAt && new Date(s.endsAt).getTime() < now);
}

export async function getMyFeedback(sessionIds: string[]): Promise<Map<string, SessionFeedback>> {
  if (!supabase || sessionIds.length === 0) return new Map();
  const { data, error } = await supabase
    .from("session_feedback")
    .select("session_id, rating, comment, may_quote")
    .in("session_id", sessionIds);
  if (error) throw new Error(`Failed to load feedback: ${error.message}`);
  return new Map(
    (data ?? []).map((r) => [r.session_id, { sessionId: r.session_id, rating: r.rating, comment: r.comment, mayQuote: r.may_quote }])
  );
}

export async function submitFeedback(input: { sessionId: string; clientId: string; rating: number; comment: string; mayQuote: boolean }) {
  if (!supabase) throw new Error("Supabase is not configured.");
  const rating = Math.round(input.rating);
  if (rating < 1 || rating > 5) throw new Error("Pick a rating from 1 to 5.");
  const { error } = await supabase.from("session_feedback").insert({
    session_id: input.sessionId,
    client_id: input.clientId,
    rating,
    comment: input.comment.trim().slice(0, 2000) || null,
    may_quote: input.mayQuote,
  });
  if (error) {
    if (error.code === "23505") throw new Error("You've already sent feedback for this session.");
    throw new Error(`Could not send feedback: ${error.message}`);
  }
}
