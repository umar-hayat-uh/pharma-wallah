import "@/components/battle-royale/battle-royale.css";
import { EventNav } from "@/components/battle-royale/EventNav";
import type { Metadata } from "next";
import { routeMetadata } from "@/lib/route-metadata";

// Per-path metadata for this route's own page (2026-11-30, performance Phase 4:
// the root layout no longer reads the request path). The page's own metadata
// overrides it; every page below gets its own generated layout.
export const metadata: Metadata = routeMetadata("/battle-royale");

/*
 * Every Battle Royale page sits inside `.pw-br` (the stylesheet's namespace).
 * The event sub-nav hides itself on the battle screen and the admin, which
 * are chromeless apps (see AppShell).
 */
export default function BattleRoyaleLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="pw-br min-h-[60vh] bg-[#fcfcfa] text-[#16181d]">
      <EventNav />
      {children}
    </div>
  );
}
