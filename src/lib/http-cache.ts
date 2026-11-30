/**
 * CDN caching for public, read-only API answers (2026-11-30, performance phase 1).
 *
 * Use ONLY on a successful GET whose body depends on nothing but the URL — never
 * on anything that reads the user's session, never on an error, never on a
 * result that was assembled while an upstream call was failing (a cached
 * outage would be served to every visitor until it expired).
 *
 * What the headers do:
 *  - `Cache-Control: public, s-maxage=…, stale-while-revalidate=…` — Netlify's
 *    Next.js adapter turns this into `Netlify-CDN-Cache-Control` for the edge
 *    and gives the browser the same header without s-maxage / swr
 *    (@netlify/plugin-nextjs 5.16.9, dist/run/headers.js). Vercel reads it as is.
 *    A cache hit never invokes the function, the database or the upstream API.
 *  - `Netlify-Vary: query` — every query parameter is part of the cache key.
 *    Netlify's documentation has disagreed over whether function responses vary
 *    on the query string by default; these routes answer different questions per
 *    query (`?q=`, `?view=`, `?mode=`), so it is stated rather than assumed.
 */

/** How long the CDN may serve an answer (seconds), and how long after that a stale copy may be served while it refreshes. */
export interface CachePolicy {
  sMaxAge: number;
  staleWhileRevalidate: number;
}

const HOUR = 60 * 60;
const DAY = 24 * HOUR;

/** Our own reference datasets (MongoDB / Supabase), changed only by a manual import. */
export const REFERENCE_DATA: CachePolicy = { sMaxAge: DAY, staleWhileRevalidate: 7 * DAY };
/** Answers derived from a public upstream that changes slowly (RxNorm, openFDA labels, MedlinePlus). */
export const SLOW_UPSTREAM: CachePolicy = { sMaxAge: DAY, staleWhileRevalidate: 7 * DAY };
/** Search results from a source that gains new records daily (PubMed, ClinicalTrials.gov). */
export const DAILY_UPSTREAM: CachePolicy = { sMaxAge: HOUR, staleWhileRevalidate: DAY };
/** Surveillance statistics (WHO GLASS AMR), re-imported by hand a few times a year. */
export const SURVEILLANCE_DATA: CachePolicy = { sMaxAge: HOUR, staleWhileRevalidate: DAY };

/** Headers for a cacheable public answer. Pass as `NextResponse.json(body, { headers: publicCache(POLICY) })`. */
export function publicCache({ sMaxAge, staleWhileRevalidate }: CachePolicy): Record<string, string> {
  return {
    "Cache-Control": `public, s-maxage=${sMaxAge}, stale-while-revalidate=${staleWhileRevalidate}`,
    "Netlify-Vary": "query",
  };
}
