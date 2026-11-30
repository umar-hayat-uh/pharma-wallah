"use client";

import { semesterToSlug } from "@/lib/mcq-utils";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowUp,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  ImageIcon,
  Zap,
} from "lucide-react";
import { CourseUnit, SubjectMeta } from "@/lib/courses/types";
import UnitTracker from "@/components/UnitTracker";
import UnitSidebar from "./UnitSidebar";
import MobileUnitNav from "./MobileUnitNav";
import MarkdownRenderer from "./MarkdownRenderer";
import { ContentByline } from "@/components/content/ContentByline";
import { ADS_ENABLED } from "@/lib/adsense";
import { splitForAds } from "@/lib/ads/split-for-ads";
import PdfDownloadButton from "./PdfDownloadButton";
import LessonCheckpoint from "./LessonCheckpoint";
import Comments from "@/components/course/Comments";
import ImageZoom from "@/components/ui/ImageZoom";
import { previewSrc } from "@/lib/courses/preview-image";
import { AdSlot } from "@/components/calculators/AdSlot";

interface Props {
  subject: SubjectMeta;
  unit: CourseUnit;
  prevUnit: CourseUnit | null;
  nextUnit: CourseUnit | null;
  unitIndex: number;
  content: string;
  basePath: string;
  /** Published guides related to this subject (picked server-side: src/lib/guides/related.ts). */
  relatedGuides?: { slug: string; title: string }[];
}

export default function UnitPageClient({
  subject,
  unit,
  prevUnit,
  nextUnit,
  unitIndex,
  content,
  basePath,
  relatedGuides = [],
}: Props) {
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [imgError, setImgError] = useState(false);
  const printRef = useRef<HTMLDivElement>(null);
  const lessonChunks = useMemo(() => (content ? splitForAds(content) : []), [content]);
  const GRAD = unit.gradient;

  useEffect(() => {
    const onScroll = () => setShowScrollTop(window.scrollY > 400);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const commentUnitId = `${subject.slug}/${unit.id}`;

  return (
    <section
      className="min-h-screen bg-white relative"
      style={{ overflowX: "hidden" }}
    >
      <UnitTracker
        unitId={unit.id}
        unitTitle={unit.title}
        subjectTitle={subject.title}
        semester={subject.semester}
      />

      <MobileUnitNav
        subject={subject}
        unit={unit}
        prevUnit={prevUnit}
        nextUnit={nextUnit}
        basePath={basePath}
        printRef={printRef}
      />

      <div className="relative z-10 mx-auto max-w-screen-xl px-3 sm:px-5 lg:px-8 py-4 sm:py-6 lg:py-10 w-full">
        {/* Breadcrumb */}
        <nav className="hidden lg:flex items-center gap-1.5 text-sm text-gray-500 mb-5 flex-wrap">
          {[
            { href: "/", label: "Home" },
            { href: "/courses", label: "Courses" },
            // There is no per-semester page (/courses/sem-1 was a 404 on every
            // unit); the courses index has an anchor for each semester.
            { href: `/courses#${semesterToSlug(subject.semester)}`, label: subject.semester },
            { href: basePath, label: subject.title },
          ].map(({ href, label }) => (
            <span key={href} className="flex items-center gap-1.5">
              <Link href={href} className="hover:text-blue-600 transition-colors">
                {label}
              </Link>
              <ChevronRight size={13} className="text-gray-300" />
            </span>
          ))}
          <span className="text-blue-700 font-semibold">{unit.shortTitle}</span>
        </nav>

        <div className="flex flex-col lg:flex-row gap-5 xl:gap-8 items-start w-full">
          <UnitSidebar subject={subject} unit={unit} basePath={basePath} />

          <div className="flex-1 min-w-0 w-full">
            {/* Hero section */}
            <div
              className={`relative rounded-2xl overflow-hidden mb-4 sm:mb-5 bg-gradient-to-r ${GRAD} shadow-lg`}
            >
              <div className="absolute -top-8 -right-8 w-32 sm:w-44 h-32 sm:h-44 rounded-full bg-white/10 pointer-events-none" />
              <div className="absolute -bottom-6 -left-6 w-24 sm:w-32 h-24 sm:h-32 rounded-full bg-white/10 pointer-events-none" />
              <div className="absolute bottom-3 right-3 opacity-10 pointer-events-none select-none">
                <span className="text-6xl sm:text-8xl">{unit.emoji}</span>
              </div>
              <div className="relative z-10 px-4 py-5 sm:px-7 sm:py-7">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/20 text-white text-[9px] sm:text-[10px] font-bold uppercase tracking-widest mb-2.5">
                  <Zap size={9} /> {subject.title} · {subject.semester}
                </div>
                <h1 className="text-xl sm:text-2xl md:text-3xl lg:text-4xl font-extrabold text-white leading-tight mb-1.5 break-words">
                  {unit.title}
                </h1>
                <p className="text-white/80 text-xs sm:text-sm max-w-lg break-words">
                  {unit.description}
                </p>
                <div className="flex flex-wrap gap-1.5 mt-3">
                  {[
                    `Unit ${unitIndex + 1} of ${subject.units.length}`,
                    `${unit.readTime} min`,
                    unit.difficulty,
                  ].map((t) => (
                    <span
                      key={t}
                      className="px-2 py-0.5 rounded-full bg-white/20 text-white text-[9px] sm:text-[10px] font-semibold"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Main content */}
            <div ref={printRef} style={{ background: "#fff" }}>
              {/* --- Preview image (centered) --- */}
              {unit.previewImage && !imgError && (
                <div className="mb-4 sm:mb-5 rounded-2xl overflow-hidden border border-gray-200 shadow-sm bg-gray-50">
                  <div className="flex items-center gap-2 px-4 py-2.5 border-b border-gray-100 bg-white">
                    <ImageIcon size={13} className="text-blue-500 shrink-0" />
                    <span className="text-xs font-semibold text-gray-500">
                      Unit Overview (click to enlarge)
                    </span>
                  </div>
                  <div className="flex justify-center p-2 sm:p-4 bg-gray-50">
                    <ImageZoom
                      src={previewSrc(unit.previewImage)}
                      alt={`${unit.shortTitle} overview`}
                      className="block"
                    >
                      {/* The ≤1920 px WebP sibling, not the 3–6 MB original
                          (src/lib/courses/preview-image.ts). */}
                      <img
                        src={previewSrc(unit.previewImage)}
                        alt={`${unit.shortTitle} overview`}
                        crossOrigin="anonymous"
                        decoding="async"
                        className="max-h-72 sm:max-h-96 object-contain cursor-zoom-in mx-auto"
                        onError={() => setImgError(true)}
                      />
                    </ImageZoom>
                  </div>
                </div>
              )}

              {/* Byline or the neutral note (src/lib/content/bylines.ts). */}
              <ContentByline path={`${basePath}/${unit.id}`} pageTitle={unit.title} className="px-1" />

              {/* Markdown notes */}
              <div
                className="bg-white rounded-2xl border border-gray-200 shadow-sm p-3 sm:p-5 md:p-8 overflow-hidden"
                style={{ wordBreak: "break-word", overflowWrap: "break-word" }}
              >
                {content ? (
                  // Ads between sections, spaced by word count (splitForAds).
                  // They sit inside printRef, but AdSlot carries
                  // data-html2canvas-ignore, so the PDF export skips them.
                  lessonChunks.map((chunk, i) => (
                    <Fragment key={i}>
                      {i > 0 && ADS_ENABLED && (
                        <div className="my-8">
                          <AdSlot slot={process.env.NEXT_PUBLIC_ADSENSE_SLOT_LESSON} className="min-h-[280px]" />
                        </div>
                      )}
                      <MarkdownRenderer content={chunk} />
                    </Fragment>
                  ))
                ) : (
                  <div className="py-16 text-center px-4">
                    <div className="w-12 h-12 rounded-2xl bg-red-50 border border-red-200 flex items-center justify-center mx-auto mb-4">
                      <BookOpen className="w-5 h-5 text-red-400" />
                    </div>
                    <p className="text-gray-700 font-bold mb-1">
                      Lesson not available
                    </p>
                    {/* Visitor-facing: no file paths. The file lives at content/{unit.contentFile}. */}
                    <p className="text-gray-400 text-xs mb-4">
                      This lesson isn&apos;t available right now. Please try another unit.
                    </p>
                    <Link
                      href={basePath}
                      className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r ${GRAD} text-white text-xs font-extrabold`}
                    >
                      ← Back to all units
                    </Link>
                  </div>
                )}
              </div>
            </div>

            {/* PDF download button */}
            {content && (
              <div className="flex justify-center mt-6">
                <PdfDownloadButton
                  printRef={printRef}
                  fileName={unit.id}
                  headerLabel={`PHARMAWALLAH · ${subject.title}`}
                  footerLabel={`${unit.title} · pharmawallah.com`}
                  gradientClass={GRAD}
                />
              </div>
            )}

            {/* End of lesson: optional questions, Mark as read, next unit.
                Outside `printRef`, so none of it lands in the PDF. */}
            {content && (
              <LessonCheckpoint
                subject={subject}
                unit={unit}
                unitIndex={unitIndex}
                nextUnit={nextUnit}
                basePath={basePath}
              />
            )}

            {/* Ad placement.
                Deliberately outside the `printRef` block above, or it would be
                rasterised into the downloaded PDF. Rendered only when the
                lesson actually loaded: AdSense forbids ads on a page with no
                content, and the no-content branch is exactly that. */}
            {content && (
              <div className="mt-8 max-w-4xl mx-auto">
                <AdSlot slot={process.env.NEXT_PUBLIC_ADSENSE_SLOT_LESSON} />
              </div>
            )}

            {/* Related calculation guides (internal linking, 2026-10-13). */}
            {relatedGuides.length > 0 && (
              <nav aria-label="Related guides" className="mt-10 max-w-4xl mx-auto rounded-2xl border border-gray-200 bg-white p-4 sm:p-5">
                <p className="text-sm font-bold text-gray-900">Related calculation guides</p>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {relatedGuides.map((g) => (
                    <Link key={g.slug} href={`/guides/${g.slug}`} className="rounded-xl border border-gray-200 px-3 py-2.5 text-sm font-medium text-blue-700 hover:bg-blue-50">
                      {g.title}
                    </Link>
                  ))}
                </div>
              </nav>
            )}

            {/* Comments */}
            <div className="mt-10 max-w-4xl mx-auto">
              <Comments unitId={commentUnitId} />
            </div>

            {/* Prev / Next navigation */}
            <div className="mt-4 grid grid-cols-2 gap-3">
              {prevUnit ? (
                <Link
                  href={`${basePath}/${prevUnit.id}`}
                  className="group relative flex items-center gap-2 sm:gap-3 bg-white rounded-2xl border border-gray-200 shadow-sm p-3 sm:p-4 hover:-translate-y-0.5 hover:shadow-md transition-all overflow-hidden min-w-0"
                >
                  <div
                    className={`absolute top-0 left-0 right-0 h-[3px] bg-gradient-to-r ${prevUnit.gradient}`}
                  />
                  <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center flex-shrink-0">
                    <ChevronLeft size={15} className="text-blue-600" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[9px] font-bold uppercase tracking-widest text-gray-400 mb-0.5">
                      Prev
                    </p>
                    <p className="text-[10px] sm:text-xs font-semibold text-gray-800 leading-tight truncate">
                      {prevUnit.emoji} {prevUnit.shortTitle}
                    </p>
                  </div>
                </Link>
              ) : (
                <div />
              )}
              {nextUnit ? (
                <Link
                  href={`${basePath}/${nextUnit.id}`}
                  className="group relative flex items-center justify-end gap-2 sm:gap-3 bg-white rounded-2xl border border-gray-200 shadow-sm p-3 sm:p-4 hover:-translate-y-0.5 hover:shadow-md transition-all overflow-hidden min-w-0"
                >
                  <div
                    className={`absolute top-0 left-0 right-0 h-[3px] bg-gradient-to-r ${nextUnit.gradient}`}
                  />
                  <div className="min-w-0 text-right">
                    <p className="text-[9px] font-bold uppercase tracking-widest text-gray-400 mb-0.5">
                      Next
                    </p>
                    <p className="text-[10px] sm:text-xs font-semibold text-gray-800 leading-tight truncate">
                      {nextUnit.emoji} {nextUnit.shortTitle}
                    </p>
                  </div>
                  <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center flex-shrink-0">
                    <ChevronRight size={15} className="text-blue-600" />
                  </div>
                </Link>
              ) : (
                <div />
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Scroll‑to‑top button */}
      {showScrollTop && (
        <button
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          className={`fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-30 w-10 h-10 rounded-2xl bg-gradient-to-br ${GRAD} text-white shadow-lg hover:-translate-y-0.5 transition-all flex items-center justify-center`}
        >
          <ArrowUp size={17} />
        </button>
      )}
    </section>
  );
}