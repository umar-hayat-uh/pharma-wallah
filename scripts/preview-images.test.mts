import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { previewSrc, previewThumb } from "../src/lib/courses/preview-image.ts";

// Every preview path named by a subject file — registered or not, so a subject
// that gets registered later is already covered.
const SUBJECTS_DIR = join(import.meta.dirname, "../src/lib/courses/subjects");
const PUBLIC = join(import.meta.dirname, "../public");
const previews = new Set<string>();
for (const f of readdirSync(SUBJECTS_DIR)) {
  for (const m of readFileSync(join(SUBJECTS_DIR, f), "utf8").matchAll(/["'`](\/previews\/[^"'`]+)["'`]/g)) {
    previews.add(m[1]);
  }
}

test("maps a misnamed PNG original to its WebP siblings", () => {
  assert.equal(previewSrc("/previews/physpharm/unit1-history.jpg"), "/previews/physpharm/unit1-history.webp");
  assert.equal(previewThumb("/previews/physpharm/unit1-history.jpg"), "/previews/physpharm/unit1-history.thumb.webp");
  assert.equal(previewSrc("/previews/biochem/unit4-lipids.png"), "/previews/biochem/unit4-lipids.webp");
});

test("a WebP original is its own full-size file", () => {
  assert.equal(previewSrc("/previews/physio/unit2-muscle.webp"), "/previews/physio/unit2-muscle.webp");
  assert.equal(previewThumb("/previews/physio/unit2-muscle.webp"), "/previews/physio/unit2-muscle.thumb.webp");
});

test("paths outside /previews/ pass through unchanged", () => {
  for (const p of ["/images/logo/logo.svg", "https://example.org/a.png", "/previews/notes.pdf"]) {
    assert.equal(previewSrc(p), p);
    assert.equal(previewThumb(p), p);
  }
});

test("subject files name at least the four registered subjects' previews", () => {
  assert.ok(previews.size >= 20, `found only ${previews.size}`);
});

test("every preview a subject names has its WebP and thumbnail on disk (run scripts/optimize-images.mjs)", () => {
  const missing: string[] = [];
  for (const p of previews) {
    // Paths in data files may contain spaces ("Basi cell functions infographic.webp").
    if (!existsSync(join(PUBLIC, p))) continue; // a broken original is a content bug, not this test's
    for (const out of [previewSrc(p), previewThumb(p)]) {
      if (!existsSync(join(PUBLIC, out))) missing.push(out);
    }
  }
  assert.deepEqual(missing, []);
});

test("every spotting slide the code references exists (scripts/optimize-images.mjs wrote the .webp ones)", () => {
  const SRC = join(import.meta.dirname, "../src");
  const missing: string[] = [];
  (function scan(d: string) {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, e.name);
      if (e.isDirectory()) scan(p);
      else if (/\.tsx?$/.test(e.name)) {
        for (const m of readFileSync(p, "utf8").matchAll(/["'`](\/images\/spotting\/[^"'`]+)["'`]/g)) {
          if (!existsSync(join(PUBLIC, m[1]))) missing.push(`${m[1]} (${p})`);
        }
      }
    }
  })(SRC);
  assert.deepEqual(missing, []);
});
