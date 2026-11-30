// Path in your project: src/app/api/clinical/medlineplus/route.ts
import { NextRequest, NextResponse } from "next/server";
import { searchMedlinePlus } from "@/lib/api/medlineplus";
import { buildCacheKey } from "@/lib/api/cacheKey";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { Ratelimit } from "@upstash/ratelimit";
import { redis } from "@/lib/redis";
import { checkLimit } from "@/lib/rateLimit";
import { publicCache, SLOW_UPSTREAM } from "@/lib/http-cache";

// Rate limiting is an optimisation, not a dependency: without Upstash keys
// there is no limiter and checkLimit() lets the request through (2026-11-04).
const ratelimit = redis && new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(10, "1 m"),
});


/*
 * CDN caching (2026-11-30, performance phase 1). The answer depends only on the
 * query string, and the upstream client throws on any failure, so every 200 here
 * is a real answer: it carries publicCache(). MedlinePlus health topics change slowly, so a day (SLOW_UPSTREAM).
 * A CDN hit skips this function, its rate-limit check and the Supabase cache
 * table read. Errors (429/400/502) are never cached.
 */
export async function GET(req: NextRequest) {
    const { searchParams } = new URL(req.url);
    const query = searchParams.get("q")?.trim();
    const language = searchParams.get("lang") === "es" ? "es" : "en";
    const retmax = Number(searchParams.get("retmax") ?? 10);

    const identifier =
        req.headers.get("x-forwarded-for") ?? req.headers.get("x-real-ip") ?? "anonymous";
    const limited = await checkLimit(ratelimit, `medlineplus:${identifier}`);
    if (!limited.success) {
        return NextResponse.json(
            { error: "Too many requests. Please slow down." },
            { status: 429 }
        );
    }

    if (!query) {
        return NextResponse.json({ error: "Missing required 'q' query param" }, { status: 400 });
    }

    const cacheKey = buildCacheKey("medlineplus", { query, language, retmax });

    try {
        const { data: cached } = await supabaseAdmin
            .from("medlineplus_cache")
            .select("response, expires_at")
            .eq("cache_key", cacheKey)
            .gt("expires_at", new Date().toISOString())
            .maybeSingle();

        if (cached) {
            return NextResponse.json({ ...cached.response, cached: true }, { headers: publicCache(SLOW_UPSTREAM) });
        }

        const result = await searchMedlinePlus(query, { language, retmax });

        await supabaseAdmin.from("medlineplus_cache").upsert(
            {
                cache_key: cacheKey,
                query,
                language,
                response: result,
                result_count: result.totalCount,
            },
            { onConflict: "cache_key" }
        );

        return NextResponse.json({ ...result, cached: false }, { headers: publicCache(SLOW_UPSTREAM) });
    } catch (err) {
        console.error("MedlinePlus route error:", err);
        return NextResponse.json({ error: "Failed to search MedlinePlus" }, { status: 502 });
    }
}