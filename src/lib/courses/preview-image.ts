/**
 * Course unit preview images: which file to actually send (2026-11-30).
 *
 * The subject data keeps naming the ORIGINAL infographic (`previewImage`),
 * because that is what the author added and what `scripts/optimize-images.mjs`
 * reads. The originals are 2752×1536 PNGs of 3–6.5 MB — often with a .jpg
 * name — and `images.unoptimized` is on, so nothing resizes them on the way to
 * the browser. The script writes two WebP siblings next to each one; these
 * helpers turn the stored path into the sibling to load:
 *
 *   /previews/physpharm/unit1-history.jpg
 *     previewSrc   → /previews/physpharm/unit1-history.webp        (≤1920 px, the unit page + zoom)
 *     previewThumb → /previews/physpharm/unit1-history.thumb.webp  (800 px, the subject page's cards)
 *
 * Paths outside /previews/ are returned unchanged. A new preview added without
 * re-running the script would 404 here; `scripts/preview-images.test.mts`
 * fails in that case.
 */

const PREVIEW_PREFIX = "/previews/";
const SOURCE_EXT = /\.(png|jpe?g|webp)$/i;

/** Natural size of a generated card thumbnail, for width/height attributes. */
export const PREVIEW_THUMB_WIDTH = 800;

function base(src: string): string | null {
  if (!src.startsWith(PREVIEW_PREFIX) || !SOURCE_EXT.test(src)) return null;
  return src.replace(SOURCE_EXT, "");
}

/** The full-size WebP to show for a unit's preview image. */
export function previewSrc(src: string): string {
  const b = base(src);
  return b === null ? src : `${b}.webp`;
}

/** The small WebP thumbnail for a unit card. */
export function previewThumb(src: string): string {
  const b = base(src);
  return b === null ? src : `${b}.thumb.webp`;
}
