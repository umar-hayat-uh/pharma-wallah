#!/usr/bin/env node
/**
 * Course preview images → WebP (2026-11-30, performance Phase 2).
 *
 * Why: the unit "preview" infographics under public/previews/ are 2752×1536
 * PNGs — most of them saved with a .jpg extension — at 3–6.5 MB each, and
 * `images.unoptimized` is on (next.config.mjs), so the browser downloaded them
 * as-is. The Physical Pharmacy subject page drew six of them as 144 px-tall
 * card thumbnails: ~31 MB for one page.
 *
 * For every raster under public/previews/ this writes, next to the original:
 *   <name>.webp        the full image, at most FULL_WIDTH px wide
 *                      (skipped when the original already is a WebP that fits)
 *   <name>.thumb.webp  a THUMB_WIDTH px card thumbnail
 *
 * Spotting slides (public/images/spotting/, 2026-11-30): every slide over
 * 300 KB or wider than 1600 px gets a `<name>.webp` sibling at most 1600 px wide
 * at quality 82 — higher than the previews, because identifying the tissue is
 * the whole point. The lessons display a slide at ≤ ~700 CSS px (≤ 1400 device
 * px), so 1600 px loses nothing on screen. Code references the .webp directly.
 *
 * Originals are never modified or deleted. Re-running is cheap: an output newer
 * than its source is skipped. Code points at the .webp paths through
 * `previewSrc()` / `previewThumb()` in src/lib/courses/preview-image.ts.
 *
 *   node scripts/optimize-images.mjs          # write missing / stale outputs
 *   node scripts/optimize-images.mjs --check  # exit 1 if any output is missing
 */
import { readdirSync, statSync, existsSync } from "node:fs";
import { join, extname } from "node:path";
import sharp from "sharp";

const ROOT = new URL("../public/previews/", import.meta.url).pathname;
// Wide enough to keep the infographics' small print readable in the zoom
// dialog on a desktop; a 2752 px original is wider than any screen it is shown on.
const FULL_WIDTH = 1920;
const FULL_QUALITY = 80;
// The subject page's card is ~400 CSS px wide at most → 800 device px at 2×.
const THUMB_WIDTH = 800;
const THUMB_QUALITY = 72;
const RASTER = new Set([".png", ".jpg", ".jpeg", ".webp"]);

const check = process.argv.includes("--check");

function walk(dir, out = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (RASTER.has(extname(e.name).toLowerCase()) && !e.name.endsWith(".thumb.webp")) out.push(p);
  }
  return out;
}

const stale = (out, src) => !existsSync(out) || statSync(out).mtimeMs < statSync(src).mtimeMs;

const sources = walk(ROOT).filter((src) => {
  // A generated full-size .webp is itself a raster in the folder; skip it when
  // a non-WebP original with the same base name exists.
  if (extname(src).toLowerCase() !== ".webp") return true;
  const base = src.slice(0, -5);
  return ![".png", ".jpg", ".jpeg"].some((x) => existsSync(base + x));
});

let wrote = 0, skipped = 0, missing = 0, inBytes = 0, outBytes = 0;
for (const src of sources) {
  const base = src.slice(0, -extname(src).length);
  const meta = await sharp(src).metadata();
  const isWebp = meta.format === "webp" && extname(src).toLowerCase() === ".webp";
  const jobs = [];
  if (!(isWebp && meta.width <= FULL_WIDTH)) {
    jobs.push({ out: base + ".webp", width: FULL_WIDTH, quality: FULL_QUALITY });
  }
  jobs.push({ out: base + ".thumb.webp", width: THUMB_WIDTH, quality: THUMB_QUALITY });

  for (const job of jobs) {
    if (job.out === src) continue; // an oversized WebP original: keep it, never overwrite
    if (!stale(job.out, src)) { skipped++; continue; }
    if (check) { missing++; console.log("missing:", job.out.slice(ROOT.length)); continue; }
    await sharp(src)
      .rotate()
      .resize({ width: job.width, withoutEnlargement: true })
      .webp({ quality: job.quality, effort: 5 })
      .toFile(job.out);
    wrote++;
    inBytes += statSync(src).size;
    outBytes += statSync(job.out).size;
  }
}

/* ── Spotting slides ───────────────────────────────────────────────────── */
const SPOT_ROOT = new URL("../public/images/spotting/", import.meta.url).pathname;
const SPOT_WIDTH = 1600;
const SPOT_QUALITY = 82;
const SPOT_MIN_BYTES = 300 * 1024;
for (const src of walk(SPOT_ROOT)) {
  const ext = extname(src).toLowerCase();
  const out = src.slice(0, -ext.length) + ".webp";
  if (out === src) continue; // a real .webp original
  if (existsSync(out) && !stale(out, src)) { skipped++; continue; }
  const meta = await sharp(src).metadata();
  if (statSync(src).size <= SPOT_MIN_BYTES && meta.width <= SPOT_WIDTH) continue;
  if (check) { missing++; console.log("missing:", out.slice(SPOT_ROOT.length)); continue; }
  await sharp(src)
    .rotate()
    .resize({ width: SPOT_WIDTH, withoutEnlargement: true })
    .webp({ quality: SPOT_QUALITY, effort: 5 })
    .toFile(out);
  wrote++;
  inBytes += statSync(src).size;
  outBytes += statSync(out).size;
}

if (check) {
  console.log(missing ? `${missing} output(s) missing or stale` : "all image outputs present");
  process.exit(missing ? 1 : 0);
}
const mb = (n) => (n / 1048576).toFixed(1) + " MB";
console.log(`${sources.length} sources, wrote ${wrote}, up to date ${skipped}`);
if (wrote) console.log(`written outputs total ${mb(outBytes)} (their sources ${mb(inBytes)}, counted once per output)`);
