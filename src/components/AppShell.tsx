"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Header from "@/components/Layout/Header";
import Footer from "@/components/Layout/Footer";
import ScrollToTop from "@/components/ScrollToTop";

/*
 * The clinical chrome is split into its own chunks (2026-11-30, performance
 * phase 1). This shell is a client component, so a static import shipped both
 * branches to every page — and ClinicalNavbar brings framer-motion with it,
 * which put that library in the first load of every www page that never shows
 * the clinical navbar. With next/dynamic the chunk is requested only when a
 * clinical page renders it. Still server-rendered (ssr is on by default), so a
 * clinical page's HTML has its navbar and footer and nothing shifts on hydration.
 */
const ClinicalNavbar = dynamic(() => import("@/components/Clinical/ClinicalNavbar"));
const ClinicalFooter = dynamic(() => import("@/components/Clinical/ClinicalFooter"));

function onClinicalHost(): boolean {
    return typeof window !== "undefined" && window.location.hostname.startsWith("clinical.");
}

export default function AppShell({ children }: { children: React.ReactNode }) {
    const pathname = usePathname();
    // The clinical subdomain is detected in the browser since 2026-11-30: the
    // root layout no longer reads the request, so every page can be
    // prerendered once and served to both hosts. /clinical/* pages (and the
    // subdomain's home, which middleware rewrites to /clinical) render the
    // clinical chrome from the server already; only the main-site pages opened
    // on clinical.* swap it in after hydration. Those pages canonicalise to www.
    //
    // The first client render must match the server HTML. For the subdomain's
    // home the server rendered /clinical (middleware rewrite), where
    // usePathname() is "/clinical" — but in the browser it is "/". So "/" on
    // the clinical host starts as clinical (React error #418 otherwise, caught
    // in headless Chrome); every other page starts as the HTML did.
    const [isClinicalSubdomain, setIsClinicalSubdomain] = useState(
        () => pathname === "/" && onClinicalHost()
    );
    useEffect(() => {
        setIsClinicalSubdomain(onClinicalHost());
    }, []);
    // Use clinical header/footer if subdomain is clinical OR path starts with /clinical
    const isClinical = isClinicalSubdomain || pathname?.startsWith("/clinical");

    // The dashboard is an app, not a page: it brings its own sidebar and top
    // bar, so the marketing header and footer would only be a second nav.
    // The Battle Royale gaming station and its admin are apps too: the station
    // fills a screen at the stall, and the admin has its own sidebar.
    const isChromeless =
        !isClinical &&
        (pathname?.startsWith("/dashboard") ||
            pathname?.startsWith("/battle-royale/battle") ||
            pathname?.startsWith("/battle-royale/admin"));
    if (isChromeless) return <main>{children}</main>;

    return (
        <>
            {isClinical ? <ClinicalNavbar /> : <Header />}
            <main>{children}</main>
            {isClinical ? <ClinicalFooter /> : <Footer />}
            {!isClinical && <ScrollToTop />}
            {/* The Science Fair 2026 launch dialog (src/components/LaunchPopup.tsx)
                was mounted here until the event ended — removed at the user's
                request on 2026-09-13. The file is kept, unmounted. */}
        </>
    );
}