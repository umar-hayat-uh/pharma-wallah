"use client";
// app/spotting/pathology/lessons/carcinoma-in-situ/page.tsx

import { useTracker } from "@/hooks/useTracker";
import { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { AdSlot } from "@/components/calculators/AdSlot";
import {
  ChevronLeft, ChevronRight, BookOpen, ExternalLink,
  Microscope, Play, X, Zap, ArrowUp, Menu,
  CheckSquare, Library, Video, Trophy,
} from "lucide-react";
import {
  Pill, FlaskConical, Beaker, Stethoscope, Leaf,
  Microscope as MicIcon,
} from "lucide-react";

const BG_ICONS = [
  { Icon: Pill,         top: "8%",  left: "1.5%",  size: 30 },
  { Icon: Beaker,       top: "38%", left: "1%",    size: 28 },
  { Icon: Stethoscope,  top: "70%", left: "1.5%",  size: 30 },
  { Icon: MicIcon,      top: "8%",  left: "96.5%", size: 30 },
  { Icon: FlaskConical, top: "38%", left: "97%",   size: 28 },
  { Icon: Leaf,         top: "70%", left: "96.5%", size: 28 },
];

const GRAD = "from-fuchsia-600 to-pink-400";
const TITLE = "Carcinoma In Situ";
const CAT = "Cervical Pathology";
const EMOJI = "🔬";
const VIDEO_URL = "https://youtu.be/h8DZw7cl44Q";
const VIDEO_TITLE = "Carcinoma In Situ — Pathology & CIN Grading";
const PO_URL = "https://www.pathologyoutlines.com/topic/bladdercis.html";

const ALL_LESSONS = [
  { id: "acute-appendicitis", title: "Acute Appendicitis", category: "GI Pathology" },
  { id: "chronic-cholecystitis", title: "Chronic Cholecystitis", category: "Hepatobiliary" },
  { id: "gastritis", title: "Gastritis", category: "GI Pathology" },
  { id: "peptic-ulcer", title: "Peptic Ulcer", category: "GI Pathology" },
  { id: "tb-granuloma", title: "TB Granuloma", category: "Inflammatory" },
  { id: "leiomyoma", title: "Leiomyoma", category: "Smooth Muscle Tumour" },
  { id: "lipoma", title: "Lipoma", category: "Soft Tissue Tumour" },
  { id: "squamous-cell-carcinoma", title: "Squamous Cell Carcinoma", category: "Malignant Tumour" },
  { id: "hodgkin-lymphoma", title: "Hodgkin's Disease", category: "Haematological" },
  { id: "adenocarcinoma", title: "Adenocarcinoma", category: "Malignant Tumour" },
  { id: "fatty-liver", title: "Fatty Liver", category: "Hepatic Pathology" },
  { id: "cvc-liver", title: "Chronic Venous Congestion (Liver)", category: "Hepatic Pathology" },
  { id: "bph", title: "Benign Prostatic Hyperplasia", category: "Urological" },
  { id: "fibroadenoma", title: "Fibroadenoma", category: "Breast Pathology" },
  { id: "carcinoma-in-situ", title: "Carcinoma In Situ", category: "Cervical Pathology" },
];

type NavLink = {
  id: string;
  title: string;
};

const DATA: {
  definition: string;
  generalFeatures: string[];
  sites: string[];
  pathophysiology: string;
  etiology: string[];
  clinicalFeatures: string[];
  diagnosis: string[];
  treatment: string[];
  points: string[];
  images: string[];
  prev: NavLink | null;
  next: NavLink | null;
} = {
  definition: "Carcinoma in situ (CIS) is full-thickness neoplastic transformation of the squamous epithelium without stromal invasion — equivalent to CIN 3 / high-grade squamous intraepithelial lesion (HSIL). The SMILE (Stratified Mucin-secreting Intraepithelial Lesion) variant involves endocervical crypts with polyhedral undifferentiated cells and mucinous cytoplasm.",
  generalFeatures: [
    "SMILE: Stratified Mucin-secreting Intraepithelial Lesion — endocervical crypt involvement",
    "Polyhedral columnar cells with eosinophilic to mucinous cytoplasm",
    "No clear stratification — cells are undifferentiated throughout full thickness",
    "Increased mitotic activity at all levels of the epithelium",
    "Abnormal cells filling the endocervical crypts without invasion",
    "Intact basement membrane — no stromal breach (in situ by definition)",
  ],
  sites: [
    "Squamocolumnar junction (transformation zone) of the cervix",
    "Endocervical crypts involved in CIS/SMILE",
    "May extend into vaginal fornices (VAIN) or endocervical canal",
  ],
  pathophysiology: "HPV 16 and 18 oncoproteins E6 (degrades p53) and E7 (inactivates Rb) drive uncontrolled cell cycle entry and genomic instability. Full-thickness loss of maturation and polarity results. Integration of HPV genome into the host chromosome upregulates E6/E7 expression. Without treatment, 30–70% of CIN 3 progresses to invasive carcinoma over 10–20 years.",
  etiology: [
    "HPV 16 (most oncogenic): associated with squamous CIS",
    "HPV 18: more associated with adenocarcinoma in situ",
    "Risk factors: early sexual activity, multiple partners, smoking, immunosuppression",
    "Previous CIN 1/2 progression",
    "HIV infection: greatly elevated risk",
  ],
  clinicalFeatures: [
    "Usually asymptomatic — detected on cervical screening (Pap smear / liquid-based cytology)",
    "Post-coital bleeding if associated with erosion",
    "Colposcopy: acetowhite areas, punctation, mosaicism at transformation zone",
    "High-grade changes on cervical smear (HSIL / CIN 3 cytology)",
    "Progression to invasive cancer if untreated",
  ],
  diagnosis: [
    "Cervical smear (LBC): HSIL cells",
    "HPV genotyping: high-risk HPV 16/18",
    "Colposcopy and targeted biopsy: gold standard",
    "Histopathology: full-thickness dysplasia, SMILE, intact BM",
    "Large loop excision of the transformation zone (LLETZ): diagnostic and therapeutic",
  ],
  treatment: [
    "LLETZ (LEEP): electrosurgical loop excision — first-line treatment for CIN 3 / CIS",
    "Cone biopsy: cold knife cone — for glandular lesions or depth needed",
    "Cryotherapy / laser ablation: for carefully selected CIN 2–3",
    "Hysterectomy: for recurrent CIS or completed family",
    "HPV vaccination (Gardasil-9): primary prevention against HPV 16/18",
  ],
  points: [
    "Full-thickness loss of epithelial maturation (CIN 3)",
    "Intact basement membrane – no stromal invasion",
    "Increased mitotic figures, including at upper levels",
    "Nuclear atypia (pleomorphism, hyperchromasia)",
    "May involve endocervical crypts (SMILE)",
  ],
  images: [
    "/images/spotting/pathology/carcinoma-in-situ-sample.JPG",
    "/images/spotting/pathology/carcinoma-in-situ-high.webp",
  ],
  prev: { id: "fibroadenoma", title: "Fibroadenoma" },
  next: null,
};

// ─── Lightbox component ──────────────────────────────────────────────────────
function Lightbox({ src, onClose }: { src: string; onClose: () => void }) {
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-3 sm:p-6" onClick={onClose}>
      <div className="relative max-w-5xl max-h-screen" onClick={e => e.stopPropagation()}>
        <img src={src} alt="Enlarged slide" className="max-h-screen max-w-full object-contain rounded-lg" />
        <button onClick={onClose} className="absolute top-2 right-2 w-10 h-10 rounded-full bg-black/60 text-white hover:bg-black/80 flex items-center justify-center">
          <X className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}

// ─── Lesson drawer navigation ────────────────────────────────────────────────
function LessonNav({ open, onClose, currentId }: { open: boolean; onClose: () => void; currentId: string }) {
  return (
    <>
      {open && <div className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm" onClick={onClose} />}
      <aside className={`fixed top-0 right-0 h-full w-72 sm:w-80 z-50 bg-white shadow-2xl flex flex-col transform transition-transform duration-300 ${open ? "translate-x-0" : "translate-x-full"}`}>
        <div className={`relative bg-gradient-to-r ${GRAD} p-4 flex items-center justify-between`}>
          <div>
            <p className="text-[10px] font-extrabold text-white/70 uppercase tracking-widest">Pathology Lessons</p>
            <p className="text-sm font-extrabold text-white">All 15 Slides</p>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center text-white hover:bg-white/30 transition">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto py-2">
          {ALL_LESSONS.map((l, i) => (
            <Link key={l.id} href={`/spotting/pathology/${l.id}`} onClick={onClose}
              className={`flex items-center gap-3 px-4 py-2.5 hover:bg-gray-50 transition group ${l.id === currentId ? "bg-fuchsia-50" : ""}`}>
              <span className={`w-6 h-6 rounded-lg flex items-center justify-center text-[10px] font-extrabold shrink-0 ${l.id === currentId ? `bg-gradient-to-br ${GRAD} text-white` : "bg-gray-100 text-gray-500 group-hover:bg-gray-200"}`}>
                {i + 1}
              </span>
              <div className="min-w-0">
                <p className={`text-sm font-bold truncate ${l.id === currentId ? "text-fuchsia-700" : "text-gray-800"}`}>{l.title}</p>
                <p className="text-[10px] text-gray-400">{l.category}</p>
              </div>
              {l.id === currentId && <ChevronRight className="w-3.5 h-3.5 text-fuchsia-400 ml-auto shrink-0" />}
            </Link>
          ))}
        </div>
        <div className="p-3 border-t border-gray-100">
          <Link href="/spotting/pathology/test" className={`flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-gradient-to-r ${GRAD} text-white font-extrabold text-sm`}>
            <Trophy className="w-4 h-4" /> Take Spotting Test
          </Link>
        </div>
      </aside>
    </>
  );
}

// ─── Bullet list helper ──────────────────────────────────────────────────────
function BulletList({ items }: { items: string[] }) {
  return (
    <ul className="space-y-1.5">
      {items.map((item, i) => (
        <li key={i} className="flex items-start gap-2 text-xs sm:text-sm text-gray-700 leading-relaxed">
          <span className="w-1.5 h-1.5 rounded-full bg-fuchsia-500 mt-1.5 shrink-0" />
          {item}
        </li>
      ))}
    </ul>
  );
}

// ─── Main page component ─────────────────────────────────────────────────────
export default function CarcinomaInSituPage() {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [lightbox, setLightbox] = useState<string | null>(null);
  const lessonIdx = ALL_LESSONS.findIndex(l => l.id === "carcinoma-in-situ");

  // Scroll to top on page load
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  useEffect(() => {
    const onScroll = () => setShowScrollTop(window.scrollY > 400);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const { trackSpotting, trackActivity } = useTracker();

useEffect(() => {
  trackSpotting({
    lessonId: "carcinoma-in-situ",   // change this per page
    category: "pathology",            // "pathology" | "histology" | "powder-microscopy"
    completed: true,
  });
  trackActivity({
    type: "spotting",
    label: "Opened: Carcinoma In Situ", // change label accordingly
    href: window.location.pathname,
  });
}, []);
  return (
    <section className="min-h-screen bg-white relative overflow-x-hidden">
      {/* Print watermark */}
      <div className="print-watermark fixed inset-0 pointer-events-none text-green-800/20 text-8xl font-bold flex items-center justify-center rotate-45 hidden print:flex">
        PharmaWallah
      </div>

      {/* Background icons */}
      {BG_ICONS.map(({ Icon, top, left, size }, i) => (
        <div key={i} className="fixed pointer-events-none text-fuchsia-100 z-0 hidden sm:block" style={{ top, left }}>
          <Icon size={size} strokeWidth={1.4} />
        </div>
      ))}

      {/* Lightbox */}
      {lightbox && <Lightbox src={lightbox} onClose={() => setLightbox(null)} />}

      {/* Navigation drawer */}
      <LessonNav open={mobileNavOpen} onClose={() => setMobileNavOpen(false)} currentId="carcinoma-in-situ" />

      {/* Mobile top bar – with added top padding */}
      <div className="lg:hidden sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-gray-200 shadow-sm">
        <div className="flex items-center justify-between px-3 py-2.5 pt-[2.625rem]">
          <div className="flex items-center gap-1 text-xs text-gray-500 min-w-0 flex-1 mr-2">
            <Link href="/spotting/pathology/lessons" className="hover:text-fuchsia-600 shrink-0 font-medium">Pathology</Link>
            <ChevronRight size={11} className="mx-0.5 text-gray-300 shrink-0" />
            <span className="text-fuchsia-700 font-semibold truncate">{TITLE}</span>
          </div>
          <button onClick={() => setMobileNavOpen(v => !v)}
            className={`p-1.5 rounded-xl border transition-colors shrink-0 ${mobileNavOpen ? "bg-gray-900 text-white border-gray-900" : "bg-gray-100 text-gray-700 border-gray-200"}`}>
            {mobileNavOpen ? <X size={15} /> : <Menu size={15} />}
          </button>
        </div>
        <div className="flex border-t border-gray-100">
          {DATA.prev ? (
            <Link href={`/spotting/pathology/${DATA.prev.id}`} className="flex-1 flex items-center gap-1.5 px-3 py-2 text-xs text-gray-600 hover:bg-fuchsia-50 hover:text-fuchsia-700 transition-colors min-w-0">
              <ChevronLeft size={13} className="shrink-0" /><span className="truncate">{DATA.prev.title}</span>
            </Link>
          ) : <div className="flex-1" />}
          {DATA.next && (
            <Link href={`/spotting/pathology/${DATA.next.id}`} className="flex-1 flex items-center justify-end gap-1.5 px-3 py-2 text-xs text-gray-600 hover:bg-fuchsia-50 hover:text-fuchsia-700 transition-colors border-l border-gray-100 min-w-0">
              <span className="truncate">{DATA.next.title}</span><ChevronRight size={13} className="shrink-0" />
            </Link>
          )}
        </div>
      </div>

      {/* Desktop layout – reduced top padding to pt-4 (1rem) on mobile */}
      <div className="relative z-10 mx-auto max-w-screen-xl px-3 sm:px-5 lg:px-8 py-4 sm:py-6 lg:py-10 pt-4 sm:pt-0 w-full">

        {/* Desktop breadcrumb */}
        <nav className="hidden lg:flex items-center gap-1.5 text-sm text-gray-500 mb-5 flex-wrap">
          <Link href="/spotting" className="hover:text-fuchsia-600 transition-colors">Spotting Centre</Link>
          <ChevronRight size={13} className="text-gray-300" />
          <Link href="/spotting/pathology/lessons" className="hover:text-fuchsia-600 transition-colors">Pathology Lessons</Link>
          <ChevronRight size={13} className="text-gray-300" />
          <span className="text-fuchsia-700 font-semibold">{TITLE}</span>
        </nav>

        <div className="flex flex-col lg:flex-row gap-5 xl:gap-8 items-start w-full">

          {/* Sidebar */}
          <aside className="hidden lg:block w-52 xl:w-60 flex-shrink-0">
            <div className="sticky top-6 space-y-4">
              <div className={`bg-gradient-to-br ${GRAD} rounded-2xl p-4 text-white shadow-lg`}>
                <div className="flex items-center gap-1.5 mb-1">
                  <Zap size={11} className="opacity-80" />
                  <span className="text-[9px] font-bold uppercase tracking-widest opacity-80">Pathology</span>
                </div>
                <p className="text-lg font-extrabold leading-tight">{EMOJI} {TITLE}</p>
                <p className="text-xs text-white/70 mt-0.5">{CAT}</p>
              </div>

              <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-3">
                <p className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-widest text-gray-400 mb-2">
                  <BookOpen size={11} /> All Lessons
                </p>
                <ul className="space-y-0.5">
                  {ALL_LESSONS.map(l => (
                    <li key={l.id}>
                      <Link href={`/spotting/pathology/${l.id}`}
                        className={`group flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs transition-all ${
                          l.id === "carcinoma-in-situ"
                            ? `bg-gradient-to-r ${GRAD} text-white font-semibold shadow-sm`
                            : "text-gray-600 hover:bg-fuchsia-50 hover:text-fuchsia-700"
                        }`}>
                        <span className="flex-1 leading-snug truncate">{l.title}</span>
                        <ChevronRight size={11} className={`shrink-0 transition-opacity ${l.id === "carcinoma-in-situ" ? "opacity-100" : "opacity-0 group-hover:opacity-60"}`} />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-3">
                <p className="text-[9px] font-bold uppercase tracking-widest text-gray-400 mb-2">Progress</p>
                <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                  <div className={`h-full bg-gradient-to-r ${GRAD} rounded-full`} style={{ width: `${((lessonIdx + 1) / ALL_LESSONS.length) * 100}%` }} />
                </div>
                <p className="text-[10px] text-gray-400 mt-1.5">Lesson {lessonIdx + 1} of {ALL_LESSONS.length}</p>
              </div>

              <Link href="/spotting/pathology/test"
                className={`w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-gradient-to-r ${GRAD} text-white text-xs font-extrabold shadow-md hover:-translate-y-0.5 hover:shadow-lg transition-all`}>
                <Microscope size={13} /> Take Spotting Test
              </Link>
            </div>
          </aside>

          {/* Main content */}
          <div className="flex-1 min-w-0 w-full space-y-5">

            {/* Hero banner – reduced padding to py-4 on mobile */}
            <div className={`relative rounded-2xl overflow-hidden bg-gradient-to-r ${GRAD} shadow-lg`}>
              <div className="absolute -top-8 -right-8 w-36 sm:w-48 h-36 sm:h-48 rounded-full bg-white/10 pointer-events-none" />
              <div className="absolute -bottom-6 -left-6 w-24 sm:w-32 h-24 sm:h-32 rounded-full bg-white/10 pointer-events-none" />
              <div className="absolute bottom-3 right-4 opacity-10 pointer-events-none select-none text-6xl sm:text-8xl">{EMOJI}</div>
              <div className="relative z-10 px-4 py-4 sm:px-7 sm:py-7">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/20 text-white text-[9px] sm:text-[10px] font-bold uppercase tracking-widest mb-2.5">
                  <Microscope size={9} /> Pathology Lesson · {CAT}
                </div>
                <h1 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-extrabold text-white leading-tight mb-1.5 break-words">
                  {TITLE}
                </h1>
                <p className="text-white/80 text-xs sm:text-sm">Lesson {lessonIdx + 1} of {ALL_LESSONS.length} · Detailed pathology</p>
                <div className="flex flex-wrap gap-1.5 mt-3">
                  <span className="px-2 py-0.5 rounded-full bg-white/20 text-white text-[9px] sm:text-[10px] font-semibold">Pathology</span>
                  <span className="px-2 py-0.5 rounded-full bg-white/20 text-white text-[9px] sm:text-[10px] font-semibold">{CAT}</span>
                </div>
              </div>
            </div>

            {/* Points of Recognition */}
            <div className="relative rounded-2xl border border-gray-200 bg-white overflow-hidden shadow-sm">
              <div className={`absolute top-0 left-0 right-0 h-[3px] bg-gradient-to-r ${GRAD}`} />
              <div className="p-4 sm:p-6">
                <div className="flex items-center gap-3 mb-4">
                  <div className={`w-8 h-8 rounded-xl bg-gradient-to-br ${GRAD} flex items-center justify-center shrink-0`}>
                    <CheckSquare className="w-4 h-4 text-white" />
                  </div>
                  <h2 className="text-sm sm:text-base font-extrabold text-gray-900">Points of Recognition</h2>
                </div>
                <ul className="space-y-2">
                  {DATA.points.map((point, i) => (
                    <li key={i} className="flex items-start gap-3 p-2 rounded-lg bg-fuchsia-50/60 border border-fuchsia-100">
                      <span className={`w-5 h-5 rounded-lg bg-gradient-to-br ${GRAD} flex items-center justify-center text-white text-[9px] font-extrabold shrink-0 mt-0.5`}>{i + 1}</span>
                      <span className="text-xs sm:text-sm text-gray-700 leading-snug font-medium">{point}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Slide images */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {DATA.images.map((src, idx) => (
                <figure key={idx} className="bg-gray-50 rounded-xl p-2 border border-gray-200 cursor-zoom-in" onClick={() => setLightbox(src)}>
                  <img src={src} alt={`${TITLE} slide ${idx + 1}`} className="w-full h-auto rounded-lg shadow-sm" />
                  <figcaption className="text-xs text-gray-600 mt-2 text-center font-medium">
                    {idx === 0 ? "Low magnification" : "High magnification"}
                  </figcaption>
                </figure>
              ))}
            </div>

            {/* PathologyOutlines link */}
            <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-indigo-50/60 border border-indigo-100">
              <p className="text-[11px] text-indigo-500 font-semibold">Image reference: PathologyOutlines.com</p>
              <a href={PO_URL} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 hover:text-pink-600 transition-colors">
                View topic <ExternalLink className="w-2.5 h-2.5" />
              </a>
            </div>

            {/* Ad between sections (added 2026-09-23). Plain div, never inside anything animated (gotcha 29). */}
            <div>
              <AdSlot slot={process.env.NEXT_PUBLIC_ADSENSE_SLOT_LESSON} className="min-h-[250px]" />
            </div>

            {/* Detailed theory */}
            <div className="relative rounded-2xl border border-gray-200 bg-white overflow-hidden shadow-sm">
              <div className={`absolute top-0 left-0 right-0 h-[3px] bg-gradient-to-r ${GRAD}`} />
              <div className="p-4 sm:p-6 md:p-8">
                <div className="flex items-center gap-3 mb-6">
                  <div className={`w-8 h-8 rounded-xl bg-gradient-to-br ${GRAD} flex items-center justify-center shrink-0`}>
                    <BookOpen className="w-4 h-4 text-white" />
                  </div>
                  <h2 className="text-sm sm:text-base font-extrabold text-gray-900">Detailed Pathology</h2>
                </div>
                <div className="space-y-5">
                  <div>
                    <h3 className="text-sm font-bold text-gray-900 mb-2">Definition</h3>
                    <p className="text-xs sm:text-sm text-gray-700 leading-relaxed">{DATA.definition}</p>
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-gray-900 mb-2">General / Essential Features</h3>
                    <BulletList items={DATA.generalFeatures} />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-gray-900 mb-2">Sites</h3>
                    <BulletList items={DATA.sites} />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-gray-900 mb-2">Pathophysiology</h3>
                    <p className="text-xs sm:text-sm text-gray-700 leading-relaxed">{DATA.pathophysiology}</p>
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-gray-900 mb-2">Etiology</h3>
                    <BulletList items={DATA.etiology} />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-gray-900 mb-2">Clinical Features</h3>
                    <BulletList items={DATA.clinicalFeatures} />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-gray-900 mb-2">Diagnosis</h3>
                    <BulletList items={DATA.diagnosis} />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-gray-900 mb-2">Treatment</h3>
                    <BulletList items={DATA.treatment} />
                  </div>
                </div>
              </div>
            </div>

            {/* Ad after the pathology theory. */}
            <div>
              <AdSlot slot={process.env.NEXT_PUBLIC_ADSENSE_SLOT_LESSON} className="min-h-[250px]" />
            </div>

            {/* Video lesson */}
            {VIDEO_URL && (
              <div className="relative rounded-2xl border border-gray-200 bg-white overflow-hidden shadow-sm">
                <div className={`absolute top-0 left-0 right-0 h-[3px] bg-gradient-to-r ${GRAD}`} />
                <div className="p-4 sm:p-6">
                  <div className="flex items-center gap-3 mb-4">
                    <div className={`w-8 h-8 rounded-xl bg-gradient-to-br ${GRAD} flex items-center justify-center shrink-0`}>
                      <Video className="w-4 h-4 text-white" />
                    </div>
                    <h2 className="text-sm sm:text-base font-extrabold text-gray-900">Video Lesson</h2>
                  </div>
                  <div className="relative rounded-xl overflow-hidden bg-black" style={{ paddingTop: "56.25%" }}>
                    <iframe
                      src={`https://www.youtube.com/embed/${VIDEO_URL.split('v=')[1]?.split('&')[0] || VIDEO_URL.split('youtu.be/')[1]?.split('?')[0]}`}
                      title={VIDEO_TITLE}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                      className="absolute inset-0 w-full h-full"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* References */}
            <div className="relative rounded-2xl border border-gray-200 bg-white overflow-hidden shadow-sm">
              <div className={`absolute top-0 left-0 right-0 h-[3px] bg-gradient-to-r ${GRAD}`} />
              <div className="p-4 sm:p-6">
                <div className="flex items-center gap-3 mb-4">
                  <div className={`w-8 h-8 rounded-xl bg-gradient-to-br ${GRAD} flex items-center justify-center shrink-0`}>
                    <Library className="w-4 h-4 text-white" />
                  </div>
                  <h2 className="text-sm sm:text-base font-extrabold text-gray-900">References</h2>
                </div>
                <ul className="space-y-2">
                  <li className="text-xs text-gray-600 leading-relaxed pl-3 border-l-2 border-gray-200">Kumar V, Abbas AK, Aster JC. Robbins & Cotran Pathologic Basis of Disease (10th ed.). Elsevier. 2020.</li>
                  <li className="text-xs text-gray-600 leading-relaxed pl-3 border-l-2 border-gray-200">Harsh Mohan. Textbook of Pathology (8th ed.). Jaypee Brothers. 2019.</li>
                  <li className="text-xs text-gray-600 leading-relaxed pl-3 border-l-2 border-gray-200">Bancroft JD, Layton C. Bancroft's Theory and Practice of Histological Techniques (8th ed.). Elsevier. 2019.</li>
                  <li className="text-xs text-gray-600 leading-relaxed pl-3 border-l-2 border-gray-200 flex items-center gap-1">
                    PathologyOutlines.com. (2024). <a href={PO_URL} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-indigo-600 hover:text-pink-600"><ExternalLink className="w-3 h-3" /> View topic</a>
                  </li>
                </ul>
              </div>
            </div>

            {/* Ad after the lesson, before navigation. */}
            <div>
              <AdSlot slot={process.env.NEXT_PUBLIC_ADSENSE_SLOT_LESSON} className="min-h-[250px]" />
            </div>

            {/* Prev / Next */}
            <div className="grid grid-cols-2 gap-3 pt-2">
              {DATA.prev ? (
                <Link href={`/spotting/pathology/${DATA.prev.id}`}
                  className="group relative flex items-center gap-2 sm:gap-3 bg-white rounded-2xl border border-gray-200 shadow-sm p-3 sm:p-4 hover:-translate-y-0.5 hover:shadow-md transition-all overflow-hidden min-w-0">
                  <div className={`absolute top-0 left-0 right-0 h-[3px] bg-gradient-to-r ${GRAD}`} />
                  <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-xl bg-fuchsia-50 border border-fuchsia-100 flex items-center justify-center flex-shrink-0">
                    <ChevronLeft size={15} className="text-fuchsia-600" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[9px] font-bold uppercase tracking-widest text-gray-400 mb-0.5">Previous</p>
                    <p className="text-[10px] sm:text-xs font-semibold text-gray-800 leading-tight truncate">{DATA.prev.title}</p>
                  </div>
                </Link>
              ) : <div />}
              {DATA.next ? (
                <Link href={`/spotting/pathology/${DATA.next.id}`}
                  className="group relative flex items-center justify-end gap-2 sm:gap-3 bg-white rounded-2xl border border-gray-200 shadow-sm p-3 sm:p-4 hover:-translate-y-0.5 hover:shadow-md transition-all overflow-hidden min-w-0">
                  <div className={`absolute top-0 left-0 right-0 h-[3px] bg-gradient-to-r ${GRAD}`} />
                  <div className="min-w-0 text-right">
                    <p className="text-[9px] font-bold uppercase tracking-widest text-gray-400 mb-0.5">Next</p>
                    <p className="text-[10px] sm:text-xs font-semibold text-gray-800 leading-tight truncate">{DATA.next?.title}</p>
                  </div>
                  <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-xl bg-fuchsia-50 border border-fuchsia-100 flex items-center justify-center flex-shrink-0">
                    <ChevronRight size={15} className="text-fuchsia-600" />
                  </div>
                </Link>
              ) : <div />}
            </div>

            {/* Take test CTA */}
            <div className={`relative rounded-2xl bg-gradient-to-r ${GRAD} overflow-hidden p-5 sm:p-7`}>
              <div className="absolute -top-8 -right-8 w-36 h-36 rounded-full bg-white/10 pointer-events-none" />
              <div className="relative z-10 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div>
                  <p className="text-white font-extrabold text-sm sm:text-base mb-0.5">Ready to test yourself?</p>
                  <p className="text-white/80 text-xs">Apply what you've learned in the Pathology Spotting Test</p>
                </div>
                <Link href="/spotting/pathology/test"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white text-fuchsia-700 font-extrabold text-sm shadow-lg hover:-translate-y-0.5 hover:shadow-xl transition-all shrink-0">
                  <Microscope size={15} /> Take the Test
                </Link>
              </div>
            </div>

          </div>
        </div>
      </div>

      {/* Scroll to top */}
      {showScrollTop && (
        <button onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          className={`fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-30 w-10 h-10 rounded-2xl bg-gradient-to-br ${GRAD} text-white shadow-lg hover:-translate-y-0.5 transition-all flex items-center justify-center`}>
          <ArrowUp size={17} />
        </button>
      )}
    </section>
  );
}