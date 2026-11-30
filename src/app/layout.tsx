import { Outfit } from "next/font/google";
import type { Metadata } from "next";
// @ts-ignore -- the stylesheet is handled by Next.js at build time.
import "./globals.css";
import { ThemeProvider } from "next-themes";
import { JsonLd, organizationLd } from "@/lib/structured-data";
import { ConsentGate } from "@/components/ConsentBanner";
import { adsLoaderScript } from "@/lib/consent";
import AppShell from "@/components/AppShell";
import ServiceWorkerCleanup from "@/components/ServiceWorkerCleanup";
import { SITE_URL, SITE_NAME, DEFAULT_TITLE, DEFAULT_DESCRIPTION, fitTitle, fitDescription } from "@/lib/seo";
import { ADSENSE_CLIENT } from "@/lib/adsense";

/*
 * Outfit is the single typeface for the whole product. It is a variable font on
 * Google Fonts, so no `weight` list is given — the full 100–900 range ships in
 * one file and `font-extrabold` / `font-black` render as real weights instead of
 * being synthesised, which is what happened under the old four-weight Poppins.
 *
 * `variable` exposes it as --font-outfit, which tailwind.config.ts uses for the
 * `sans` family. Pages that set `font-sans` (or their own font-family) therefore
 * still land on Outfit rather than falling back to the system stack.
 */
const font = Outfit({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-outfit",
});

// The publisher ID — see src/lib/adsense.ts for why it is hardcoded. This root
// layout is never part of the packaged apps (they have their own project roots),
// so here it is always defined.
const PUBLISHER_ID = ADSENSE_CLIENT!;


/* ── Metadata ─────────────────────────────────────────────────────────────
 *
 * Site-wide defaults only. Every page names its own title, description,
 * canonical and Open Graph tags at BUILD time — its own `metadata` export, or
 * the layout scripts/generate-route-metadata.mjs writes next to a client page
 * (src/lib/route-metadata.ts). Until 2026-11-30 this layout read the request
 * path (`x-pathname`) instead, and reading a request header made every route in
 * the app render per request: 0 of 229 page routes were prerendered, so every
 * page view was a serverless invocation. scripts/route-metadata.test.mts fails
 * if a page is left without metadata.
 *
 * No canonical here on purpose: a page that somehow had none would otherwise
 * claim to be the home page.
 *
 * `metadataBase` makes every relative canonical and OG URL resolve to www, on
 * both hosts.
 */
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: fitTitle(DEFAULT_TITLE),
  description: fitDescription(DEFAULT_DESCRIPTION),
  openGraph: { siteName: SITE_NAME, type: "website", locale: "en_PK" },
  // AdSense's meta-tag verification method. A second, independent way for
  // the crawler to recognise the site, in case it cannot execute or reach
  // the loader script.
  other: { "google-adsense-account": PUBLISHER_ID },
};

export const viewport = {
  themeColor: "#2563eb",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Nothing here reads the request (2026-11-30): the clinical subdomain's chrome
  // is chosen in the browser (AppShell), and ad consent is decided by cookies
  // read in the browser (adsLoaderScript, ConsentGate) — so every page below can
  // be prerendered.
  return (
    <html lang="en" className={font.variable} suppressHydrationWarning>
      <body className={font.className}>
        <ThemeProvider attribute="class" enableSystem defaultTheme="light">
          <AppShell>{children}</AppShell>
        </ThemeProvider>

        {/* Organization JSON-LD on every page (site-wide identity for search). */}
        <JsonLd data={organizationLd()} />

        <ServiceWorkerCleanup />

        {/* Vercel Analytics and Speed Insights were removed on 2026-11-30: the
            site is hosted on Netlify, where their /_vercel/* endpoints do not
            exist, so they only added two failing requests to every page. */}

        {/* AdSense loader — on every page of both the site and the clinical
            subdomain, because this is the single root layout.

            Added once the page has finished loading (performance phase 1 made it
            `lazyOnload`), so on a slow phone it never competes with the page's
            own JavaScript. Verification does not need the tag in the HTML: the
            `google-adsense-account` meta tag above is in every page's HTML and
            Google accepts it on its own; /ads.txt is served as before. Ad units
            queue on `window.adsbygoogle` and render when the loader arrives —
            see AdSlot.

            Since 2026-11-30 the consent decision is made in the browser, by this
            inline script, so the HTML can be the same for every visitor and the
            page can be prerendered: a visitor whom middleware marked as being in
            the EEA, UK or Switzerland (cookie pw_consent_region) gets the loader
            only after accepting the banner (ConsentGate), exactly as before.
            Unconditional otherwise: the loader is also what Auto ads needs, so it
            must not be switchable off by a missing env var. Individual ad units
            are still gated — see AdSlot. */}
        <script dangerouslySetInnerHTML={{ __html: adsLoaderScript(PUBLISHER_ID) }} />
        <ConsentGate publisherId={PUBLISHER_ID} />
      </body>
    </html>
  );
}