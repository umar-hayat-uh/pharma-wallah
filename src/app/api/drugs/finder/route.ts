import { NextRequest, NextResponse } from "next/server";
import { publicCache, SLOW_UPSTREAM } from "@/lib/http-cache";
import { connectDB } from "@/lib/mongodb";
import DrugFinderCache from "@/lib/models/DrugFinderCache";
import {
    searchRxNormByName,
    getIngredientsForRxcui,
    getAllRelatedConcepts,
} from "@/lib/api/rxnorm";

/**
 * DRUG FINDER — identity/normalization lookup only.
 * Source: RxNorm (NLM) exclusively. No openFDA call here by design —
 * this route answers "what is this drug / what's it related to",
 * not "is it safe". See /api/drugs/adverse-effects for safety data.
 */
/*
 * CDN caching (2026-11-30, performance phase 1). RxNorm identity data changes
 * monthly and the answer depends only on `?q=`, so the CDN keeps it for a day
 * (SLOW_UPSTREAM). Cached: an answer from the MongoDB cache, RxNorm's "no exact
 * match" (both RxNorm calls behind it throw on failure, so it is a real answer),
 * and a live result — but only when the ingredient and related-concept lookups
 * both succeeded, so a half-built result is never kept. Errors are never cached.
 */
const CACHED = { headers: publicCache(SLOW_UPSTREAM) };

export async function GET(req: NextRequest) {
    const { searchParams } = new URL(req.url);
    const query = searchParams.get("q")?.trim();

    if (!query) {
        return NextResponse.json(
            { error: "Missing required query param 'q'" },
            { status: 400 }
        );
    }

    const queryKey = `finder:${query.toLowerCase()}`;

    // MongoDB is only a cache here: without it (no key, or down) the lookup
    // still runs live, it just isn't remembered (caches fail open, CLAUDE.md §6 rule 7).
    const cacheReady = await connectDB().then(() => true, () => false);

    // Check cache
    const cached = cacheReady ? await DrugFinderCache.findOne({ queryKey }).catch(() => null) : null;
    if (cached) {
        return NextResponse.json({ source: "cache", found: true, result: cached }, CACHED);
    }

    let rxnormResult;
    try {
        rxnormResult = await searchRxNormByName(query);
    } catch (err) {
        console.error("RxNorm lookup failed:", err);
        return NextResponse.json(
            { error: "RxNorm service unavailable, try again shortly" },
            { status: 502 }
        );
    }

    if (rxnormResult.exactMatches.length === 0) {
        return NextResponse.json({
            source: "rxnorm",
            found: false,
            suggestions: rxnormResult.suggestions,
            message:
                rxnormResult.suggestions.length > 0
                    ? "No exact match. Did you mean one of these?"
                    : "No match found in RxNorm.",
        }, CACHED);
    }

    const primaryMatch =
        rxnormResult.exactMatches.find((m) => m.tty === "IN") ??
        rxnormResult.exactMatches[0];

    let ingredientNames: string[] = [];
    let relatedBrands: string[] = [];
    let relatedGenerics: string[] = [];
    let doseForms: string[] = [];
    let partial = false;

    try {
        if (primaryMatch.tty === "IN" || primaryMatch.tty === "PIN") {
            ingredientNames = [primaryMatch.name];
        } else {
            const ingredients = await getIngredientsForRxcui(primaryMatch.rxcui);
            ingredientNames = ingredients.map((i) => i.name);
        }
    } catch (err) {
        console.error("RxNorm ingredient lookup failed:", err);
        partial = true;
    }

    try {
        const related = await getAllRelatedConcepts(primaryMatch.rxcui);
        relatedBrands = related.brands;
        relatedGenerics = related.generics;
        doseForms = related.doseForms;
    } catch (err) {
        console.error("RxNorm related-concepts lookup failed:", err);
        partial = true;
    }

    const result = {
        queryKey,
        rxcui: primaryMatch.rxcui,
        matchedName: primaryMatch.name,
        termType: primaryMatch.tty,
        ingredientNames,
        relatedBrands,
        relatedGenerics,
        doseForms,
        source: "rxnorm",
    };

    // Save to cache
    if (cacheReady) await DrugFinderCache.create(result).catch((err) => console.error("[cache] write failed", err));

    return NextResponse.json({
        source: "live",
        found: true,
        result,
        disclaimer:
            "Identity data (names, RxCUI, related brands/generics) is sourced from RxNorm (US National Library of Medicine). It reflects US-registered nomenclature and may not include Pakistan-specific brand names. For safety information (interactions, adverse effects, warnings), use the Adverse Effect Detector.",
    }, partial ? undefined : CACHED);
}