import type { Metadata } from "next";

/**
 * The keys the admin layout sets over every admin page's per-path metadata.
 * Shared with the admin pages' generated layouts
 * (scripts/generate-route-metadata.mjs), which spread it over routeMetadata()
 * so the merged result is what the admin pages have always had.
 */
export const ADMIN_METADATA = {
  title: "Admin — Battle Royale | PharmaWallah",
  robots: { index: false, follow: false },
} satisfies Metadata;
