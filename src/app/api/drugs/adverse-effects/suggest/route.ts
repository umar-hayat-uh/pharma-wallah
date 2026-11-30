import { NextRequest, NextResponse } from "next/server";
import { publicCache, SLOW_UPSTREAM } from "@/lib/http-cache";
import { suggestDrugNames } from "@/lib/api/openfda";

/**
 * Lightweight autocomplete for the Adverse Effect Detector search box.
 * GET /api/drugs/adverse-effects/suggest?q=ibu -> [{name, type}, ...]
 */
export async function GET(req: NextRequest) {
    const { searchParams } = new URL(req.url);
    const q = searchParams.get("q")?.trim() ?? "";

    if (q.length < 2) {
        return NextResponse.json({ suggestions: [] });
    }

    try {
        const suggestions = await suggestDrugNames(q);
        // CDN-cached for a day when there is something to show (2026-11-30).
        // An empty list is not cached: the openFDA client turns some upstream
        // failures into an empty list, and that must not be kept.
        return NextResponse.json(
            { suggestions },
            suggestions.length > 0 ? { headers: publicCache(SLOW_UPSTREAM) } : undefined
        );
    } catch (err) {
        console.error("openFDA suggest failed:", err);
        return NextResponse.json({ suggestions: [] });
    }
}