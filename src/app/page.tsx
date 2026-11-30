import React, { Suspense } from "react";
import type { Metadata } from "next";
import LandingPage from "@/components/Home/landing/LandingPage";
import { HomeBattleSection } from "@/components/battle-royale/HomeBattleSection";
import { JsonLd, websiteLd } from "@/lib/structured-data";
import { routeMetadata } from "@/lib/route-metadata";

// The root layout no longer reads the request path (2026-11-30, performance
// Phase 4), so every page names its own metadata.
export const metadata: Metadata = routeMetadata("/");

// Prerendered, then regenerated at most every 5 minutes: the only live part is
// the Battle Royale podium (HomeBattleSection), which hides itself when no
// event is current.
export const revalidate = 300;

/*
 * The student-facing landing page.
 *
 * The previous stack of sections (Hero / Companies / Courses / Features /
 * ContactForm) was replaced by the ADME landing page on 2026-09-12. Those
 * components are still on disk under src/components/Home/ and are no longer
 * rendered anywhere — see CLAUDE.md §7 Technical Debt before deleting them.
 */
export default function Home() {
  // The clinical subdomain's home page is the clinical landing: middleware
  // REWRITES clinical.…/ to /clinical (since 2026-11-30), so this page is the
  // www landing only and no longer reads the request.
  // The Battle Royale podium sits under the hero while the event is current
  // (it hides itself when it isn't). Streamed, so it never delays the hero.
  // WebSite JSON-LD describes the home page itself; Organization is emitted
  // site-wide by the root layout (src/lib/structured-data.tsx).
  return (
    <>
      <JsonLd data={websiteLd()} />
      <LandingPage
        battle={
          <Suspense fallback={null}>
            <HomeBattleSection />
          </Suspense>
        }
      />
    </>
  );
}
