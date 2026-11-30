import { LabBottomBar } from "@/components/osteology/LabNav";
import type { Metadata } from "next";
import { routeMetadata } from "@/lib/route-metadata";

// Per-path metadata for this route's own page (2026-11-30, performance Phase 4:
// the root layout no longer reads the request path). The page's own metadata
// overrides it; every page below gets its own generated layout.
export const metadata: Metadata = routeMetadata("/osteology-lab");

// Shared frame for every lab page: a bottom bar on phones, and room under the content so
// the bar never covers the last button. No tab strip on top (removed at the user's request,
// 2026-10-18): the breadcrumb on every page and the lab home's six cards navigate.
// The metadata above is only the /osteology-lab page's per-path defaults; each page still
// sets its own robots explicitly (MEMORY gotcha 205).
export default function OsteologyLabLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="pw-osteo-root min-h-screen bg-[#fcfcfa] pb-20 text-[#16181d] md:pb-0">
      {children}
      <LabBottomBar />
    </div>
  );
}
