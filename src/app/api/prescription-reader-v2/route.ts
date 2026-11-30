import { APICallError, RetryError, generateText } from 'ai';
import { google } from '@ai-sdk/google';
import { NextRequest } from 'next/server';

import { serviceGate } from "@/lib/service-gate";
import { checkLimit, clientIp, prescriptionReaderLimiter } from "@/lib/rateLimit";
export const runtime = 'edge';
export const maxDuration = 60;

const MODEL_NAME = 'gemini-2.5-flash';

/**
 * Hardening added 2026-11-30 (performance phase 1). The response shape is
 * unchanged: `{ success: true, drugs }`, or `{ error }` with a status.
 *
 * - Rate limited per IP (src/lib/rateLimit.ts explains the numbers).
 * - The body is checked: a data-URL photo, at most MAX_IMAGE_CHARS long.
 *   8 M characters is ~6 MB of image — above the 6 MB request ceiling of a
 *   Netlify function, so no request that could reach this route before is
 *   refused by it now.
 * - One deadline for the whole call (GEMINI_DEADLINE_MS, under maxDuration),
 *   so a stalled model is cut off with a sentence instead of by the platform.
 * - `generateText`, not `streamText`: the whole answer was buffered before
 *   replying anyway, and streamText reports a provider failure as an empty
 *   stream, which reached the student as "did not contain a valid JSON array".
 * - At most one retry. The SDK's default is two, so one quota refusal used to
 *   become three paid calls.
 */
const MAX_IMAGE_CHARS = 8_000_000;
const DATA_URL_IMAGE = /^data:image\/[a-z0-9.+-]+;base64,/i;
const GEMINI_DEADLINE_MS = 45_000;

function jsonError(error: string, status: number) {
    return new Response(JSON.stringify({ error }), {
        status,
        headers: { 'Content-Type': 'application/json' },
    });
}

function getPrescriptionPrompt(): string {
    return `You are a clinical pharmacist. Analyze the uploaded prescription image. Extract every drug clearly mentioned.

Return a **valid JSON array** of objects with the following keys. Do NOT include any extra text, markdown formatting, or explanation outside the JSON.

Keys:
- brandName (string – the name written on the prescription, e.g., "Augmentin")
- genericName (string – the active ingredient(s), e.g., "Amoxicillin/Clavulanate")
- indication (string – primary therapeutic use)
- mechanismOfAction (string – brief, one sentence)
- dosageChild (string – typical children's dosage, or "Not specified" if not visible)
- dosageAdult (string – typical adult dosage)
- dosageElderly (string – elderly adjustment or "Same as adult")
- sideEffects (string – common adverse effects, comma separated)

If a dosage is not written on the prescription, provide the standard recommended dosage based on medical knowledge.
If the drug is written as a brand name, convert it to its generic equivalent for the genericName field.
For genericName, use the internationally recognized non‑proprietary name (e.g., "Paracetamol" for "Panadol").

Example output:
[
  {
    "brandName": "Augmentin",
    "genericName": "Amoxicillin/Clavulanate",
    "indication": "Bacterial infections",
    "mechanismOfAction": "Inhibits cell wall synthesis",
    "dosageChild": "25-50 mg/kg/day divided q8h",
    "dosageAdult": "500 mg q8h",
    "dosageElderly": "Same as adult, adjust for renal function",
    "sideEffects": "Diarrhea, rash, nausea"
  }
]

Only include drugs that are legible. Output ONLY the JSON array.`;
}

export async function POST(req: NextRequest) {
    const off = serviceGate("googleAI");
    if (off) return off;

    const { success: allowed } = await checkLimit(prescriptionReaderLimiter, clientIp(req.headers));
    if (!allowed) {
        return jsonError('Too many prescriptions analysed from this connection. Wait a few minutes and try again.', 429);
    }

    let imageBase64: unknown;
    try {
        ({ imageBase64 } = await req.json());
    } catch {
        return jsonError('Missing image data', 400);
    }

    if (!imageBase64 || typeof imageBase64 !== 'string') {
        return jsonError('Missing image data', 400);
    }
    if (imageBase64.length > MAX_IMAGE_CHARS) {
        return jsonError('This photo is too large. Try a smaller or more compressed picture.', 413);
    }
    if (imageBase64.startsWith('data:') && !DATA_URL_IMAGE.test(imageBase64)) {
        return jsonError('Please upload an image file (JPG, PNG or WebP).', 400);
    }

    try {
        const { text: fullText } = await generateText({
            model: google(MODEL_NAME),
            system: 'You are a clinical pharmacist returning JSON only.',
            messages: [
                {
                    role: 'user',
                    content: [
                        { type: 'text', text: getPrescriptionPrompt() },
                        { type: 'image', image: imageBase64 },
                    ],
                },
            ],
            temperature: 0.2,
            maxOutputTokens: 4096,
            maxRetries: 1,
            abortSignal: AbortSignal.timeout(GEMINI_DEADLINE_MS),
        });

        // Fixed regex: [\s\S] matches any character including newlines (ES2017 compatible)
        const jsonMatch = fullText.match(/\[\s*\{[\s\S]*?\}\s*\]/);
        if (!jsonMatch) {
            throw new Error('AI response did not contain a valid JSON array');
        }
        const drugs = JSON.parse(jsonMatch[0]);

        return new Response(JSON.stringify({ success: true, drugs }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
        });
    } catch (error: any) {
        console.error('Prescription reader error:', error);

        // After a retry the SDK wraps the provider's error; look inside it.
        const cause = RetryError.isInstance(error) ? error.lastError : error;
        if (cause?.name === 'TimeoutError' || cause?.name === 'AbortError') {
            return jsonError('The analysis took too long. Try again, or use a clearer, smaller photo.', 504);
        }
        // Gemini's own quota — on the free tier 5 requests a minute for the
        // whole project, so ordinary traffic can reach it. It clears in about a
        // minute; say so rather than "failed".
        if (APICallError.isInstance(cause) && cause.statusCode === 429) {
            return jsonError('The prescription reader is busy right now. Try again in about a minute.', 503);
        }
        if (APICallError.isInstance(cause) && (cause.statusCode ?? 0) >= 500) {
            return jsonError('The analysis service is unavailable right now. Try again shortly.', 502);
        }
        return jsonError(error?.message || 'Failed to analyze prescription', 500);
    }
}
