import type { Metadata } from "next";
import { routeMetadata } from "@/lib/route-metadata";

// The /spotting hub page is a client component, so its metadata lives here
// (2026-11-30, performance Phase 4 — see scripts/generate-route-metadata.mjs).
// Every page below /spotting gets its own generated layout, which overrides this.
export const metadata: Metadata = routeMetadata("/spotting");

export default function SpottingLayout({ children }: { children: React.ReactNode }) {
  // Intentionally bare — the (site) group layout already provides the header/footer.
  // Do NOT add any extra wrapper here or lessons will render inside a double-header.
  return <>{children}</>;
}
