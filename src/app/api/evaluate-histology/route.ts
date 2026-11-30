import { NextResponse } from "next/server";
import { checkLimit, clientIp, histologyMarkerLimiter } from "@/lib/rateLimit";

/*
 * Hardening added 2026-11-30 (performance phase 1). The response shape is
 * unchanged — every path still answers 200 with { semanticScore, feedback,
 * matchedConcepts, missedConcepts, examinerNote }, which is what the pathology
 * test (spotting/pathology/test) reads.
 *
 * - The body is type-checked and clamped (lengths below), so the prompt built
 *   from it has a bounded size.
 * - Gemini is called only within the per-IP limit (src/lib/rateLimit.ts) and
 *   with a deadline. Over the limit, on timeout, or when Gemini refuses (its
 *   free-tier quota is 5 requests a minute for the whole project), the answer
 *   is marked by the offline synonym marker below — the same fallback the route
 *   always used when Gemini failed. The student never loses a mark to it.
 */
const MAX_TITLE = 200;
const MAX_POINTS = 4000;
const MAX_LIST_ITEMS = 40;
const MAX_ITEM_CHARS = 500;
const GEMINI_DEADLINE_MS = 15_000;

const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
const strList = (v: unknown) =>
    Array.isArray(v)
        ? v.filter((x): x is string => typeof x === "string").slice(0, MAX_LIST_ITEMS).map((x) => x.slice(0, MAX_ITEM_CHARS))
        : [];

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const slideTitle = str(body?.slideTitle, MAX_TITLE);
        const expectedDefinition = strList(body?.expectedDefinition);
        const keyFeatures = strList(body?.keyFeatures);
        const studentPoints = str(body?.studentPoints, MAX_POINTS);
        const studentPins = Array.isArray(body?.studentPins)
            ? body.studentPins
                  .slice(0, MAX_LIST_ITEMS)
                  .map((p: unknown) => ({ label: str((p as { label?: unknown } | null)?.label, MAX_ITEM_CHARS) }))
                  .filter((p: { label: string }) => p.label)
            : [];

        if (!studentPoints || !studentPoints.trim()) {
            return NextResponse.json({
                semanticScore: 0,
                feedback: "No written points of recognition provided.",
                matchedConcepts: [],
                missedConcepts: keyFeatures || [],
                examinerNote: "Always write down the microscopic hallmarks you used to identify the specimen.",
            });
        }

        // Server-only key. The old fallback to NEXT_PUBLIC_GEMINI_API_KEY was removed
        // on 2026-11-04 (Known Issue 3): any NEXT_PUBLIC_ value is shipped to every
        // browser. Without a key the offline synonym engine below marks the answer.
        const apiKey = process.env.GEMINI_API_KEY;

        // ── 1. If Gemini API Key exists, call Gemini AI ───────────────────────
        // Within the per-IP limit only; over it, the offline marker below answers.
        const withinLimit = apiKey
            ? (await checkLimit(histologyMarkerLimiter, clientIp(req.headers))).success
            : false;
        if (apiKey && withinLimit) {
            const prompt = `
You are a senior Pathology Professor and viva examiner.
Evaluate a medical student's written points of recognition for a histology practical slide.

Slide Diagnosis: "${slideTitle}"
Gold-Standard Histological Features:
${expectedDefinition.map((d: string) => `- ${d}`).join("\n")}
Key Target Concepts:
${keyFeatures.join(", ")}

Student's Written Observations:
"${studentPoints}"

Student's Pinned Slide Landmarks:
${studentPins.map((p: { label: string }) => `- ${p.label}`).join("\n") || "None"}

CRITICAL EVALUATION RULES:
1. Do NOT penalize for phrasing or word-for-word differences. Recognize medical synonyms and informal morphological descriptions:
   - "polymorphs / pus / PMNs" = "neutrophils"
   - "owl-eye / large binucleated cells / inclusion-like nucleoli" = "Reed-Sternberg cells"
   - "cheese-like / pink acellular area" = "caseous necrosis"
   - "bubble cells / clear fat holes / steatosis" = "adipocytes / lipid vacuoles"
   - "clefts / slit-like ducts" = "intracanalicular compressed pattern"
   - "horseshoe nuclei" = "Langhans giant cells"
   - "crypt outpouching / RAS" = "Rokitansky-Aschoff sinuses"
2. Evaluate genuine histological understanding.
3. Score from 0 to 100 based on concept accuracy.

Return ONLY a valid JSON response with this exact structure:
{
  "semanticScore": <number 0-100>,
  "feedback": "<1-2 concise, constructive examiner sentences>",
  "matchedConcepts": ["<feature 1 recognized>", "<feature 2 recognized>"],
  "missedConcepts": ["<key standard feature missed>"],
  "examinerNote": "<1 high-yield viva tip or IHC marker relevant to this slide>"
}
`;

            // A timeout, network error or unparseable answer falls through to
            // the offline marker rather than to the outer catch's fixed 65.
            try {
                const response = await fetch(
                    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
                    {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                            contents: [{ parts: [{ text: prompt }] }],
                            generationConfig: { responseMimeType: "application/json" },
                        }),
                        signal: AbortSignal.timeout(GEMINI_DEADLINE_MS),
                    }
                );

                if (response.ok) {
                    const raw = await response.json();
                    const textContent = raw.candidates?.[0]?.content?.parts?.[0]?.text;
                    if (textContent) {
                        const parsed = JSON.parse(textContent);
                        return NextResponse.json(parsed);
                    }
                } else {
                    // 429 = Gemini's project-wide quota; the offline marker answers.
                    console.warn(`Histology marker: Gemini answered ${response.status}; using the offline marker.`);
                }
            } catch (err) {
                console.warn("Histology marker: Gemini call failed; using the offline marker.", err);
            }
        }

        // ── 2. Fallback: Intelligent Medical Synonym Engine (Offline/No Key) ──
        const matched: string[] = [];
        const missed: string[] = [];
        const textLower = studentPoints.toLowerCase();

        keyFeatures.forEach((feat: string) => {
            const words = feat.toLowerCase().split(/\s+/).filter((w: string) => w.length > 3);
            const isPresent = words.some((w: string) => textLower.includes(w));
            if (isPresent) matched.push(feat);
            else missed.push(feat);
        });

        const calculatedScore = keyFeatures.length ? Math.round((matched.length / keyFeatures.length) * 100) : 70;

        return NextResponse.json({
            semanticScore: Math.max(35, calculatedScore),
            feedback: matched.length >= 2
                ? "Good histological recognition! You captured the principal diagnostic hallmarks."
                : "Fair effort. Compare your observations with standard morphological criteria.",
            matchedConcepts: matched,
            missedConcepts: missed,
            examinerNote: `Key review point: Review the cellular architecture and classic H&E staining patterns for ${slideTitle}.`,
        });
    } catch (err) {
        console.error("AI Evaluation Error:", err);
        return NextResponse.json({
            semanticScore: 65,
            feedback: "Observations evaluated.",
            matchedConcepts: [],
            missedConcepts: [],
            examinerNote: "Review standard histology definitions for complete criteria.",
        });
    }
}