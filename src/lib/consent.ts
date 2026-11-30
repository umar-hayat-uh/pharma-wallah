/**
 * Advertising consent for visitors in the EEA, the UK and Switzerland
 * (2026-10-13, AdSense remediation phase 3).
 *
 * Google requires consent before personalised ads are served there. This is a
 * BASIC banner, not a Google-certified CMP: until the visitor accepts, the
 * AdSense loader is not added to the page at all, so no ad request and no ad
 * cookie is made. Everywhere else the loader stays in <head> as before (AdSense
 * verifies and reviews from there). HUMAN_TODO.md: switch to a certified CMP
 * (AdSense → Privacy & messaging) before serving ads to these regions.
 *
 * The region comes from the host's geolocation, `request.geo.country` (filled by
 * both Netlify's Next.js adapter and Vercel; Vercel's `x-vercel-ip-country`
 * header is the fallback), read in middleware. Unknown country → no banner.
 *
 * Since 2026-11-30 (performance Phase 4) middleware passes the region on as a
 * COOKIE, `pw_consent_region=1`, and the decision is made in the browser — the
 * pages are prerendered and their HTML is the same for every visitor. The
 * cookie is set on the response of the very page that is loading, and a
 * response's cookies are stored before its scripts run, so the first page view
 * is already gated. It is readable by script on purpose and carries no secret:
 * a visitor who deletes it only removes their own consent prompt — the same as
 * the previous header-based version, where the region was never secret either.
 */
export const CONSENT_COOKIE = "pw_ad_consent";
export const CONSENT_REGION_COOKIE = "pw_consent_region";
export type ConsentValue = "granted" | "denied";

/** EU/EEA member states + UK + Switzerland, ISO 3166-1 alpha-2. */
export const CONSENT_COUNTRIES: ReadonlySet<string> = new Set([
  "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", "IT", "LV", "LT", "LU",
  "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE", // EU 27
  "IS", "LI", "NO", // rest of the EEA
  "GB", "CH",
]);

export function needsConsent(country: string | null | undefined): boolean {
  return Boolean(country && CONSENT_COUNTRIES.has(country.toUpperCase()));
}

/** True in the browser when the visitor must consent first and has not. */
export function needsConsentPrompt(cookieString: string): boolean {
  const has = (re: RegExp) => re.test(cookieString);
  return has(/(?:^|;\s*)pw_consent_region=1(?:;|$)/) && !has(/(?:^|;\s*)pw_ad_consent=(?:granted|denied)(?:;|$)/);
}

/**
 * Inline script for the root layout: adds the AdSense loader once the page has
 * loaded, unless the visitor is in a consent region and has not granted
 * consent. `data-pw-ads` lets ConsentBanner's Accept skip a second copy.
 */
export function adsLoaderScript(publisherId: string): string {
  const src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${publisherId}`;
  return (
    "(function(){try{var c=document.cookie;" +
    `if(/(?:^|;\\s*)${CONSENT_REGION_COOKIE}=1(?:;|$)/.test(c)&&!/(?:^|;\\s*)${CONSENT_COOKIE}=granted(?:;|$)/.test(c))return;` +
    "function a(){if(document.querySelector('script[data-pw-ads]'))return;var s=document.createElement('script');" +
    `s.async=true;s.crossOrigin='anonymous';s.setAttribute('data-pw-ads','1');s.src=${JSON.stringify(src)};document.head.appendChild(s)}` +
    "if(document.readyState==='complete')a();else window.addEventListener('load',a)}catch(e){}})()"
  );
}
