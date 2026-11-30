// src/lib/rateLimit.ts
import { Ratelimit } from "@upstash/ratelimit";
import { redis } from "./redis";

/**
 * Upstash's per-limiter analytics, OFF unless UPSTASH_RATELIMIT_ANALYTICS=1
 * (2026-11-30, performance Phase 3). Nothing in this app reads them — they
 * only feed the Upstash console — but with them on, every limit check also
 * schedules analytics writes: more billed Redis commands per request, and on
 * serverless they need a `waitUntil` this code never calls, so they could be
 * cut off anyway. Set the variable to get the console charts back.
 */
export const RATE_LIMIT_ANALYTICS = process.env.UPSTASH_RATELIMIT_ANALYTICS === "1";

export const progressReadLimiter = redis
  ? new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(20, "10 s"),
      analytics: RATE_LIMIT_ANALYTICS,
      prefix: "ratelimit:progress:read",
    })
  : null;

export const progressWriteLimiter = redis
  ? new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(10, "10 s"),
      analytics: RATE_LIMIT_ANALYTICS,
      prefix: "ratelimit:progress:write",
    })
  : null;

/**
 * Fails OPEN, not closed: if Upstash itself is down or errors, we let the
 * request through rather than blocking every user because the rate limiter's
 * backing store is unavailable. The DB write path still has its own
 * validation, so this isn't the only safety net.
 */
export async function checkLimit(
  limiter: Ratelimit | null,
  identifier: string
): Promise<{ success: boolean; remaining: number }> {
  if (!limiter) return { success: true, remaining: Infinity };
  try {
    const { success, remaining } = await limiter.limit(identifier);
    return { success, remaining };
  } catch (err) {
    console.error("[rateLimit] check failed, failing open", err);
    return { success: true, remaining: Infinity };
  }
}
/**
 * Anonymous drug search (`/api/search`). Generous — the encyclopedia debounces
 * keystrokes and caches pages client-side, so a real reader stays far below it;
 * it exists to stop a scraper walking all 12,673 documents.
 */
export const drugSearchLimiter = redis
  ? new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(40, "10 s"),
      analytics: RATE_LIMIT_ANALYTICS,
      prefix: "ratelimit:drugs:search",
    })
  : null;

/**
 * Community writes (posts, comments, reports). Keyed by user id — every write
 * route authenticates first, so there is always one. Tuned to allow a real
 * conversation (a burst of replies) while stopping a script from flooding a
 * thread.
 */
export const communityWriteLimiter = redis
  ? new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(12, "60 s"),
      analytics: RATE_LIMIT_ANALYTICS,
      prefix: "ratelimit:community:write",
    })
  : null;

/**
 * Voting is far chattier than posting — a member scrolling a feed and voting as
 * they go is normal behaviour, so this is deliberately generous. It exists to
 * stop automated vote manipulation, not to pace a reader.
 */
export const communityVoteLimiter = redis
  ? new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(60, "60 s"),
      analytics: RATE_LIMIT_ANALYTICS,
      prefix: "ratelimit:community:vote",
    })
  : null;

/**
 * Anonymous feed reads. The community is public, so an unauthenticated scraper
 * could otherwise walk every post; keyed by IP for signed-out readers.
 */
export const communityReadLimiter = redis
  ? new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(60, "10 s"),
      analytics: RATE_LIMIT_ANALYTICS,
      prefix: "ratelimit:community:read",
    })
  : null;

/**
 * The contact and careers forms (`POST /api/contact`). Anonymous, and every
 * accepted request sends a real email through Resend, so it is tight: a person
 * writing to us sends one or two messages, not a stream.
 */
export const contactLimiter = redis
  ? new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(5, "10 m"),
      analytics: RATE_LIMIT_ANALYTICS,
      prefix: "ratelimit:contact",
    })
  : null;

/**
 * Osteology Lab practice and mock exams (/api/osteology/*). Anonymous, cheap (no
 * database or AI call per request), so generous: a student answering quickly makes
 * one check call every few seconds. Per IP. Stops a script walking the answer checks.
 */
export const osteologyLimiter = redis
  ? new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(90, "60 s"),
      analytics: RATE_LIMIT_ANALYTICS,
      prefix: "ratelimit:osteology",
    })
  : null;

/*
 * Battle Royale (/battle-royale). Several people may share one connection at
 * the stall — a campus network, or the desk's own laptop — so the per-IP
 * limits leave room for a queue while still stopping a script.
 */
const brLimiter = (tokens: number, window: Parameters<typeof Ratelimit.slidingWindow>[1], name: string) =>
  redis
    ? new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(tokens, window), analytics: RATE_LIMIT_ANALYTICS, prefix: `ratelimit:br:${name}` })
    : null;

/** Online registration — each accepted request sends an email. Per IP. */
export const brRegisterLimiter = brLimiter(6, "10 m", "register");
/**
 * Anything that checks a Game Code (check-in, results, starting a battle).
 * The code space is 32⁶ ≈ 10⁹, so 20 guesses per 10 minutes per IP makes
 * guessing someone's code hopeless. Per IP.
 */
export const brCredentialLimiter = brLimiter(20, "10 m", "credentials");
/** Serving and answering inside a running battle. Per attempt token. */
export const brPlayLimiter = brLimiter(90, "60 s", "play");
/**
 * The certificate name search and result-by-name lookup: debounced typing, so
 * a person makes a few calls a second at most. Per IP.
 */
export const brLookupLimiter = brLimiter(60, "60 s", "lookup");
/** The public board, polled by the stall TV and by phones. Per IP. */
export const brLeaderboardLimiter = brLimiter(60, "60 s", "leaderboard");
/** Admin writes, including email sends. Per admin user id. */
export const brAdminLimiter = brLimiter(120, "60 s", "admin");

/*
 * ── The three Gemini vision/marking routes (2026-11-30, performance phase 1) ──
 *
 * /api/prescription-reader-v2, /api/evaluate-histology and /api/scan-colonies
 * were open to the anonymous internet with no limit at all, on a Gemini key
 * whose free tier allows 5 requests per minute FOR THE WHOLE PROJECT (CLAUDE.md
 * Known Issue 0c). One script could take the key's quota away from the AI Guide
 * and every other student. The numbers below are per IP and deliberately
 * generous: a real student never reaches them (one prescription photo, one
 * colony plate or one slide at a time, with a person reading the result in
 * between), and several students on one campus connection share an IP. Google's
 * own 5/min ceiling binds long before these do. They exist to stop a loop, not
 * to ration a student.
 *
 * `analytics: false` on purpose: nothing reads Upstash's analytics, and with it
 * on every limit() call also writes an analytics record.
 */
const aiLimiter = (tokens: number, window: Parameters<typeof Ratelimit.slidingWindow>[1], name: string) =>
  redis
    ? new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(tokens, window), analytics: false, prefix: `ratelimit:ai:${name}` })
    : null;

/** One Gemini vision call per prescription photo. Per IP. */
export const prescriptionReaderLimiter = aiLimiter(10, "10 m", "prescription");
/**
 * One Gemini call per slide answered in the pathology spotting test. Per IP.
 * Over the limit the route marks the answer with its offline marker instead of
 * refusing, so a student never loses a mark to the limiter.
 */
export const histologyMarkerLimiter = aiLimiter(30, "10 m", "histology");
/**
 * Colony counting by photo. The website counts colonies on the device since
 * 2026-09-16; only Android app v1.0–1.2 still call this route. Per IP.
 */
export const colonyScanLimiter = aiLimiter(10, "10 m", "colonies");

/**
 * The caller's IP for per-IP limits. Prefers the header the HOST sets and a
 * visitor cannot forge — Netlify's `x-nf-client-connection-ip`, then the
 * `x-real-ip` Vercel sets — over the first `x-forwarded-for` entry, which a
 * client can prepend its own value to and so walk around a per-IP limit.
 */
export function clientIp(headers: Headers): string {
  const trusted = headers.get("x-nf-client-connection-ip") ?? headers.get("x-real-ip");
  if (trusted?.trim()) return trusted.trim();
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || "unknown";
}
