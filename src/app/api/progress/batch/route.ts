// src/app/api/progress/batch/route.ts
import { createServerSupabaseClient, createServiceSupabaseClient } from "@/lib/supabase-server";
import { NextResponse } from "next/server";
import { progressWriteLimiter, checkLimit } from "@/lib/rateLimit";
import {
  applyProgressEvents,
  invalidateProgressCache,
  ProgressEventValidationError,
  type ProgressEventPayload,
} from "@/lib/progress-server";

import { serviceGate } from "@/lib/service-gate";
const MAX_EVENTS_PER_BATCH = 25;

export async function POST(req: Request) {
    const off = serviceGate("supabase", "supabaseAdmin");
    if (off) return off;

  const userSupabase = await createServerSupabaseClient();
  const { data: { user }, error: authError } = await userSupabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { success } = await checkLimit(progressWriteLimiter, user.id);
  if (!success) {
    return NextResponse.json({ error: "Too many requests, slow down" }, { status: 429 });
  }

  let body: { events?: ProgressEventPayload[] };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (!Array.isArray(body.events)) {
    return NextResponse.json({ error: "events must be an array" }, { status: 400 });
  }

  const events = body.events.slice(0, MAX_EVENTS_PER_BATCH);
  if (events.length === 0) {
    return NextResponse.json({ error: "No events" }, { status: 400 });
  }

  const supabase = await createServiceSupabaseClient();

  // A fixed number of round trips per batch, not ~4 per event — see
  // applyProgressEvents. One result per event: null, or why it failed.
  const results = await applyProgressEvents(supabase, user, events);

  const errors: { index: number; message: string }[] = [];
  results.forEach((reason, i) => {
    if (reason !== null) {
      const message = reason instanceof ProgressEventValidationError ? reason.message : "write failed";
      errors.push({ index: i, message });
      console.error(`[progress batch] event ${i} failed`, reason);
    }
  });

  await invalidateProgressCache(user.id);

  return NextResponse.json({
    success: errors.length < events.length,
    applied: events.length - errors.length,
    failed: errors.length,
    errors: errors.length > 0 ? errors : undefined,
  });
}