/**
 * Every page route declares its metadata at build time (2026-11-30, Phase 4).
 *
 *   node --test scripts/route-metadata.test.mts
 *
 * The root layout no longer reads the request path, so a page with no metadata
 * of its own (and no generated layout) would silently fall back to the site
 * default title — and no canonical. Fix a failure with:
 *   node scripts/generate-route-metadata.mjs
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
// @ts-expect-error -- plain .mjs module without types
import { plan, GENERATED_MARK } from "./generate-route-metadata.mjs";

const APP = join(import.meta.dirname, "../src/app");

test("generated metadata layouts are up to date, and none is missing", () => {
  const { writes, manual, stale } = plan();
  assert.deepEqual(writes.map((w: { file: string }) => w.file), [], "run node scripts/generate-route-metadata.mjs");
  assert.deepEqual(manual, [], "a hand-written layout next to a client page needs routeMetadata()");
  assert.deepEqual(stale, [], "delete generated layouts whose page is gone");
});

test("no layout or page reads the request to build metadata", () => {
  const offenders: string[] = [];
  (function scan(d: string) {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, e.name);
      if (e.isDirectory()) scan(p);
      else if (/^(layout|page)\.tsx$/.test(e.name)) {
        const src = readFileSync(p, "utf8");
        // A real read, not a mention in a comment.
        if (/\.get\(\s*["']x-pathname["']/.test(src)) offenders.push(p);
      }
    }
  })(APP);
  assert.deepEqual(offenders, []);
});

test("every calculator folder has a generated tool layout", () => {
  const tools = join(APP, "(site)/calculation-tools/(tools)");
  const missing = readdirSync(tools, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .filter((e) => {
      try {
        return !readFileSync(join(tools, e.name, "layout.tsx"), "utf8").includes(GENERATED_MARK);
      } catch {
        return true;
      }
    })
    .map((e) => e.name);
  assert.deepEqual(missing, []);
});
