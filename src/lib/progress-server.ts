// src/lib/progress-server.ts
// Type-only: the caller passes its own service-role client in.
import type { createServiceSupabaseClient } from "@/lib/supabase-server";
import { redis, progressCacheKey } from "@/lib/redis";

export type ProgressEventPayload = {
  type: "unit" | "flashcard" | "quiz" | "spotting" | "activity";
  [key: string]: unknown;
};

export class ProgressEventValidationError extends Error {}

/** Basic runtime validation per event type — matches the NOT NULL columns in your schema. */
function validateEvent(payload: ProgressEventPayload): void {
  const { type } = payload;
  switch (type) {
    case "unit":
      if (!payload.unitId || typeof payload.unitId !== "string") {
        throw new ProgressEventValidationError("unit event requires unitId");
      }
      break;
    case "flashcard":
      if (!payload.category || typeof payload.category !== "string") {
        throw new ProgressEventValidationError("flashcard event requires category");
      }
      break;
    case "quiz":
      if (typeof payload.score !== "number" || typeof payload.total !== "number") {
        throw new ProgressEventValidationError("quiz event requires numeric score and total");
      }
      if (!payload.quizId || typeof payload.quizId !== "string") {
        throw new ProgressEventValidationError("quiz event requires quizId");
      }
      break;
    case "spotting":
      if (!payload.lessonId || typeof payload.lessonId !== "string") {
        throw new ProgressEventValidationError("spotting event requires lessonId");
      }
      break;
    case "activity":
      // label/href are optional text columns; no hard requirement beyond type.
      break;
    default:
      throw new ProgressEventValidationError(`Unknown event type: ${String(type)}`);
  }
}

export async function invalidateProgressCache(userId: string): Promise<void> {
  if (!redis) return;
  try {
    await redis.del(progressCacheKey(userId));
  } catch (err) {
    console.error("[progress] cache invalidation failed", err);
  }
}

type ServiceClient = Awaited<ReturnType<typeof createServiceSupabaseClient>>;
type ProgressUser = { id: string; email?: string | null; user_metadata?: any };

/**
 * Applies a single progress event: ensures a `progress` row exists, writes the
 * child table, an activity_log row with a human-readable label, and bumps
 * total_time_spent_min. Throws on any failure.
 *
 * A batch of one — the single-event POST route, the osteology submit route and
 * the batched route all go through `applyProgressEvents`, so they can never
 * drift in behaviour.
 */
export async function applyProgressEvent(
  supabase: ServiceClient,
  user: ProgressUser,
  payload: ProgressEventPayload
): Promise<void> {
  const [err] = await applyProgressEvents(supabase, user, [payload]);
  if (err) throw err;
}

/**
 * Applies several progress events with a fixed number of database round trips
 * (2026-11-30, performance Phase 3). It used to be one applyProgressEvent per
 * event, IN ORDER — read `progress`, write the child row, insert activity_log,
 * update `progress` — so a 25-event batch was ~100 sequential round trips.
 *
 * Now, whatever the batch size:
 *   1. read (or create) the user's `progress` row once — this is what had to be
 *      sequential: two events of a brand-new account each inserting a row;
 *   2. child-table writes in parallel (they only need the row's id; upserts on
 *      the same key are order-independent — `completed` is only ever set);
 *   3. ONE activity_log insert for every event whose child write succeeded,
 *      timestamps 1 ms apart so the feed keeps the events' order;
 *   4. ONE `progress` update, adding the time of the events that got this far.
 *
 * Returns one entry per event: null when it was applied, otherwise the error.
 * An event fails exactly when one of its writes fails, as before; a failure at
 * a shared step (1, 3, 4) fails every event that depended on it.
 */
export async function applyProgressEvents(
  supabase: ServiceClient,
  user: ProgressUser,
  events: ProgressEventPayload[]
): Promise<(unknown | null)[]> {
  const errors: (unknown | null)[] = events.map((e) => {
    try {
      validateEvent(e);
      return null;
    } catch (err) {
      return err;
    }
  });
  const pending = () => events.map((_, i) => i).filter((i) => errors[i] === null);
  const failAll = (idx: number[], err: unknown) => idx.forEach((i) => (errors[i] = err));
  if (pending().length === 0) return errors;

  // 1. The user's progress row.
  let progressId: string | undefined;
  let baseTime = 0;
  try {
    const { data: existing, error: fetchErr } = await supabase
      .from("progress")
      .select("id, total_time_spent_min")
      .eq("user_id", user.id)
      .maybeSingle();
    if (fetchErr) throw fetchErr;
    progressId = existing?.id;
    baseTime = existing?.total_time_spent_min || 0;

    if (!progressId) {
      const { data: newProgress, error: insertError } = await supabase
        .from("progress")
        .insert({
          user_id: user.id,
          email: user.email,
          display_name: user.user_metadata?.full_name ?? user.email,
          avatar_url: user.user_metadata?.avatar_url,
        })
        .select("id")
        .single();
      if (insertError) throw insertError;
      progressId = newProgress?.id;
    }
  } catch (err) {
    failAll(pending(), err);
    return errors;
  }

  // 2. Child tables, in parallel. "activity" events have no child table: their
  // activity_log row is written in step 3 with everyone else's.
  const childIdx = pending();
  const settled = await Promise.allSettled(
    childIdx.map((i) => writeChildRow(supabase, progressId!, events[i]))
  );
  settled.forEach((r, k) => {
    if (r.status === "rejected") errors[childIdx[k]] = r.reason;
  });

  // 3. One activity_log insert.
  const logIdx = pending();
  if (logIdx.length > 0) {
    const t0 = Date.now();
    const rows = logIdx.map((i, k) => activityRow(user.id, events[i], new Date(t0 + k).toISOString()));
    const { error } = await supabase.from("activity_log").insert(rows);
    if (error) failAll(logIdx, error);
  }

  // 4. One progress update.
  const doneIdx = pending();
  if (doneIdx.length > 0) {
    const timeToAdd = doneIdx.reduce((sum, i) => {
      const t = events[i].timeSpentMin;
      return sum + (typeof t === "number" ? t : 0);
    }, 0);
    const now = new Date().toISOString();
    const { error: updateErr } = await supabase
      .from("progress")
      .update({ last_active_at: now, total_time_spent_min: baseTime + timeToAdd, updated_at: now })
      .eq("id", progressId);
    if (updateErr) failAll(doneIdx, updateErr);
  }

  return errors;
}

async function writeChildRow(
  supabase: ServiceClient,
  progressId: string,
  payload: ProgressEventPayload
): Promise<void> {
  const { type, ...rest } = payload;
  switch (type) {
    case "unit": {
      const { error } = await supabase.from("unit_progress").upsert(
        {
          progress_id: progressId,
          unit_id: rest.unitId,
          unit_title: rest.unitTitle || "",
          subject: rest.subject || "",
          semester: rest.semester || "",
          last_visited: new Date().toISOString(),
          // Only ever set, never cleared: a plain visit omits the column, so
          // upsert leaves an earlier "read to the end" in place.
          ...(rest.completed === true ? { completed: true } : {}),
        },
        { onConflict: "progress_id, unit_id" }
      );
      if (error) throw error;
      return;
    }
    case "flashcard": {
      const { error } = await supabase.from("flashcard_progress").upsert(
        {
          progress_id: progressId,
          category: rest.category,
          cards_reviewed: 1,
          cards_correct: rest.correct ? 1 : 0,
          last_practiced: new Date().toISOString(),
        },
        { onConflict: "progress_id, category" }
      );
      if (error) throw error;
      return;
    }
    case "quiz": {
      const { error } = await supabase.from("quiz_attempts").insert({
        progress_id: progressId,
        quiz_id: rest.quizId,
        subject: rest.subject,
        score: rest.score,
        total: rest.total,
        time_taken_min: typeof rest.timeTakenMin === "number" ? rest.timeTakenMin : 0,
        attempted_at: new Date().toISOString(),
      });
      if (error) throw error;
      return;
    }
    case "spotting": {
      const { error } = await supabase.from("spotting_progress").upsert(
        {
          progress_id: progressId,
          lesson_id: rest.lessonId,
          category: rest.category,
          last_visited: new Date().toISOString(),
        },
        { onConflict: "progress_id, lesson_id" }
      );
      if (error) throw error;
      return;
    }
    case "activity":
      return;
  }
}

/**
 * The activity_log row for an event. An "activity" event is logged as sent;
 * every other type gets the human-readable label DashboardTabs.tsx's FeedTab
 * renders instead of the raw event type.
 */
export function activityRow(userId: string, payload: ProgressEventPayload, timestamp: string) {
  const { type, ...rest } = payload;
  if (type === "activity") {
    return {
      user_id: userId,
      type: (rest.type as string) || "generic",
      label: (rest.label as string) || "",
      href: (rest.href as string) || "",
      timestamp,
    };
  }
  const activityLabel: Record<string, string> = {
    unit: `${rest.completed === true ? "Finished" : "Visited"}: ${(rest.unitTitle as string) || (rest.unitId as string)}`,
    flashcard: `Practiced flashcards: ${rest.category}`,
    quiz: `Quiz: ${rest.subject} – ${rest.score}/${rest.total}`,
    spotting: `Spotting: ${(rest.lessonTitle as string) || (rest.lessonId as string)}`,
  };
  return {
    user_id: userId,
    type,
    label: activityLabel[type] || type,
    href: (rest.href as string) || "",
    timestamp,
  };
}
