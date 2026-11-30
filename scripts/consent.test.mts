/**
 * Ad-consent gating that runs in the browser (2026-11-30, performance Phase 4).
 *
 *   node --test scripts/consent.test.mts
 *
 * The prerendered HTML is the same for every visitor, so the decision "may the
 * AdSense loader be added?" is made by an inline script reading cookies. These
 * tests run that exact script in a VM against a fake document.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { adsLoaderScript, needsConsentPrompt, needsConsent } from "../src/lib/consent.ts";

function run(cookie: string, readyState: "loading" | "complete" = "complete") {
  const appended: { src: string; attrs: Record<string, string> }[] = [];
  let onLoad: (() => void) | null = null;
  const document = {
    cookie,
    readyState,
    querySelector: (sel: string) => (sel === "script[data-pw-ads]" && appended.length ? {} : null),
    createElement: () => {
      const el = { attrs: {} as Record<string, string>, src: "", async: false, crossOrigin: "", setAttribute(k: string, v: string) { this.attrs[k] = v; } };
      return el;
    },
    head: { appendChild: (el: { src: string; attrs: Record<string, string> }) => appended.push(el) },
  };
  const window = { addEventListener: (ev: string, fn: () => void) => ev === "load" && (onLoad = fn) };
  vm.runInNewContext(adsLoaderScript("ca-pub-1"), { document, window });
  return { appended, fireLoad: () => onLoad?.() };
}

test("outside a consent region the loader is added", () => {
  const { appended } = run("theme=light");
  assert.equal(appended.length, 1);
  assert.equal(appended[0].src, "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-1");
  assert.equal(appended[0].attrs["data-pw-ads"], "1");
});

test("in a consent region, nothing loads until consent is granted", () => {
  assert.equal(run("pw_consent_region=1").appended.length, 0);
  assert.equal(run("a=b; pw_consent_region=1; pw_ad_consent=denied").appended.length, 0);
  assert.equal(run("pw_consent_region=1; pw_ad_consent=granted").appended.length, 1);
});

test("waits for the load event when the page is still loading", () => {
  const r = run("", "loading");
  assert.equal(r.appended.length, 0);
  r.fireLoad();
  assert.equal(r.appended.length, 1);
});

test("cookie names must match exactly", () => {
  assert.equal(run("xpw_consent_region=1").appended.length, 1);
  assert.equal(run("pw_consent_region=10").appended.length, 1);
});

test("the banner is prompted only in a region without a stored choice", () => {
  assert.equal(needsConsentPrompt("pw_consent_region=1"), true);
  assert.equal(needsConsentPrompt("pw_consent_region=1; pw_ad_consent=denied"), false);
  assert.equal(needsConsentPrompt("pw_consent_region=1; pw_ad_consent=granted"), false);
  assert.equal(needsConsentPrompt("pw_ad_consent=granted"), false);
  assert.equal(needsConsentPrompt(""), false);
});

test("consent countries", () => {
  assert.equal(needsConsent("de"), true);
  assert.equal(needsConsent("GB"), true);
  assert.equal(needsConsent("PK"), false);
  assert.equal(needsConsent(null), false);
});
