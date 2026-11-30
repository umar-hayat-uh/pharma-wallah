// Path in your project: src/app/api/clinical/pubmed/route.ts
import { NextRequest, NextResponse } from "next/server";
import { searchPubMed, getPubMedAbstract } from "@/lib/api/pubmed";
import { buildCacheKey } from "@/lib/api/cacheKey";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { Ratelimit } from "@upstash/ratelimit";
import { redis } from "@/lib/redis";
import { checkLimit } from "@/lib/rateLimit";
import { publicCache, DAILY_UPSTREAM, SLOW_UPSTREAM } from "@/lib/http-cache";

// Rate limiting is an optimisation, not a dependency: without Upstash keys
// there is no limiter and checkLimit() lets the request through (2026-11-04).
const pubmedRatelimit = redis && new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(10, "1 m"),
});

/*
 * CDN caching (2026-11-30, performance phase 1). The answer depends only on the
 * query string, and the upstream client throws on any failure, so every 200 here
 * is a real answer: it carries publicCache(). PubMed gains new records daily, so an hour, with a day of stale-while-revalidate (DAILY_UPSTREAM). A single abstract (`?pmid=`) never changes and is kept for a day (SLOW_UPSTREAM).
 * A CDN hit skips this function, its rate-limit check and the Supabase cache
 * table read. Errors (429/400/502) are never cached.
 */
export async function GET(req: NextRequest) {
    const { searchParams } = new URL(req.url);
    const query = searchParams.get("q")?.trim();
    const pmid = searchParams.get("pmid"); // optional: fetch a single abstract
    const retmax = Number(searchParams.get("retmax") ?? 10);
    const retstart = Number(searchParams.get("retstart") ?? 0);

    const identifier =
        req.headers.get("x-forwarded-for") ?? req.headers.get("x-real-ip") ?? "anonymous";
    const limited = await checkLimit(pubmedRatelimit, `pubmed:${identifier}`);
    if (!limited.success) {
        return NextResponse.json(
            { error: "Too many requests. Please slow down." },
            { status: 429 }
        );
    }

    // Single-abstract fetch path — not cached, cheap, on-demand from the UI
    if (pmid) {
        try {
            const abstract = await getPubMedAbstract(pmid);
            // getPubMedAbstract() returns null when PubMed fails, so only a real abstract is kept.
            return NextResponse.json({ pmid, abstract }, abstract ? { headers: publicCache(SLOW_UPSTREAM) } : undefined);
        } catch (err) {
            console.error("PubMed abstract fetch error:", err);
            return NextResponse.json({ error: "Failed to fetch abstract" }, { status: 502 });
        }
    }

    if (!query) {
        return NextResponse.json({ error: "Missing required 'q' query param" }, { status: 400 });
    }

    const cacheKey = buildCacheKey("pubmed", { query, retmax, retstart });

    try {
        const { data: cached } = await supabaseAdmin
            .from("pubmed_cache")
            .select("response, expires_at")
            .eq("cache_key", cacheKey)
            .gt("expires_at", new Date().toISOString())
            .maybeSingle();

        if (cached) {
            return NextResponse.json({ ...cached.response, cached: true }, { headers: publicCache(DAILY_UPSTREAM) });
        }

        const result = await searchPubMed(query, { retmax, retstart });

        await supabaseAdmin.from("pubmed_cache").upsert(
            {
                cache_key: cacheKey,
                query,
                response: result,
                result_count: result.totalCount,
            },
            { onConflict: "cache_key" }
        );

        return NextResponse.json({ ...result, cached: false }, { headers: publicCache(DAILY_UPSTREAM) });
    } catch (err) {
        console.error("PubMed route error:", err);
        return NextResponse.json({ error: "Failed to search PubMed" }, { status: 502 });
    }
}