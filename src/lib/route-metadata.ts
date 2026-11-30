import type { Metadata } from "next";
import {
  SITE_NAME,
  DEFAULT_TITLE,
  DEFAULT_DESCRIPTION,
  metaForPath,
  canonicalFor,
  fitTitle,
  fitDescription,
} from "@/lib/seo";
import { mcqLookup } from "@/lib/mcq-availability";

/**
 * The metadata the root layout gives a page, for a path known at BUILD time
 * (2026-11-30, performance Phase 4).
 *
 * Until now the root layout read the request path (`x-pathname`, set by
 * middleware) in `generateMetadata`. Reading a request header makes every
 * route in the app render per request — the build prerendered 0 of 229 page
 * routes. A route that names its own path here gets the same title,
 * description, canonical, robots and Open Graph tags with no request involved.
 *
 * Identical to the root layout's per-request version for the www host: same
 * table (`metaForPath`), same fitting, same canonical.
 *
 * Every page directory gets one of these (scripts/generate-route-metadata.mjs),
 * including pages that export metadata of their own: the page's keys then
 * override these, exactly as they used to override the root's per-path ones.
 */
export function routeMetadata(path: string, opts: { isClinicalHost?: boolean } = {}): Metadata {
  const isClinical = Boolean(opts.isClinicalHost);
  // The clinical subdomain's home page is the clinical landing (same content
  // as www /clinical); every other path on that host is the main site.
  const lookupPath = isClinical && path === "/" ? "/clinical" : path;
  const page = metaForPath(lookupPath, mcqLookup);

  const title = fitTitle(page?.title ?? DEFAULT_TITLE);
  const description = fitDescription(page?.description ?? DEFAULT_DESCRIPTION);
  const canonical = canonicalFor(page?.canonicalPath ?? path, isClinical);

  return {
    title,
    description,
    alternates: { canonical },
    // `null` for an indexable page: no robots tag (as the root layout gave it),
    // AND it resets an ancestor's — a noindexed hub's generated layout must not
    // leak `noindex` onto the lessons below it (caught by the head snapshot).
    robots: page?.noindex ? { index: false, follow: true } : null,
    openGraph: {
      title,
      description,
      url: canonical,
      siteName: SITE_NAME,
      type: "website",
      locale: "en_PK",
    },
  };
}
