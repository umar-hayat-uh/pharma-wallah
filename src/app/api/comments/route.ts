import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { dbConnect } from "@/lib/mongodb";
import Comment from "@/lib/models/Comment";
import { checkLimit, communityWriteLimiter } from "@/lib/rateLimit";

import { serviceGate } from "@/lib/service-gate";
const PAGE_SIZE = 20;
const MAX_PAGE = 200;
const MAX_UNIT_ID_LENGTH = 200;
// Lesson comments are short notes; the textarea has no limit of its own.
const MAX_TEXT_LENGTH = 2000;

// ---------- per-instance backstop ----------
// The real limit is the shared Upstash limiter in POST (it survives cold starts
// and spans instances). This Map only matters when Redis is not configured,
// where checkLimit() fails open.
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();
const LIMIT = 5;
const WINDOW_MS = 60 * 60 * 1000;

function isRateLimited(userId: string): boolean {
  const now = Date.now();
  const entry = rateLimitMap.get(userId);
  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(userId, { count: 1, resetAt: now + WINDOW_MS });
    return false;
  }
  if (entry.count >= LIMIT) return true;
  entry.count++;
  return false;
}

// ---------- GET /api/comments ----------
export async function GET(req: NextRequest) {
    const off = serviceGate("supabase", "mongo");
    if (off) return off;

  const url = new URL(req.url);
  const unitId = url.searchParams.get("unit");
  const rawPage = Number(url.searchParams.get("page") ?? "0");
  const page = Number.isFinite(rawPage) ? Math.min(Math.max(Math.trunc(rawPage), 0), MAX_PAGE) : 0;

  if (!unitId || unitId.length > MAX_UNIT_ID_LENGTH) return NextResponse.json({ comments: [], hasMore: false });

  await dbConnect();
  // One query, not countDocuments + find: ask for one row more than a page and
  // use its presence as `hasMore` (2026-11-30).
  const rows = await Comment.find({ unitId })
    .sort({ createdAt: -1 })
    .skip(page * PAGE_SIZE)
    .limit(PAGE_SIZE + 1)
    .lean();

  return NextResponse.json({
    comments: rows.slice(0, PAGE_SIZE),
    hasMore: rows.length > PAGE_SIZE,
  });
}

// ---------- POST /api/comments ----------
export async function POST(req: NextRequest) {
    const off = serviceGate("supabase", "mongo");
    if (off) return off;

  // 1. Create a Supabase server client using the App Router cookies
  const cookieStore = cookies();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return cookieStore.get(name)?.value;
        },
      },
    }
  );

  // 2. Get the user
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // 3. Rate limit — the shared limiter (own key space), then the backstop.
  const { success } = await checkLimit(communityWriteLimiter, `comments:${user.id}`);
  if (!success || isRateLimited(user.id)) {
    return NextResponse.json(
      { error: "Too many comments. Please try again later." },
      { status: 429 }
    );
  }

  // 4. Parse body
  let body: { unitId?: unknown; text?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const { unitId, text } = body;
  if (typeof unitId !== "string" || typeof text !== "string" || !unitId || text.trim().length === 0) {
    return NextResponse.json({ error: "Missing fields" }, { status: 400 });
  }
  if (unitId.length > MAX_UNIT_ID_LENGTH || text.trim().length > MAX_TEXT_LENGTH) {
    return NextResponse.json(
      { error: `Comments are limited to ${MAX_TEXT_LENGTH} characters.` },
      { status: 400 }
    );
  }

  // 5. Save to MongoDB
  await dbConnect();
  const comment = await Comment.create({
    unitId,
    authorId: user.id,
    authorName:
      user.user_metadata?.full_name ||
      user.email?.split("@")[0] ||
      "Student",
    authorAvatar: user.user_metadata?.avatar_url || undefined,
    text: text.trim(),
    createdAt: new Date(),
  });

  return NextResponse.json({ comment }, { status: 201 });
}