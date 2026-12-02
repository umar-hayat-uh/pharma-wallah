# PharmaWallah — Project Entry Point

> **Read this file first.** It is the index to the persistent project intelligence in `.claude/`.
> Keeping that system current is a **core project requirement**, not optional documentation.

---

## 1. Project Overview

**PharmaWallah** — an AI-assisted pharmacy education platform for pharmacy students (Pakistan-first,
Doctor-of-Pharmacy curriculum) plus a **clinical decision-support sub-brand** served on the
`clinical.*` subdomain for practising pharmacists.

The product is unusually broad for its size. Seven distinct pillars share one Next.js app:

| Pillar | What it is |
| --- | --- |
| **Calculation tools** | 106 standalone pharmacy calculators under `/calculation-tools/<tool>` (re-counted 2026-10-08) |
| **Courses & MCQ bank** | Semester → subject → unit markdown lessons + per-subject MCQ banks |
| **Spotting labs** | Histology / pathology / powder-microscopy slide lessons + timed identification tests |
| **Virtual Labs** | `/virtual-labs`: 4 3D labs, one complete experiment each — titration assay, Simple Syrup, dose–response, powdered clove microscopy (replaced the 8 legacy `/simulations` labs, 2026-10-20) |
| **Osteology Lab** | `/osteology-lab`: 22 bones + 17 joints in 3D (Z-Anatomy), spotting, viva, server-marked mock practicals (added 2026-10-18) |
| **Tournament** | Entry-code-gated science-fair competition with server-authoritative scoring + leaderboard |
| **Clinical subdomain** | Drug finder, interaction checkers, AMR surveillance, ADR, encyclopedia, literature search |

A seventh surface is not a pillar but a **target**: `desktop/` + `src-tauri/` package the
calculators as an offline Windows program (Tauri 2). See `desktop/README.md`.

Cross-cutting: Supabase auth, a progress/streak dashboard, a Q&A community, an AI chat tutor,
a prescription reader, and a PWA shell.

### Verified stack (installed versions, read from `node_modules/*/package.json`)

| Package | Installed | Notes |
| --- | --- | --- |
| `next` | **14.2.35** | App Router. **Not** Next 15/16 — `cookies()`/`headers()` are sync-compatible here |
| `react` / `react-dom` | **18.3.1** | |
| `typescript` | **5.9.3** | `strict: true`, `noEmit`, path alias `@/*` → `./src/*` |
| `tailwindcss` | **3.4.19** | v3, JS config at `tailwind.config.ts`, `darkMode: "class"` |
| `mongoose` | **9.3.3** | |
| `mongodb` (native driver) | **6.x** | Used *separately* from mongoose — see Known Gotchas |
| `@supabase/supabase-js` | **2.108.2** | |
| `@supabase/ssr` | **0.12.0** | |
| `@upstash/redis` | **1.38.1** | REST-based, safe in serverless |
| `@upstash/ratelimit` | **2.0.8** | |
| `ai` / `@ai-sdk/google` | **6.0.178** / **3.0.72** | Vercel AI SDK — used only by the prescription reader |
| `@google/generative-ai` | **0.24.1** | Direct Gemini SDK — used by the chat tutor |
| `framer-motion` | **11.18.2** | Animation on nearly every page |
| `lucide-react` | 0.575.x | The icon library. `@iconify/react` also present but marginal |
| `recharts` / `three` / `konva` | 3.7.0 / 0.185.1 / 9.3.22 | Charts / molecule viewer / canvas simulations |
| ~~`next-auth`~~ | removed 2026-11-30 | Was installed but never imported (with 28 other unused packages, `docs/performance/PHASES_2-6.md` §5). Auth is Supabase |
| `@capacitor/core` / `cli` / `android` / `ios` | **8.5.2** | Wraps `mobile/out` as an offline Android **and iOS** app. iOS uses the SPM template, so `cap add`/`cap sync ios` run on Linux; only compiling needs Xcode |
| `@capacitor/share` / `filesystem` / `keyboard` | **8.0.2** / **8.1.3** / **8.0.5** | Added 2026-09-22 (user choice). Share sheet for the lab-record card, and the iOS keyboard accessory bar. Both apps only — the website never loads them |
| `openchemlib` | **9.25.0** | Added 2026-09-16 (user choice). Cheminformatics for `/molecular-lab` only: SMILES/MOL parsing, 2D layout, 3D conformers + MMFF94, MCS. Lazy, in a Web Worker (§6 rule 18) |
| `@babylonjs/core` | **9.30.0** (exact) | Added 2026-10-22 (owner's brief). Pharmaceutical Chemistry virtual lab only, lazy-loaded from `virtual-labs/babylon/` |
| `@techstark/opencv-js` | **4.12.0-release.1** | Added 2026-09-16 (user choice). OpenCV.js with embedded WASM, 10.8 MB — used **only** by the colony counter, emitted as a static asset (MEMORY gotcha 89) |

Runtime: **Node v24.19.0**, **pnpm 10.28.1** (declared `packageManager`), npm 12.0.2.

### Commands that actually exist

```bash
npm run dev      # next dev
npm run build    # next build   — REQUIRES a populated .env, see Known Issues
npm run start    # next start
npm run lint     # next lint    — NOT CONFIGURED, see Known Issues
npx tsc --noEmit # type-check   — the only reliable static check today
node --test scripts/tlc-rf.test.mts scripts/colony-counter.test.mts   # 41 unit tests for two tools only
node --test scripts/molecular-lab.test.mts                             # 21 unit tests, Molecular Lab
node --test scripts/community.test.mts                                 # 19 unit tests, community pure layer
node --test scripts/ai-guide.test.mts                                  # 34 unit tests, AI Guide pure layer
node --test scripts/dissolution-rate.test.mts                          # 28 unit tests, Dissolution Rate Constant
node --test scripts/split-for-ads.test.mts                             # 6 unit tests, lesson ad spacing
node --test scripts/battle-royale.test.mts                             # 23 unit tests, Battle Royale schemas/format/station/titles
node --test scripts/stability-kinetics.test.mts                        # 26 unit tests, Drug Stability Kinetics
node --test scripts/virtual-labs.test.mts                              # 65 unit tests, Virtual Labs (engine, equipment gate/bypass, modes, science, 4 scripted runs, manifest)
node --test scripts/osteology.test.mts                                 # 17 unit tests, Osteology Lab (content, assets, questions, token)
node --test scripts/pharmaceutics-lab.test.mts                         # 9 unit tests, Pharmaceutics lab science + RoboPharma sync
node --test scripts/progress-batch.test.mts scripts/consent.test.mts scripts/route-metadata.test.mts scripts/preview-images.test.mts  # 23 (2026-11-30, performance)
node scripts/generate-route-metadata.mjs  # REQUIRED after adding/removing a page: writes its metadata layout (static rendering)
node scripts/optimize-images.mjs          # WebP siblings for course previews + large spotting slides (images are not optimised at runtime)
node scripts/build-molecule-library.mts   # regenerate the Molecular Lab library from PubChem (network)
```

```bash
npm run mobile:build   # regenerate routes + static export of every calculator -> mobile/out
npm run mobile:sync    # mobile:build + `cap sync android`
npm run mobile:open    # open the native project in Android Studio
npm run ios:sync       # mobile:build + `cap sync ios`   — runs on Linux (SPM, no CocoaPods)
npm run ios:open       # open the Xcode project          — macOS only
npm run ios:assets     # regenerate the iOS icon + launch screen from the brand mark
```

```bash
npm run desktop:build  # regenerate routes + static export of the calculators -> desktop/out
npm run desktop:audit  # prove the built desktop bundle cannot reach the network
npm run desktop:icons  # regenerate src-tauri/icons from the PharmaWallah mark
npm run tauri:dev      # run the Windows app against a live Next dev server (needs Rust)
npm run tauri:build    # routes -> export -> audit -> Windows installer (RUN ON WINDOWS)
```

`npm run predeploy` / `npm run deploy` (gh-pages) are **stale and cannot work** — the app has API
routes and middleware, so it can never be statically exported to `out/`. (The Android app sidesteps
this with a *second* Next project root, `mobile/` — see §5.)

---

## 2. Start Here

| File | What it's for | Read it when |
| --- | --- | --- |
| `CLAUDE.md` (this file) | Entry point, stack, rules, current state, work log | Always, first |
| `.claude/PROTOCOL.md` | The mandatory step-by-step workflow | Every task. Executed, not skimmed |
| `.claude/MEMORY.md` | Durable facts: architecture decisions, invariants, gotchas | Before touching data, auth, or caching |
| `.claude/PROJECT_MAP.md` | "Where is X implemented?" | Before searching the repo by hand |
| `.claude/ROADMAP.md` | Reconciled feature status and what to build next | Starting new work, or asked "what's next" |
| `.claude/SKILLS.md` | Index of reusable procedures | Before inventing an approach |
| `.claude/BRAND_KIT.md` | Brand & content brief: colours, type, logo, voice, publishable figures | Writing marketing/social copy, or any user-facing count |
| `.claude/skills/<name>/SKILL.md` | One procedure, deeply repo-specific | When its trigger matches |
| `.claude/history/YYYY-MM.md` | Archived work-log entries | Rarely — only for older context |

### Short workflows

**Understand a feature** → `.claude/PROJECT_MAP.md` to find the files → read those files →
`.claude/skills/analyze-feature/SKILL.md` if it spans subsystems.

**Continue development** → `.claude/PROTOCOL.md` → `.claude/ROADMAP.md` §Recommended Next Feature →
the matching domain skill → implement → verify against §4 baselines → knowledge sync.

**Fix a bug** → `.claude/skills/debug-issue/SKILL.md` → reproduce → `.claude/MEMORY.md` §Known
Gotchas (a large share of bugs here are already-known traps) → fix → verify → knowledge sync.

---

## 3. Source-of-Truth Rule

**Current code beats documentation, always.** If this file, `MEMORY.md`, `PROJECT_MAP.md`,
`ROADMAP.md`, or a skill disagrees with the code:

1. **Verify** against the code — read it, don't assume.
2. **Follow the code.**
3. **Correct the stale doc as part of that same task**, before reporting done.

A doc that is wrong is worse than a doc that is missing, because it will be trusted.

---

## 4. "follow protocol"

When the user says **"follow protocol"** (or "follow the protocol"), that is an instruction to
**read `.claude/PROTOCOL.md` and execute its numbered steps for the task at hand** — not to
acknowledge that a protocol exists. Do the steps. Report in the protocol's `## Report` format.

---

## 5. Architecture Summary

### Routing and shells
- Next.js **App Router**, all under `src/app/`.
- Three top-level route surfaces:
  - `src/app/(site)/…` — the main student-facing site (route group, no URL segment).
  - `src/app/clinical/…` — the clinical sub-brand.
  - `src/app/api/…` — route handlers **and, unusually, plain data modules** (see Gotchas).
- A **fourth, separate Next.js project root**: `mobile/` — the offline Android app. It contains
  only the 98 calculators, uses `output: "export"`, and has no API routes or middleware, so it
  *can* be statically exported (the main app cannot). Its pages are generated one-line re-exports
  of the real tool files, so calculators are never duplicated. Capacitor packages `mobile/out`
  into the APK. See `.claude/skills/android-app-capacitor/SKILL.md`.
- `src/app/layout.tsx` is the single root layout. It reads the `x-subdomain` request header
  (set by middleware) to switch metadata and pass `isClinicalSubdomain` into `AppShell`.
- `src/middleware.ts` does two jobs: hostname-based `clinical.` subdomain tagging, and auth
  gating for a **small explicit allowlist** of protected paths.

### Auth
- **Supabase Auth** (`@supabase/ssr`), cookie-based. There is no NextAuth despite the dependency.
- Browser: `createClient()` from `src/lib/supabase.ts`, consumed via `useSupabaseUser()`.
- Server: `createServerSupabaseClient()` from `src/lib/supabase-server.ts` (anon key + user cookies).
- Service role: `createServiceSupabaseClient()` (same file) or the `supabaseAdmin` singleton in
  `src/lib/supabase-admin.ts`. **Both bypass RLS.**

### Authorization — two different models coexist
This is the single most important architectural fact in the repo.

1. **Route-enforced** (progress, tournament, admin): the handler authenticates with the *user*
   client, then does all data access with the **service-role** client. RLS is bypassed, so the
   `.eq("user_id", user.id)` / ownership filter **in the handler is the only thing protecting the
   data**. Drop the filter and you leak every user's rows.
2. **RLS-enforced** (Q&A community, AMR): the handler uses only the anon/user client, so Postgres
   RLS policies decide what is visible. Those policies live in the Supabase dashboard and are
   **not in this repo**.

Admin authorization is a **hardcoded email allowlist**, duplicated in three files.

### Data stores — three of them
- **Supabase Postgres** — auth, `progress` + child tables, Q&A (`questions`/`answers`/`votes`),
  tournament (`entry_codes`, `tournament_registrations`, `tournament_scores`,
  `tournament_leaderboard_best` view, `claim_tournament_attempt` RPC), `amr_surveillance`, and
  the clinical literature caches (`pubmed_cache`, `medlineplus_cache`, `clinicaltrials_cache`).
- **MongoDB** — two separate connections to two separate databases (see Gotchas). Used purely as
  a **cache and content store** for external drug data and for unit comments.
- **Upstash Redis** — rate limiting, progress cache, tournament attempt sessions, leaderboard cache.
  Every use is designed to **degrade gracefully** if Redis is absent, except the tournament paths.

### External integrations
RxNorm, openFDA, DailyMed, MedlinePlus, PubMed (NCBI E-utilities), ClinicalTrials.gov — all in
`src/lib/api/*.ts`, all wrapped by a route under `src/app/api/clinical/` or `src/app/api/drugs/`.
Google **Gemini** powers the chat tutor, prescription reader, histology evaluation, and colony
counting. **Resend** sends the contact form email.

### Content
Course lesson prose is **markdown on disk** in `content/<subject>/<unit>.md` (69 files; repo root, **not** `public/` — server-read only since 2026-09-23),
plus a smaller `src/content/` tree. Subject/unit metadata is **TypeScript**, in
`src/lib/courses/subjects/`, registered through `src/lib/courses/registry.ts`.

---

## 6. Engineering Rules

These are conventions **observed in the code**, not aspirations.

1. **Path alias `@/`** for everything under `src/`. The two `lib/mongodb` imports that use
   relative `../../../../lib/mongodb` are the root-level client — that is deliberate, not a typo.
2. **Route handlers return `NextResponse.json(...)`** with an explicit status. Errors use
   `{ error: "message" }`. Several routes define a local `errorResponse(message, status)` helper.
3. **Validate and clamp every query param.** The established pattern (`src/app/api/qa/questions/route.ts`)
   parses, checks `Number.isFinite`, and clamps against a `MAX_*` constant declared at module top.
4. **Never trust a client-supplied score, answer, or authorization claim.** The tournament is the
   reference implementation: answers are checked server-side, the running score lives in Redis, and
   `submit-score` reads the score from Redis rather than the request body.
5. **Strip answer keys before sending question data to the browser** (`toPublicMCQ` /
   `toPublicFlashcard` in `src/app/api/tournament/game-questions/route.ts`).
6. **Rate-limit anything anonymous or expensive.** Use the shared limiters, not ad-hoc ones.
7. **Caches fail open, never closed.** Redis read/write failures are logged and the code falls
   through to Postgres. `checkLimit()` in `src/lib/rateLimit.ts` explicitly returns success on error.
8. **Partial failures degrade a section, not the page.** See the `Promise.allSettled` + `unwrap`
   pattern in `GET /api/progress`.
9. **Mongoose models guard against hot-reload recompilation**: `models.X || model("X", schema)`.
10. **Client components are the default for pages** — nearly every page starts with `"use client"`.
    Server-side work happens in route handlers and `src/actions/lesson.ts`.
11. **Comments explain *why*.** The existing code has genuinely good rationale comments. Match that
    density; don't strip them, and don't add noise.
12. **Tailwind uses the project's brand tokens** (`brandBlue`, `brandGreen`, `clinicalPrimary`, …)
    from `tailwind.config.ts`. Spotting/test pages instead use local hex design-token constants.
13. **`lucide-react` for icons, `framer-motion` for motion.** Don't introduce a third of either.
    **One documented exception:** the landing page (`src/components/Home/landing/`) uses **GSAP**
    for scroll pinning, scrubbing and the SVG plugins framer-motion has no equivalent for. GSAP is
    confined to that directory — nothing else in `src/` may import it, or a ~70 KB library lands on
    all ~170 routes. *(`/about-us` was a fourth exception for a few hours on 2026-09-16; the page was
    rebuilt the same day without GSAP, so it no longer is.)*
    **Third exception (2026-09-14, user request): `(tools)/serial-diluation/_useBenchMotion.ts`**, same lazy `import("gsap")` pattern, no ScrollTrigger. **Second exception (2026-09-13, user request): `src/components/dashboard/`**,
    which loads GSAP with a dynamic `import()` after first paint (`useDashboardMotion.ts`). The landing page also loads two scoped faces via `next/font` (JetBrains Mono
    for instrument labels, Caveat for marker annotations); Outfit remains the only site-wide face.
14. **A page's bespoke CSS goes in a namespaced stylesheet next to its components**, imported by
    the page's client component (`landing.css` under `.pw-idx`), never in `globals.css`.
    `globals.css` is loaded by every route; three of its rules (`html{scroll-behavior:smooth}`,
    `ul/li` list styling, `input{background:#fff!important}`) will fight a bespoke page, so
    neutralise them inside your namespace rather than editing them.
15. **No black grounds — the theme is the blue→green brand gradient** (user rule, 2026-09-13).
    Strong surfaces use `BRAND_SURFACE` / `BRAND_BUTTON` from `src/components/page-kit/brand.ts`
    (gradient + a navy scrim that makes white text pass contrast). Ink stays a text colour.
16. **No `backdrop-filter` on anything `position: fixed`** — it re-blurs scrolling content every
    frame and was measured as the main scroll-lag source (`MEMORY.md` gotcha 51).
17. **OpenCV.js is confined to `src/components/calculators/colony/`** (2026-09-16, user choice over
    plain TypeScript). It is 10.8 MB: load it only through `colony/opencv.ts` (static asset + worker),
    never import it from anything another page loads.
18. **OpenChemLib and 3Dmol live in `src/components/molecular-lab/`, with exactly one other consumer**
    (2026-09-16; exception added 2026-09-20 at the user's request). Both are loaded
    with dynamic `import()` (OpenChemLib inside `chem.worker.ts`, main-thread fallback in `chem-tasks.ts`);
    nothing else may import them **except `src/components/encyclopedia/Structure3D.tsx`**, the drug card's
    3D structure, which reuses `Viewer3D`, `chem.ts` and `model3d.ts` rather than re-implementing them.
    That file is itself behind `next/dynamic` in `StructurePlate.tsx` and only mounts when the reader
    presses "3D", so `/encyclopedia` first load stays at 113 kB and the shared chunks stay clean —
    **verified by grepping the built shared chunks for both libraries (0 hits)**. Any *third* consumer
    needs the same proof before it lands. Chemistry that can be computed from the graph (formula, weight, valence,
    groups) is computed in `graph.ts`/`groups.ts`, never by an AI model and never by waiting for the library.

---

## 7. Current Project State

### Current Branch / Focus
- **2026-09-16:** the tree was clean at `cfda61a about us`; session `pharma-wallah-2a`'s TLC analyzer,
  colony counter, app redesign and **APK v1.3** are uncommitted on top of it (see §8).
- Branch: **`main`** (the only branch; also the PR target). Historically the working tree was **NOT clean** — a
  large body of work is staged but uncommitted (the whole `.claude/` system, `mobile/`, `android/`,
  the landing-page redesign, the header/MegaMenu, the shared calculator UI kit, and the AdSense
  scaffolding). The user committed a snapshot as `12adf1b New changes` (2026-09-13 16:46), but sessions
  kept working after it — **don't assume `git log` reflects the tree.**
- Focus: **site-wide redesign with the `top-design` skill** — a multi-session job tracked in
  **`.claude/redesign-tracker.md`** (read it first if continuing). Phase 0 is done and **waiting for
  the user to pick a direction per page family** (preview artifact linked from the tracker). No
  family may be rolled out before its direction is chosen.
- **Two Claude sessions may be working in the tree at once** (it happened on 2026-09-13) — check
  `git status` and `ListAgents` before editing a shared directory. `MEMORY.md` §8 gotcha 46.
- Typography: the site is now single-typeface (**Outfit**, variable) across web and APK.
- **There are now FOUR build targets, not two**: the website (`src/`), the Android app
  (`mobile/` + `android/`), an iOS target in progress (`ios/`, session `pharma-wallah-9d`), and the
  **Windows desktop app** (`desktop/` + `src-tauri/`, Tauri 2, added 2026-09-22). All of them
  compile the same calculator files; none of them may be broken by a change to `src/`.
- **Up to four Claude sessions have worked in this tree at once** (2026-09-22). Check `git status`
  and `ListAgents`, and announce which shared files you are taking, before editing one.

### Recently Completed
- **Performance Phases 2–6 (2026-11-30, uncommitted, session `pharma-wallah-b1`)** — 0 → **307 prerendered pages**
  with every route's SEO head identical (319 URLs × 2 hosts diffed); recharts lazy on all chart calculators (median
  first load 289 → 176 kB); course previews and spotting slides as WebP (Physical Pharmacy page 32 MB → 0.4 MB);
  AMR explorer 9 → 3 requests; bulk progress writes; 29 unused packages and 49 dead files removed; node_modules
  re-synced to the lockfile (owner-approved). Report: `docs/performance/PHASES_2-6.md`. See §8.
- **Performance audit + Phase 1 (2026-11-30, branch `performance/phase-1-optimization`, not committed/deployed)** —
  narrower middleware, consent geo fixed for Netlify, Vercel scripts out, AdSense lazy, clinical chrome split, Gemini
  routes limited, CDN caching on public APIs, openFDA budget, debounced autocomplete, PDF libs on click. Root-layout JS
  258 → 211 KB gz. **The live site is down (`usage_exceeded`, Known Issue 24).** See §8.
- **Brand film ad-10 (2026-11-28)** — "The Future of Pharmacy Learning", 60 s, 1920×1080: eight scenes over a
  three.js world, real captures of the live site, an original score. Source outside the repo; the MP4 is also in the
  gitignored `public/videos/`. **The sound has not been listened to.** See §8.
- **Logo reveal (2026-11-27)** — a 5 s, 1920×1080, 60 fps animated logo with procedural sound, on the lab-white
  ground and with no background (ProRes 4444 + WebM, dark and light lettering). Outside the repo. See §8.
- **Pharm Chem virtual lab on Babylon.js (2026-10-22)** — the one lab migrated (others stay three.js); `?engine=three`
  for the old room. Tests 65/65, build passes; **not tested on a real phone/GPU.** See §8 and `docs/virtual-labs/BABYLON_MIGRATION.md`.
- **Virtual Labs immersive upgrade (2026-10-21)** — experiments are now performed on the 3D equipment (engine-enforced
  instrument controllers; step cards removed), Learning/Practical modes, a true full-screen layer with phone bottom
  sheet + joystick, and sharp rendering on phones (the cause was a forced Low tier at 1× pixel ratio). All four labs
  driven end to end in headless Chrome on desktop and phone. **Not deployed; not on a real phone.** See §8.
- **3D Virtual Labs (2026-10-20)** — `/virtual-labs`: four plain-three.js rooms (Pharm Chem, Pharmaceutics, Pharmacology,
  Pharmacognosy), one complete experiment each, a pure typed engine, every 3D action also a panel control (2D lab), mobile
  layout. Legacy `/simulations` (8 labs) and `/compounding-lab` removed with 308s. All four UoK syllabus-verified (PHC-607,
  PHT-402, PHL-612, PHG-411); **none faculty-reviewed; not deployed; not tested on a real phone/GPU.** See §8.
- **ad-09 Virtual Osteology Lab reel + lab mobile fixes (2026-10-18, later)** — 30 s reel with the lab's own 3D models drawn
  live by three.js (outside the repo); lessons no longer overflow phones; exam clock fixed. See §8.
- **Virtual Osteology & Arthrology Lab (2026-10-18)** — `/osteology-lab`: 22 bones and all 17 joints of the brief
  in 3D from Z-Anatomy (repeatable Blender pipeline, landmark markers at Z-Anatomy's own anchors), lessons,
  articulation explorer, spotting (191 renders, no X-rays), viva + skeleton identification, 8 timed mock exams marked
  server-side, progress via existing tables. Content fact-checked in a second pass (33 fixes). **Not deployed; not
  reviewed by a named anatomy teacher; no specimen photographs.** See §8.
- **ad-08 "One Platform" reel (2026-10-17)** — 20 s, white ground, the first ad animated with **GSAP** (vendored in the
  kit, frame-exact via `tl.seek`); Dilution, Kinetics, Calibration Curve and Dissolution on their own examples, chart
  lines redrawn from the charts' own SVG; new transition types and a new "swipe" cut sound. Outside the repo. See §8.
- **AdSense remediation, phases 1–5 (2026-10-13)** — audit, kebab-case URLs with 301s, per-page metadata, noindex
  table, ad units off by default, consent banner, bylines, Sources on 76 calculators, 25 draft guides, board
  privacy, privacy v3.2 / terms v1.2. **Owner: see `HUMAN_TODO.md`.** See §8.
- **AdSense remediation (2026-10-12, with session `pharma-wallah-da`)** — teaching sections on 21 calculators,
  five guides at `/guides`, `/editorial-policy`, honest counts and claims site-wide, JSON-LD, podium order fixed,
  Terms/Privacy reconciled. **Clinical dosing errors found, not fixed — owner decision.** Reports in `docs/`. See §8.
- **ad-07 Dose + Dilution reel (2026-10-11)**: 40 s, the Animal Weight-Based Dose and Serial Dose calculators
  ("Dose Calculation" / "Animal Dose Dilution" in the owner's brief), both typed into in the real app export,
  rendered with an original music bed. Outside the repo. See §8.
- **ad-06 Biopharmaceutics calculators reel (2026-10-11)**: 36 s, the whole Biopharm & PK collection, six real
  calculators driven in the app export (every figure re-derived), white end card, timed voice-over script.
  Outside the repo. See §8.
- **ad-05 "No Internet? No Problem." (2026-10-11)**: the offline-app reel from the owner's brief, plus a
  cover poster and a timed voice-over script. Every app screen was captured with the browser **offline**,
  so the "works offline" claim is now proven (MEMORY 195). Outside the repo. See §8.
- **`reel-ads` skill + ad-04 (2026-10-10)** — the owner's reel brief is now a skill (`.claude/skills/reel-ads/`), with the
  brand overrides spelled out; ad-04 "Stop Calculating the Hard Way" (25 s) uses real app frames captured by driving
  the app export. Videos stay outside the repo. See §8.
- **"How to use the calculators" guide + APK v1.5 + two ad videos (2026-10-08)** — one shared guide
  (`src/components/calculator-guide/`) at `/calculation-tools/how-to-use` on the web and `/how-to-use/`
  in the app: an 8-step tour plus a full guide written against what the calculators *actually* do
  (results are live; Calculate exists only on the 17 lab-record tools — MEMORY 190). Linked from the hub,
  every calculator, the header menu, the sitemap, the app's tool bar (?) and a first-use card on the app
  home. **APK v1.5 built and verified** (same certificate, 106 tools + guide) — **commit and deploy it.**
  Two 9:16 ads, kept **outside the repo** at `~/personal/pharmawallah-marketing/video/` (owner: not to go live). See §8.
- **Drug Stability Kinetics Calculator (2026-10-08)** — `/calculation-tools/stability-kinetics-calculator`,
  the Procaine HCl / 50 °C practical: absorbance → % remaining, three regressions, order by highest R²
  (the sheet's data are **zero** order, narrowly), k, t½, t90, four graphs, Steps 1–10. Same day, the user's
  "final prompt": opens pre-filled, Graph Analysis card, transformed-data table, residuals, 2-point minimum. See §8.
- **Battle Royale fixes (2026-09-30)** — full names on the board; certificates found by picking your name
  (no Player ID or email); ranking is now total then **shorter time**; Top-10 SQL in
  `supabase/queries/battle_royale_top10.sql`. **Owner: run `supabase/migrations/20260930_battle_royale_ranking.sql`,
  then Unfinalise → Finalise** (the new order swaps 10th/11th). See §8.
- **Battle Royale polish (2026-09-29)** — live top-3 podium on the home page (under the hero) and the
  leaderboard; `/battle-royale` is a three-button game menu; downloadable e-certificates (gold
  Achievement for the Top N once final, Participation for everyone) and performance titles; the home
  hero now fits one screen with the calculator buttons. See §8. Later the same day: an admin
  **Close tournament** button (public site → leaderboard + My result only). **Owner: run
  `supabase/migrations/20260929_battle_royale_closed.sql`.**
- **Battle Royale event app (2026-09-27, v2 same day)** — `/battle-royale`: register → pay at desk →
  admin issues a single-use Game Code → offline-first station (word search, matching, quiz) → live
  leaderboard (Upstash-cached). **Blocked on the owner running the SQL (v1 + v2, or
  `supabase/battle_royale_setup.sql`).** See §8.
- **Ads: 3–5 per content page, lesson files no longer public (2026-09-23/24)** — see the §8
  entry. Lessons 3–5, calculators 3, hub 4, spotting lessons 2–3; thin pages none. Every lesson
  with inline code was failing to hydrate (react-markdown 10) — fixed. **Deployed (`8527e56`) and
  verified live 2026-09-24**; waiting on the AdSense re-review.
- **AdSense "Low value content" rejection addressed in code (2026-09-23)** — every page now has
  its own title, description and absolute www canonical (173 of 216 live pages shared one title);
  `robots.txt` and `sitemap.xml` exist (217 URLs, derived); the clinical subdomain's duplicate copy
  of the site canonicalises to www; 9 broken internal links fixed; fake phone numbers, `#` social
  links, "Coming Soon" MCQ cards, the template's `/documentation` page and the duplicate `/mentor`
  page removed; the contact and careers forms actually send now; FAQ and privacy policy rewritten
  to be true; inflated figures corrected; the community feed (broken in production by a PostgREST
  ambiguity) fixed. **Not yet deployed. Owner steps remain** — see the §8 entry.
- **iOS app target added (2026-09-22)** — `ios/`, a Capacitor 8 Xcode project wrapping the *same*
  `mobile/out` bundle the APK wraps: 105 calculators, no login, no API, no account. Scaffolded and
  synced **on Linux** (Capacitor 8 uses SPM, not CocoaPods); brand icon and Outfit-set launch
  screen generated by `scripts/generate-ios-assets.mjs`; `Info.plist` asks for **no permissions**;
  the iOS decimal keypad gets an accessory bar so it can be dismissed; and the packaged apps trade
  Download/Print for a native **Share** of the lab-record card. **Never compiled** — that needs a
  Mac. See the §8 entry and the `ios-app-capacitor` skill.
- **Windows desktop app added (2026-09-22)** — a third packaged target, `desktop/` (Next static
  export) wrapped by `src-tauri/` (Tauri 2). Fully offline: no API, no auth, no cloud, no ad
  network, self-hosted fonts, and `npm run desktop:audit` fails the build if any of that changes.
  Ships all 105 calculators plus a dashboard, a 212-row searchable values library, 40 formulas, a
  unit converter, local calculation history and PDF/CSV/text export. **The Rust half has never been
  compiled** — there is no Rust toolchain on this machine and the host is Linux, so no installer
  exists yet. See the §8 entry and `desktop/README.md`.
- **`/pharmacy-counter` rebuilt as the Community Pharmacy Simulation Lab (2026-09-20)** — the old
  1,529-line six-step click-through with XP, combos and a countdown is replaced by a counter a
  student works at: fourteen gated stages (plus a ten-stage minor-ailment path), **ten clinical
  checks the student performs rather than acknowledges** (the finding is unreadable until a verdict
  is recorded), blocking findings that genuinely stop a supply, a shelf with batches and expiry that
  depletes as you dispense, a label printer, eight counselling checkpoints, patient questions scored
  on five dimensions, bench calculators, a reference desk, an intervention record, a till, and a
  debrief that reports six competencies with a learning point on every error. Ten cases across six
  tiers. Pure `data/` + `engine/` layer with **47 unit tests**. See the §8 entry and the
  `pharmacy-counter` skill.
- **Books Library removed, AI Guide rebuilt in its place (2026-09-20)** — the library linked scanned
  copies of commercial textbooks (and 38 of its 39 links were `"#"` anyway); it is deleted, its 35
  cover scans with it, and `/books-library` 308s to `/ai-guide`. The guide now streams answers, has
  five study modes, saved conversations, stop/regenerate/copy, real markdown styling, page metadata,
  and a panel pointing at the nine resources we actually own. **`/api/chat` is now rate limited,
  validated and clamped** — it was the app's largest unauthenticated money exposure. See the §8 entry.
- **Calculator kit migration COMPLETE (2026-09-20)** — all **104 of 104** tool pages import
  `@/components/calculators`; `grep -rL "@/components/calculators" src/app/(site)/calculation-tools/(tools)/*/page.tsx`
  returns nothing. The last 17 were migrated by session `pharma-wallah-86` with before/after CDP
  captures on every tool — **every displayed number is identical** to the pre-migration page. Phase 2
  of the redesign tracker is closed. The maths was copied, not corrected: ~10 further formula faults
  were found, are **stated on screen** on the affected pages, and are listed in the tracker
  (Known Issue 15 still applies).
- **Liquid-glass result cards and mode tabs (2026-09-20, user request)** — `ResultCard` and
  `ModeSwitch` in the shared kit, so it reaches all 104 calculators *and* the APK. Transform-only
  light layers (`calc-sheen`, `calc-tide` in `tailwind.config.ts`), a specular rim, and a
  brand-tinted `ModeSwitch` track so the selected pane reads as glass. Touch devices drop
  `backdrop-filter` via `[@media(hover:none)]` and get the same look from a pre-saturated fill —
  see MEMORY gotcha 51 and the note below.
- **Disk Diffusion Lab rebuilt (2026-09-20)** — `/simulations/disk-diffusion` is now Theory (Principle ·
  Materials · **illustrated nine-step Lab Guide** · Interpretation · Safety) plus a simulation the
  student *performs*: standardise the inoculum, choose an agar depth, swab the plate with live coverage
  scoring, place 4–6 disks under enforced 24 mm/15 mm rules, incubate, then **measure every zone with a
  draggable calliper** before any diameter is revealed. Interpretive criteria are configurable data with
  a stated source, and "no interpretive criteria" is a real answer. Mistakes explain themselves instead
  of blocking. See the §8 entry and the `lab-simulation` skill.
- **`/encyclopedia` redesigned again (2026-09-20)** — the user said the page was "bad", and asked for
  **all** of the search's information "easy to understand and read" without feeling overwhelming, plus a
  **3D structure in the drug card**. The full-screen brand cover is gone: the search is a bar that is
  always on screen (hero band while idle, slim sticky control once searching, one input that is never
  remounted). A record is now a **tabbed card** — eight sections, each tab printing how much it holds,
  one section on screen at a time — and **nothing inside a section is folded, sliced or allow-listed any
  more**. The structure plate carries a **2D ⇄ 3D switch**: the 3D conformer is generated on the device
  from the record's own SMILES (OpenChemLib in a worker, 3Dmol to draw) and loads only on demand. See the
  §8 entry for the six categories of data the old page was silently dropping.
- **Community rebuilt as a Reddit-shaped, pharmacy-scoped system (2026-09-20)** — 12 pharmacy spaces,
  posts in four kinds (discussion / question / link / image), nested comments to depth 8 with
  collapse, hot/new/top/rising sorting, search and filters, saves, karma, join/leave, accepted
  answers, reporting, and legacy-URL redirects. **Blocked on one owner action:** run
  `supabase/migrations/20260920_community.sql` in the Supabase SQL editor — until then every
  `/community` route shows its error boundary. See the §8 entry and the `community-system` skill.
- **Molecular Lab (2026-09-16)** — `/molecule-viewer` became `/molecular-lab` (308 redirect): draw
  molecules from scratch or open them from an 83-molecule PubChem-verified library, PubChem search or a
  file; edit atoms, bonds, charges and hydrogens with undo/redo; 2D, 3D and split views kept in sync from
  one molecule graph; formula/weight/validation, functional groups, 3D measurements, Learning and
  Experiment modes, compare, export (PNG/SVG/MOL/SDF/SMILES/JSON), My Molecules + session restore, and a
  phone layout with bottom sheets. Proteins open view-only. See the §8 entry and the `molecular-lab` skill.
- **`/about-us` rebuilt simple (2026-09-16)** — replaces the same day's GSAP roster-stage version at the
  user's request: page-kit hero, story, six "what we make" cards, and **20 team cards** in six groups
  with `Reveal` scroll animations, then (same day) leadership feature cards + **flip cards** under
  sticky group labels (no photos — added and removed at the user's request), and a 17-person roster in 4 groups
  (Leadership, Research & content creation, Year representatives, Marketing). No GSAP, no stylesheet.
- **TLC Rf Analyzer (2026-09-16)** — `/calculation-tools/rf-value-calculator` now calculates Rf from a
  photo of the plate, entirely on the device: rotate / crop / perspective, draggable baseline and
  solvent front, local spot detection with confirm/move/add/rename/delete, cm calibration, 2 or 3
  decimals, lab-record Copy/PNG/Print, saved analyses in IndexedDB. The old distance calculator is the
  second tab. See the §8 entry.
- **Offline Colony Counter & CFU Calculator (2026-09-16)** — `/calculation-tools/cfu-calculator`
  rebuilt: OpenCV.js (bundled, in a Web Worker) finds the dish and the colonies, separates touching
  ones, and the student reviews every marker (add / remove / undo / redo) before CFU/mL is calculated
  from the verified count. Replaces the Gemini photo scan; `/api/scan-colonies` is now orphaned (Known
  Issue 17).
- **Android app v1.3 published (2026-09-16)** — both camera tools, a redesigned home screen (animated
  space hero, Recent/Saved, bottom navigation, category views) and a star in every tool's app bar.
  `public/downloads/pharmawallah-calculators.apk` replaced (5.9 → 8.9 MB); `/download` updated.
  **Commit and deploy it.**
- **Android launcher icon is now the PharmaWallah mark (2026-09-14)** — it was still Capacitor's "X"
  in v1.0 and v1.1. Adaptive icon (white + mark + Android 13 monochrome layer) and legacy icons at all
  densities; Capacitor's unused placeholder splash PNGs deleted. **Not in the published APK yet** —
  needs the next release build. See the §8 entry.
- **Android app v1.1 published (2026-09-13)** — signed APK rebuilt with today's calculator migrations and
  the six new lab tools, replacing `public/downloads/pharmawallah-calculators.apk` (installs as an update
  over 1.0). **Commit it with the version bumps and deploy.** Session 9c also moved 13 more tools onto
  the kit. See the §8 entry.
- **`/encyclopedia` redesigned (2026-09-13)** — a search desk and monograph reader (top-design), and
  a rebuilt `/api/search`: correct totals and pagination across all three drug collections,
  identifier + British-name search, clamped/rate-limited/CDN-cacheable. Hero figures now counted
  (12,673 drugs, not "17.4k+"). See the §8 entry.
- **Six analytical-practical calculators (2026-09-13)** — Calibration Curve, Dissolution, Accuracy &
  % Recovery, Dialysis Membrane / Diffusion, Cumulative Drug Release (two correction methods) and
  Partition / Distribution Coefficient, each reproducing the Pharm-D practical-sheet method with a
  Recharts graph, step-by-step workings and the lab-record Copy/PNG/Print. New shared layer
  `src/components/calculators/lab-analysis/`; a calibration line hands off to the four consumer tools.
- **`/calculation-tools` rebuilt as a fast, searchable index (2026-09-13)** — server-rendered and
  readable before hydration (the old page hid all 97 cards until JS ran), a sticky search and subject
  rail with scroll-spy, a one-line "what it computes" for every tool, and 93 tools (six new lab tools
  registered). The registry moved to `tool-index.ts`. See the §8 entry.
- **Pharmacy-themed loading screen (2026-09-13)** — shared `PharmaLoader` (capsule as a measuring
  vessel + "weigh · dissolve · make up to volume"): the website's root `loading.tsx` and the Android
  app's startup splash, CSS-only.
- **Dashboard rebuilt (2026-09-13)** — chromeless app with lazy GSAP, derived figures, Read/Opened
  syllabus grid, ⌘K palette; signed-in `/` redirects to it; **unit/spotting visits were never being
  recorded (fixed)**; units gain an explicit Mark-as-read state. See the §8 entry.
- **Header app CTA, favicon, calculator disclaimer, gradient footer, Master Formula Calculator
  (2026-09-13).** A prominent "Get the app" CTA in the header (redesigned with `top-design`: solid
  brand green, the real app icon, an arrow that drops into its tray), header scroll-lag fix (no
  backdrop blur, rAF-batched handler), a proper PharmaWallah favicon set, an "educational purposes
  only" card under every calculator on web and APK, the brand gradient on the footer, header pills,
  mega-menu tile and calculator result face, and a new Dosage Form Lab tool that scales any master
  formula (98 tools).
- **Redesign Phase 0 (2026-09-13)** — inventory + tracker (106 page files, 97 calculators, 19
  measured faults F1–F19), a dependency-free **page kit** in `src/components/page-kit/` (not yet
  used by any page), and a published preview of three directions for six families.
- **Science Fair 2026 banners removed (2026-09-13)** — the landing launch strip and the site-wide
  launch dialog are unmounted (files kept); the landing hero's meta strip (counts + PKT clock) is gone.
- **Design pass with the `top-design` skill (2026-09-13).** New landing page — "The Index" played as
  a whiteboard explainer video (scroll-scrubbed marker annotations, a pen on the stroke, a
  scroll-driven timeline bar, no play button and no ads, by decision). Header, mega menu, launch
  strip, launch dialog and footer restyled to match. The shared calculator kit and shadcn
  primitives restyled — one change reaches the web *and* the APK, because the app imports
  `src/components/*` directly. Five 404 footer links fixed; a select-background bug fixed.
- **Eight laboratory tools (2026-09-13)**: Theoretical Yield (with limiting-reactant stoichiometry),
  Percentage Yield, Percentage Recovery, WBC Count, RBC Count, Density & Relative Density Bottle,
  UV-Vis Spectrum Plotter and Serial Dilution. Built on the shared kit plus a new **lab-record
  layer** (`LabReport` / `LabActions`: copy, PNG card, print) and a new **Physiology** hub category.
- **Google AdSense is wired up** — publisher ID `ca-pub-9553986083846603` set, loader live,
  `public/ads.txt` added, 7 placements across 5 surfaces including all 89 calculators via
  `src/app/(site)/calculation-tools/(tools)/layout.tsx`. The APK stays provably ad-free.
  **No ad renders yet** — the ad-unit IDs are still blank. See `.claude/ROADMAP.md` Phase 4.6.
- **Outfit is the site's single typeface** — replaces Poppins plus five other faces that
  individual pages had hard-coded. Monospace readouts are the only remaining exception.
- **Android app (Capacitor)** — an offline, calculators-only APK target. New `mobile/` Next project
  (static export of all 89 tools), `android/` native project, `scripts/generate-mobile-routes.mjs`.
- `8a59495 cology-calcs-added` — added the Animal Weight-Based Dose and Serial Dose calculators and
  substantially reworked `CalculationToolsClient.tsx` (the tool registry/hub).
- `84befff completed-clinical` / `6b475c1 new-tools-clinical` — the `clinical.*` sub-brand pages.
- `de13a36 optimized-sci-fair-tournament` / `6626383 snake-game` — tournament hardening and games.

### In Progress
- **Next home page, in preview (2026-10-25)**: `/home-preview` (noindexed) — the molecule landing (owner's reference
  brief, rebuilt in our brand after review). **Waiting for the owner's approval to replace "The Index" at `/`.** Not yet
  built with `npm run build`, so "three.js stays out of the shared chunks" is unproven for this page.
- **Virtual Labs standard (2026-10-25)**: `.claude/skills/pharmawallah-virtual-labs/` sets the target (3 shortlisted
  experiments per lab, Babylon for all four rooms, a shared robotic tutor). **Blocked on the owner's shortlist**, which is
  not recorded anywhere yet.
- **AdSense**: plumbing done, ad-unit IDs outstanding (Phase 4.6).
- **Calculator refinement standard (2026-09-22)**: the user's 25-section brief is written up as
  `.claude/skills/calculator-refinement/SKILL.md`. **No calculator has been refined yet** — the
  procedure exists, the work does not. Starting point measured over the 104 tool pages: 35 have a
  unit selector, 37 a graph, 15 a lab record, 9 an editable table, 3 scientific notation.

### Partially Implemented
- **Course catalogue (largest gap).** `src/lib/courses/registry.ts` registers **4 subjects**, but
  `src/lib/courses/subjects/` holds **14 files** and `content/` holds markdown for **10+
  subjects**. Nine subject files are dead code *and use a different data shape* (`*_META` +
  `*Units` + `*_DIFF_BADGE`) than the registry's `SubjectMeta` interface. A tenth,
  `natural-toxins.ts`, *is* in `SubjectMeta` shape but is still not registered.
- **Calculation tools hub.** 106 tool directories exist; `HUB_SUBJECTS` in
  `src/app/(site)/calculation-tools/tool-index.ts` lists **95 unique tools** (100 entries — re-counted 2026-10-08 after the Drug Stability Kinetics Calculator joined Pharmaceutics, now 18; was 94/99 — five tools appear under two subjects, MEMORY 165; corrected 2026-09-23) across 10 categories (re-counted
  2026-09-22 by parsing the file: Pharmaceutical Chemistry 16, Clinical & Hospital Pharmacy 18,
  Pharmaceutics **17**, Biopharmaceutics & PK 14, Pharmaceutical Analysis 10, Unit Conversion 6,
  Pharmacology 6, Microbiology 6, Pharmaceutical Engineering 4, Physiology 2 — Pharmaceutics gained
  the Dissolution Rate Constant Calculator on 2026-09-22; the previously recorded "93" was stale). Six of the remainder are deliberately
  linked from `src/app/clinical/dose-calculators/page.tsx` instead. **Five —
  `antagonism-simulator`, `emax-model-calculator`, `drug-half-life-calculator`,
  `osmolar-gap-calculator`, `opioid-conversion-calculator` — are reachable by URL but linked from
  nowhere on the web.** Every tool directory ships in the Android app, so they are reachable there.
- **Spotting.** Histology has 17 lessons (16 in `HISTOLOGY_LESSONS`; `simple-columnar-epithelium`
  is an orphan) + a test; pathology has **15** lessons (copy-pasted pages, not a template) + a test;
  powder-microscopy has only 3 lessons + a test. The `/spotting` hub prints "8 lessons" per category
  and "24+" in total, and its pathology link 404s (trailing space) — tracker F1/F2.
- **AdSense.** The loader and the `google-adsense-account` meta tag are now in `<head>` on every
  page unconditionally (the publisher ID is a hardcoded constant, env-overridable), and `ads.txt`
  is live. But every `NEXT_PUBLIC_ADSENSE_SLOT_*` is blank, so **no ad unit renders yet** — only
  Auto ads could, once the site is approved. Slot IDs must come from the AdSense dashboard, and
  should be set in **Vercel** as well as `.env` (which is gitignored). See
  `.claude/skills/adsense-monetization/SKILL.md`.

### Next Recommended
**Register the remaining course subjects.** See `.claude/ROADMAP.md` for the reasoning and the
exact steps — the content is already written and sits in `content/`, so this converts
existing dead assets into working pages at the lowest risk-per-value ratio in the repo.

### Known Issues
24. **The live site is down: Netlify answers `503 {"error":"usage_exceeded"}` on every URL (seen 2026-11-30).**
    **2026-12-02: the owner is moving hosting back to Vercel** (`netlify.toml` deleted; zero-config, no `vercel.json`). The Netlify outage ends once the Vercel project serves the domain.
    **Code side addressed (uncommitted, 2026-11-30, Phases 2–6):** 307 pages are now prerendered (was 0) — the root
    layout no longer reads the request; see the §8 entry and `docs/performance/PHASES_2-6.md`. Takes effect on deploy.
    The plan's usage ran out; only the Netlify billing page says which meter. Code can lower future use (ROADMAP
    Phase 4.4) but cannot bring the site back. Root cause on the code side: **0 pages are prerendered** — the root
    layout reads `headers()`/`cookies()` (metadata from `x-pathname`, clinical host, consent), so every page view is a
    function run (F13, needs owner approval). `clinical.pharmawallah.com` also answers a Netlify 404 (domain not attached).
22. **AdSense re-review needs owner steps the code cannot do (2026-09-23).** (a) Deploy. ~~(b) apex → www redirect was a 307~~ — **fixed 2026-09-24**, now 308.
    (c) Submit `https://www.pharmawallah.com/sitemap.xml` in Google Search Console and wait for a
    recrawl before requesting review. (d) **Replicated content** (Publisher Policies): `/encyclopedia`
    and `/clinical/encyclopedia` show DrugBank's text verbatim (Known Issue 16), . ~~The unregistered
    subjects' markdown under `public/content/` was publicly served~~ — **fixed 2026-09-23**: moved
    to `content/`, no longer reachable (at the user's direction). (e) "Consistent presence" and "user interest" are traffic and site-age
    signals; no code change moves them.
23. **Powder microscopy has no images at all** — `public/images/spotting/powder/` never existed.
    Since 2026-09-23 the three text lessons render without images, the five lessons that had no
    page are gone from the index, and the test is replaced by a "being rebuilt" notice (noindexed).
    Needs real slide photographs.
21. **The iOS app compiles, but has never been *run* or installed.** ✅ 2026-09-22: the
    `.github/workflows/ios-app.yml` job went green on `macos-latest` — Simulator (Debug) **and**
    the arm64 device slice (Release, unsigned) both built, in 5m22s, with the offline bundle inside
    and no permissions requested. So "does it build?" is answered: **yes**. What is still unproven
    is everything a compile cannot show — the launch-screen handover, the keyboard accessory bar,
    the share sheet, `capacitor://localhost` as a secure origin, and behaviour on real hardware.
    The Simulator `.app` is downloadable from the run's artifacts; running it needs a Mac. A signed
    `.ipa` (device install, TestFlight, App Store) additionally needs a **paid Apple Developer
    account**, which does not exist — the workflow's closing comment names the secrets and steps.
0c. **The Gemini API key is on the free tier: 5 requests per minute for the whole project.**
   Measured 2026-09-20 against `/api/chat`; the 6th call in a minute returns `429 … quotaValue: "5"`
   with a ~50 s retry delay. This is a **site-wide ceiling shared by every visitor**, not a per-user
   limit, and it binds long before our own rate limits. `/api/chat` reports it as a 503 with "try
   again in about a minute", but the AI Guide cannot carry real concurrent traffic until the owner
   enables billing. **Owner decision.** The other three Gemini routes share the same quota.
0b. **`interactions.total_count` is not a total, and neither are the products or synonym lists**
   (measured 2026-09-20 across all three collections). `total_count` equals the stored
   `drug_interactions` length on all 4,479 records that have it, and both cap at exactly **100**;
   products cap at **5**, synonyms at **5**. `/encyclopedia` now says so on screen. Anything else that
   reports these as totals (or sums them into a hero figure) would be wrong — the old hero's
   "50k+ interactions, 100k+ products" was exactly that mistake.
0. **Measured UI/logic faults from redesign Phase 0 live in `.claude/redesign-tracker.md` (F1–F19)**,
   each assigned to the batch that fixes it. The ones that are *logic*, and need the user's approval:
   the dashboard reads activity capped at 20 rows and buckets days in UTC (F9/F10); sign-in ignores
   middleware's `?redirect=` (F17); the titration sim's overshoot warning is unreachable (F19). The
   dashboard's 12 course links and 2 quick links all 404 (F8).
1. **`npm run lint` is not configured.** There is no `.eslintrc*` / `eslint.config.*` anywhere, so
   `next lint` drops into its interactive "How would you like to configure ESLint?" setup prompt
   and exits without linting. **There is no working lint baseline.**
2. ~~`npm run build` fails without a populated `.env`.~~ **Fixed 2026-11-04**: no key is read at
   module scope any more; the build and the site run with **no env vars at all**, and a feature
   whose key is missing answers "unavailable at the moment" (`src/lib/services.ts`, §8 entry).
3. ~~`NEXT_PUBLIC_GEMINI_API_KEY` fallback in `evaluate-histology`~~ **Removed 2026-11-04.**
4. **The Supabase schema is (almost entirely) not in the repo.** Tables, the
   `tournament_leaderboard_best` view, the `claim_tournament_attempt` RPC, and every RLS policy
   exist only in the Supabase dashboard. Code comments reference a `migration.sql` that is absent.
   **One exception since 2026-09-20:** `supabase/migrations/20260920_community.sql` holds the whole
   community schema, including its RLS policies — the only versioned SQL in the project. It is
   **not applied**; the owner must paste it into the Supabase SQL editor (no `DATABASE_URL` exists
   and PostgREST cannot run DDL, so no session can apply it).
5. **`src/app/api/clinical/amr/route.ts:33` uses the browser client server-side** —
   `createClient()` (i.e. `createBrowserClient`) rather than `createServerSupabaseClient()`.
   It works because it is an anonymous read, but it is inconsistent and confusing.
6. **Edge-runtime build warning**: `@supabase/supabase-js` uses `process.version`, unsupported in
   the Edge runtime. Warning only; the one edge route (`prescription-reader-v2`) doesn't use Supabase.
7. **`caniuse-lite` is ~8 months stale** — build prints a Browserslist warning.
8. **Streaks may be permanently zero.** *(The dashboard no longer reads these columns — since
   2026-09-13 it derives the streak from `activity_log` days. The note stands for the columns.)* `progress.current_streak` / `longest_streak` are selected
   and returned by `GET /api/progress`, but **nothing in the codebase ever writes them** —
   `applyProgressEvent()` updates only `last_active_at`, `total_time_spent_min`, and `updated_at`.
   Either a Postgres trigger maintains them (the schema isn't in the repo, so this is unverified)
   or the dashboard's streak display is dead. ⚠ Verify in the Supabase dashboard.
9. No test framework and no CI. The only tests are 81 `node --test` unit tests for the TLC, colony,
   Molecular Lab and community modules (§1 commands). See `.claude/skills/testing-verification/SKILL.md`.
10. **`npm run build` and `npm run dev` fight over `.next`.** Running a production build while a dev
    server is up wipes dev's compiled chunks — the browser then 404s every
    `/_next/static/chunks/*.js` while `GET /` still returns 200, so the site renders as unstyled
    HTML, *and* the build fails with dozens of `Cannot find module '…/.next/server/app/…/page.js'`
    or `PageNotFoundError: /_document`. Neither symptom is a code defect. **Stop the dev server
    before building**; recover with `rm -rf .next && npm run dev`. (`npm run mobile:build` is safe
    to run alongside dev — it writes to `mobile/.next`.)

11. **The home landing page has no ad placements** (removed at the user's request, 2026-09-13), so
    `NEXT_PUBLIC_ADSENSE_SLOT_HOME_1/2/3` are now unused. Only Auto ads, if enabled in the AdSense
    dashboard, could still put an ad on `/` — keep Auto ads off if the home page must stay ad-free.
12. **Radix `NavigationMenuViewportItem` is not a `forwardRef` component**, so React 18 logs
    "Function components cannot be given refs" once per mega-menu open in development. It is a
    library-internal warning, harmless, and not fixable from this repo.
13. ~~Footer placeholders~~ **Fixed 2026-09-23**: phone removed, only the real Instagram link kept.
    Original note: the footer's phone number (`+92 300 1234567`) looks like a placeholder
    and all four social links point at `#`. Both were carried over unchanged in the 2026-09-13
    footer redesign — they need real values from the owner. The old footer's "Weekly Updates" email
    box had **no submit handler** (typing an address did nothing); it was removed rather than
    restyled. Wire a real newsletter endpoint before bringing it back.
14. ~~Kit calculators show a double gap under the header (F16).~~ **Fixed 2026-09-13**: `CalculatorShell`
    no longer pads its top by `--calc-top-offset` (the header's in-flow spacer already clears the fixed
    header); the variable now only offsets the sticky aside. Header→title 141px → 62px at 1440.
15. **Calculator formula faults found by the 2026-09-13 hub audit** — **confirmed by the migration
    agents' before/after runs for most of these, plus ~60 more**, all listed per tool in
    `.claude/redesign-tracker.md` → "Suspected maths issues found during Phase 2". The most serious
    extra ones: `opioid-conversion-calculator` (fentanyl patch dose taken as mg → 25 = 2500 MME; no
    cross-tolerance reduction), `opioid-mme-calculator` (tramadol 0.1 and hydromorphone 4 vs CDC 2022's
    0.2/5; rotation to a patch halves the rate), `creatinine-calculator` (CKD stage from Cockcroft-Gault
    not eGFR), `drying-rate` (page freezes when initial = final moisture), `density-conversion-calculator`
    (unit selectors do nothing), `half-life-calculator` (minutes/days double-converted),
    `osmolarity-calculators` (TPN factors per-% on g/L inputs → 10× high), `ppm-ppb-calculator`
    (mg/L→M ignores molecular weight). The hub
    audit's original list (a sub-agent read every hub tool's maths while writing its description;
    **none fixed**):
    `solubility-calculator` (unit labels off by 10–1000×); `heat-formation-calculator` (actually
    computes heat of *solution*, van't Hoff); `strength-conversion-calculator` (w/v in g gives 10000 g/mL
    for 1%); `surface-area-particle-size-calculator` (specific surface area 1000× too high);
    `content-uniformity-calculator` (AV correct only when label claim = 100; stage 2 unreachable);
    `auc-estimator` (the "clearance" method is empty); `ed50-td50-ld50-calculator` (probit sign
    inverted, so slope/χ² are wrong; ED50 copies LD50; no TD50); `mixing-time-estimator` (mixing time
    60× too long); `sterilization-calculator` (F₀ ≥ 12 mislabelled as the 12-log botulinum cycle);
    `zone-of-inhibition-calculator` (one fixed cut-off for every drug, ignores its inputs);
    `heat-transfer-area` (unit selector does nothing); `sterile-dose-volume` (dose and concentration
    units not reconciled); stray "[citation:N]" text in the tablet dissolution plotter, sterilization
    and log-reduction pages. These pages are being migrated to the kit by another session, and
    migration keeps the maths, so the faults survive it. Fixing them is logic work: ask first.

16. **DrugBank licensing is unverified.** `/encyclopedia` shows DrugBank's full pharmacology text
    (indication, mechanism, interactions, products) on a site that runs AdSense. DrugBank's detailed
    data is, to our knowledge, licensed for non-commercial use, with commercial use needing a
    licence. Nothing in the repo records which licence the `pharmacopedia` import is under. **Owner
    decision** — check before monetising those pages.

17. **`POST /api/scan-colonies` is an orphaned, unauthenticated Gemini endpoint** — rate-limited per IP since 2026-11-30 (10 per 10 min, with a size check and deadline), so the money exposure is bounded; the delete-or-keep decision below still stands.
    Since 2026-09-16 the CFU tool counts colonies on the device and nothing on the site calls it — but
    APK v1.0–1.2 already installed on phones still do. Anyone can spend the Gemini key through it.
    **Owner decision:** delete it (old apps' scan button then fails with an error message; their manual
    entry still works), or add the shared Upstash limiter until old installs are gone.

18. **The colony counter and the TLC spot detector are verified only on synthetic images.** Their
    tests use generated plates with known positions (`test-data/colony-counter/fixtures.json`,
    `tlc/sample.ts`); no real agar or TLC photo has been measured. Both tools say detection is an
    estimate and make every marker editable. Add real photos with manual counts before quoting any
    accuracy.

### Technical Debt
- **Two image stages duplicate their gesture code** (`tlc/TLCStage.tsx`, `colony/ColonyStage.tsx`:
  pinch, wheel, tap slop, padding-box pointer mapping). Extract a shared hook before a third image tool
  (MEMORY gotcha 96).
- **`NEXT_PUBLIC_API_BASE_URL` in `mobile/next.config.mjs` has no reader** since the CFU tool went
  on-device (2026-09-16); `ONLINE_ONLY_SLUGS` is empty. Keep or remove together with Known Issue 17.
- **The header still carries the PWA install prompt** (`useInstallPrompt`, the "Install App" banner
  and button in `src/components/Layout/Header/index.tsx`). `beforeinstallprompt` can no longer fire
  — the PWA and its manifest link were removed on 2026-09-12 — so all of it is dead. The Android
  CTA replaced its purpose; delete it together with the other PWA teardown files.
- **Dead since 2026-09-13:** `src/components/LaunchPopup.tsx` and `OfficialLaunchBanner` in
  `src/components/Home/tournament/index.tsx` — unmounted when Science Fair 2026 ended. Delete once
  the tree is committed, or re-mount for the next event.
- **The ADME landing page files were deleted on 2026-09-13** when "The Index" replaced it; they are
  recoverable from git at `5dbe98c` (`src/components/Home/landing/`).
- **`src/components/Home/{Hero,Companies,Courses,Features,ContactForm}/` are no longer rendered.**
  The ADME landing page replaced them on 2026-09-12; they were kept so the change is reversible.
  `ContactForm` was the home page's only entry to `POST /api/contact` (Resend) — decide whether that
  lead channel moves somewhere else before deleting it.
- **Admin allowlist duplicated in 3 files** (`src/app/api/admin/codes/route.ts`,
  `.../registrations/route.ts`, `.../registrations/approve/route.ts`), each with its own
  `const ADMIN_EMAILS = [...]`. Adding an admin means editing three files. Should be one module,
  ideally a DB role.
- **Two MongoDB clients, two databases** — `src/lib/mongodb.ts` (mongoose → `pharmawallah`) and
  `lib/mongodb.tsx` (native driver → `pharmacopedia`, with the **cluster hostname hardcoded**).
- **`src/app/api/` holds non-route data modules**: `calculators.tsx`, `data.tsx`, `semester-data.tsx`,
  `team-members.tsx`, `physiology-data.ts`, `biochemistry-data.ts`, `contex/ToasetContex.tsx`,
  `mcq-data/*.ts`. Only `semester-data`, `team-members`, and `mcq-data/*` are actually imported —
  `calculators.tsx` (419 lines), `data.tsx`, `physiology-data.ts`, `biochemistry-data.ts` are dead.
- ~~**Dead dependencies**~~ — **removed 2026-11-30** (29 packages, incl. `next-auth`, `next-cloudinary`, `next-mdx-remote`).
- **Temporary PWA teardown files**: `public/sw.js` (self-destructing worker),
  `src/components/ServiceWorkerCleanup.tsx`, and the now-unreferenced `public/manifest.json`.
  Delete all three once traffic has cycled through a release or two.
- **In-memory rate limiter** in `src/app/api/comments/route.ts` (a module-scope `Map`) — resets on
  every cold start and is per-instance. Should use the Upstash limiter like everything else.
- **Module-scope env validation** in `supabase-server.ts` / `supabase-admin.ts` / root
  `lib/mongodb.tsx` is what makes the build env-dependent (Known Issue 2). Lazy-init would fix it.
- **Calculator pages are large single files** (1000–1900 lines each, `"use client"`, no shared
  layout or shared input components across 89 tools).

### Important Recent Decisions
- **Server-authoritative tournament scoring.** Answers are graded in `check-answer`, the score
  accumulates in a Redis session, and `submit-score` ignores any client-sent score. Do not
  "simplify" this.
- **`/leaderboard` was deliberately removed from `PROTECTED_PATHS`** — a public science-fair
  leaderboard must not redirect anonymous spectators to `/signin`. The reason is in the middleware
  comment; don't re-add it.
- **Tournament play pages are intentionally public** — participants authenticate with an entry
  code, not an account.
- **Drug Finder (RxNorm) and Adverse Effects (openFDA) are kept fully decoupled** end to end —
  separate routes, separate lib clients, separate Mongo models. This is stated explicitly in
  `src/lib/models/DrugFinderCache.ts`.
- **Middleware only calls Supabase when the path is protected**, to avoid a network round trip on
  every public tournament page view.

---

## 8. Work Log

> Newest first. Never paste source code here. Archive entries older than ~10 into
> `.claude/history/YYYY-MM.md`.

### 2026-12-02 — Hosting back to Vercel: zero-config, `netlify.toml` removed

"Follow protocol" + a pasted Vercel brief proposing a multi-service `vercel.json` (`app` = Next.js, `src-tauri` =
Rust). **Completed:** `src-tauri` is the Tauri desktop app (no HTTP handler, needs a desktop toolchain), not a
backend; no code calls another service (no internal URLs, no localhost), so there is one service and no
bindings. Owner chose **no `vercel.json`** (Vercel's Next.js detection) and **deleting `netlify.toml`**. Host-
specific code checked and already neutral: `request.geo` consent, `clientIp()` via `x-real-ip`, standard
`s-maxage` caching. Deployment skill and MEMORY §Deployment rewritten.
**Verification:** `pnpm install --frozen-lockfile --lockfile-only` passes (Vercel's install check). No app code
changed, so tsc/tests/build not re-run (build baseline: passes with no env, 2026-11-30). **NOT verified:** a Vercel
deploy. **Next (owner):** import/reconnect the repo in Vercel, set env vars (names in MEMORY §6), point
`www`/apex/`clinical.` at Vercel; Hobby plan is non-commercial and the site runs AdSense.

### 2026-11-30 — Performance Phases 2–6: static rendering, images, lazy charts, backend, dependency cleanup

"Follow protocol" + the owner's master optimisation brief (Phases 2–6; Phase 1 done in the same tree by session
`pharma-wallah-76` — coordinated file ownership by message). Owner decisions taken mid-task: generated per-route
metadata layouts; consent decided in the browser by cookie; clinical host keeps its URLs (navbar swapped
client-side); reinstall node_modules from the lockfile. Full report: `docs/performance/PHASES_2-6.md`.

**Completed**
- Static rendering: root layout, home page and tools layout no longer read the request → **307 HTML pages
  prerendered** (was 0). `routeMetadata()` + `scripts/generate-route-metadata.mjs` (229 generated layouts — 106 calculators + 123 other pages — test-guarded);
  `ToolFrame`; clinical `/` = middleware rewrite; `pw_consent_region` cookie + inline loader + `ConsentGate`;
  MCQ bank `generateStaticParams`; home ISR 300 s with a Redis-free podium read.
- Images: `scripts/optimize-images.mjs` — preview WebP + thumbs (83 sources), spotting slides > 300 KB (48, 30.2 → 12.6 MB).
- Recharts lazy on 38 calculator files (`lazy-recharts.tsx`, `ChartPanel` render functions).
- Home: low-end/Save-Data devices get the reduced-motion page before first paint (`isLiteDevice`).
- Header/footer links `prefetch={false}` (static pages made visible-link prefetch fetch whole pages).
- Backend: bulk `applyProgressEvents`; awaited progress cache write; comments single query + validation + shared
  limiter + lazy fetch; AMR `view=dashboard` + `q` sanitising; limiter analytics opt-in; `/api/autocomplete` removed.
- Dependencies: 29 removed (`canvas` aliased away for konva's server build); node_modules synced; `cap sync` both.
- Dead code: 49 files removed (import-graph reachability over web + mobile + desktop entry points).

**Verification** — tsc 0 errors; 479 tests / 23 suites pass; clean `next build` without env passes (4:13–5:15,
3.75–3.82 GB); SEO head diff identical on 319 URLs × www + clinical host; headless Chrome: lite/full home, consent
in/out of region, clinical host (React #418 found + fixed), lazy comments, charts CLS 0, 20 pages × 360/390 px 0
overflow 0 errors; AMR dashboard 56/56 sections identical to single views (dev, anon read); progress bulk ≡ old code
on 300 random batches; mobile build + Android debug APK compile; desktop build + offline audit. **NOT verified:** a
Netlify deploy, real phones, TBT (too noisy here), iOS compile, Tauri.

**Remaining / owner** — deploy; delete unreferenced preview originals (177 MB)?; Mongo comments index; AMR SQL
functions; Next 15 upgrade (30 advisories, all in next 14.2.35); `@capacitor/ios` 8.5.2 pin vs core 8.6.0; APK release.

### 2026-11-30 — Performance audit + Phase 1 optimizations (branch `performance/phase-1-optimization`)

"Follow protocol" + the owner's audit brief (read-only first), then the owner's Phase 1 brief (F1–F5, F7–F9, F11 and
two package moves; nothing else). The pending doc changes were committed on `main` first (`31664a2`, owner's choice),
then the branch was cut. A peer session (`pharma-wallah-b1`) worked on later phases in the same tree; files were
split by agreement.

**Audit findings (no change made by the audit)** — the live site answered `503 {"error":"usage_exceeded"}` from
Netlify on every URL, a PNG included (Known Issue 24). The build prerenders **0** pages: the root layout reads
`headers()`/`cookies()`, so all 229 page routes run a function per view. Other findings: middleware ran on models,
video, the APK and every API; the root-layout JS was 258 KB gz on every page; course thumbnails 1.7–6.3 MB; AMR fired
9 uncached calls per filter; three Gemini routes had no limit; openFDA could retry for ~48 s. ROADMAP Phase 4.4 lists
all of it.

**Completed (Phase 1)**
- Middleware matcher = pages + `/api/progress`, `/api/reviews` (MEMORY 259). Consent region from `request.geo.country`,
  so the EEA/UK/CH banner works on Netlify for the first time (MEMORY 260).
- Root layout: Vercel Analytics/Speed Insights removed (404 on Netlify); AdSense loader `lazyOnload`, with
  verification kept by the `google-adsense-account` meta tag.
- `AppShell`: clinical navbar/footer via `next/dynamic` — framer-motion left every www page's layout JS.
- Footer Instagram icon: Iconify (runtime fetch from api.iconify.design) → lucide.
- Gemini routes (`prescription-reader-v2`, `evaluate-histology`, `scan-colonies`): per-IP limits in
  `src/lib/rateLimit.ts` (10/10 min, 30/10 min, 10/10 min), host-set IP (`clientIp()`), body checks, deadlines
  (45/15/30 s), Gemini 429 → "busy" 503; prescription reader on `generateText`, `maxRetries: 1` (MEMORY 262); the
  histology marker falls back to its offline marker rather than refusing. Response shapes unchanged.
- CDN caching via new `src/lib/http-cache.ts` on AMR (all 9 views), drug–drug, drug–food, drug finder (+suggest),
  adverse effects (+suggest), PubMed, MedlinePlus, ClinicalTrials — successful, real answers only (MEMORY 261).
- openFDA: 6 s per attempt, one retry only for 5xx/network, none after a timeout / 429 / 4xx.
- Drug–drug autocomplete: 250 ms debounce + abort of stale requests.
- jsPDF (MCQ bank) and jsPDF + html2canvas (prescription reader) loaded on click.
- `sharp`, `@types/lodash` → devDependencies; `pnpm install --lockfile-only` (lockfile diff: two entries change
  section, versions unchanged — Netlify installs with a frozen lockfile).

**Architecture & Decisions** — Rate-limit numbers are generous by design: Google's project-wide 5/min binds first
(Known Issue 0c); the limits stop loops, not students. `/api/scan-colonies` kept (old APKs). Not cached: errors,
404s, anything built while an upstream failed, empty lists from clients that hide failures. `Netlify-Vary: query`
sent explicitly. Not done (not authorised in Phase 1): F6, F10, F12–F17, home preloader.

**Verification** — measured in isolated builds of the baseline tree + only these files (peer edits excluded).
`npx tsc --noEmit`: 0 errors outside the 4 stale `.next/types` virtual-labs stubs (pre-existing); `-p mobile` and
`-p desktop`: 0. `next build` exit 0. Before → after: root-layout JS **258.3 → 210.9 KB gz** (889 → 737 KB raw,
framer-motion out); CSS 40.3 KB gz unchanged; `/mcqs-bank/[s]/[subject]` first load **417 → 288 kB**;
`/prescription-reader` **271 → 96.4 kB**; middleware on `public/` files **49/498 → 0**, on API routes **68/68 → 2**;
prerendered pages 0 → 0 (F13 not done). Headless Chrome 390 px touch against `next start` of both builds: 0 console
errors after (2 `/_vercel` 404s per page before); Iconify requests 1 → 0; "warfarin" typed = 8 → 1 autocomplete
requests; MCQ page cold JS 619 → 479 KB; prescription page JS 182 → 6 KB; quiz finished → PDF downloaded (lazy
chunks 130 KB on click, PDF 931,607 B = baseline's size); footer icon 18×18; no overflow. HTTP: PubMed/MedlinePlus/
ClinicalTrials 200s carry `public, s-maxage` + `Netlify-Vary`; every 4xx/5xx and empty answer carries none; Gemini
routes' 400/413/503/502 paths and histology fallback exercised with dummy keys. Build time 4:23 → 3:07 and peak RSS
3.15 → 3.38 GB, but machine load differed between runs — treat as noise. **NOT verified:** a Netlify deploy
(`Cache-Status`, edge matcher, `request.geo` from a real EEA IP), rate limits against Upstash (no local Redis; not
pointed at production), Gemini success paths (no real key used), RxNorm/openFDA live answers (Node in this sandbox
cannot reach those two hosts; baseline identical), lint (not configured).

**Next** — owner: Netlify billing page (which meter ran out), then review/commit/deploy this branch; check one cached
API's `Cache-Status` on the deploy. Phase 2+ only as approved.

### 2026-11-28 — ad-10 "The Future of Pharmacy Learning": the 60 s brand film

"Follow protocol" + the owner's brief (a cinematic 16:9 advertisement in eight scenes, "Learn. Practice. Innovate.",
Remotion preferred, output at `public/videos/pharmawallah-advertisement.mp4`). Mid-task: "open it in browser so i
can see". The session was cut off by a restart during a test render and resumed the next day.

**Completed** (source outside the repo, `~/personal/pharmawallah-marketing/video/ad-10/`)
- `ad-10.mp4` (with an original score) and `ad-10-no-music.mp4`: 60 s, 1920×1080, 30 fps, H.264. The finished file is
  also at `public/videos/pharmawallah-advertisement.mp4`, the path the brief names, and **that folder is gitignored**
  so it does not deploy with the next push (MEMORY 258).
- Eight scenes, one file each, over one persistent three.js world: particles with a faked depth of field, a B-form
  DNA helix, paracetamol (the repo's own conformer), clear-coat capsules. Paper sheets with real formulas dissolve
  into particles that settle into the mark (sampled from `mark.png`); the white tile grows into the product.
- **Every interface is a capture of the live site**, signed out: lesson, MCQ bank, flashcards, guides, slide spotting,
  the Dilution Calculator before and after its own example, three Virtual Labs rooms full-bleed, Prescription Reader,
  AI Guide, the encyclopedia's Paracetamol record, the clinical hub, the Molecular Lab. End card: the site's `logo.svg`.
- `score.mjs`: 60 s of synthesised music and sound effects on the scenes' own times (80 BPM, D minor to D major).
- Kit: `render.mjs --gpu` (opt-in) renders on the Intel GPU through Vulkan, about five times faster (MEMORY 257).

**Architecture & Decisions** — 60 s, not the title's "30-second": the storyboard is timed to 60. Brand `#1C7BD9` /
`#21B67A`, Outfit and the scrimmed-gradient ground instead of the brief's hexes, Inter/Geist and navy (reel-ads
rule). The HTML kit and vendored three.js instead of Remotion / R3F / Framer Motion: no new dependency. No people in
scene 7 (no footage; stock photos are a brand "avoid"). "Everything you need to learn pharmacy." is the owner's line,
kept, though the site publishes 4 subjects so far. No figure is added by the film; the animated `25.0000` is the
calculator's own result, checked by hand.

**Verification** — `ffprobe`: h264 1920×1080 30/1, 1800 frames, 60.000 s, yuv420p, + aac 48 kHz stereo; full decode
with no error; the copy in `public/videos/` is byte-identical. 40 frames pulled from the MP4 and read (every scene and
transition). Stills read in four rounds before the render (fixed: a line touching the helix, a result card over the
readout, cards crossing text, a harsh bloom). GPU and software stills compared: mean difference 0.05 of 255. Sound:
−14.1 LUFS, peak −0.4 dBFS, level by scene measured. **NOT verified:** the score was never listened to; the film
was not watched on a TV, phone or YouTube; the lab rooms were captured at the lab's Low tier (software rendering).
No app code changed (only `.gitignore`), so tsc, tests and build were not run.

**Next** — owner watches it with sound; decide whether the film should be on the site (delete the `.gitignore` line).

### 2026-11-27 — Logo reveal: 5 s animated logo, with and without a background

"Follow protocol" + the owner's brief (1920×1080, 60 fps, 5 s: capsule halves join, book unfolds, wordmark, rule
and tagline, hold; procedural sound). Mid-task: "open it in browser", then "we also want it without a bg … it
should blend properly".

**Completed** (outside the repo, `~/personal/pharmawallah-marketing/video/logo-reveal/`)
- `logo-reveal.mp4` (sound) and `logo-reveal-no-music.mp4` on the lab-white dot grid; `logo-reveal-alpha.mov` /
  `.webm` with **no background** (navy lettering, for light footage) and `logo-reveal-alpha-light.mov` / `.webm`
  (white lettering, for dark footage). A `README.md` beside them says which file is for what.
- The mark is drawn in vector for the first time: `mark.js`, measured from `public/icons/icon-1.png` by scanlines
  and checked by overlay (`check.py`: blue 97.7 %, green 97.1 % IoU). The repo's logo files are all rasters (MEMORY 255).
- Motion is plain HTML/SVG, every value a function of `t`, no library: halves on a closed-form damped spring
  (click at 0.527 s), strokes drawn from the spine, wordmark masked by the mark's own moving edge.
- Sound: `sound.mjs` synthesises air, a glass/ceramic click, two page whooshes, a D add-9 chime and a small echo on
  the tagline, all placed from `cues.js`, the same file the picture reads.
- Kit: `render.mjs` takes `window.FORMAT` (size, fps) and opt-in `--params`, `--suffix`, `--alpha` (MEMORY 256).

**Architecture & Decisions** — No Remotion (new dependency; the kit already renders frame-exact). **Brand colours
`#1C7BD9` / `#21B67A`, not the brief's `#1E78D6` / `#2ECC71`** (reel-ads rule; `--params palette=brief` renders the
other). Ink `#0F172A` and ground `#F8FAFC` are the brief's and are existing tokens. "Pharmacy maths, Solved." is the
home page's own h1. No count is printed. BRAND_KIT's stale headline and figures corrected.

**Verification** — `ffprobe`: h264 1920×1080 60/1, 300 frames, 5.000 s (+aac 48 kHz); the `.mov` files are ProRes
4444 `yuva444p12le`, 300 frames. Nine frames pulled from the MP4 and read. Hold: PNG frames at 4.3 s and 4.98 s are
identical. Alpha read from the `.mov` and `.webm` (0–255, corners transparent) and frames composited over light, grey
and dark grounds: clean edges. Sound: −17.1 LUFS, peak −1.8 dBFS, cue positions read from a spectrogram and
per-100 ms levels. ad-04 and ad-08 stills re-rendered at 1080×1920 after the renderer change. **NOT verified:**
the sound was never listened to (no audio output); no file was imported into a video editor; not seen on YouTube or a
phone. No app code changed, so tsc, tests and build were not run.

**Next** — owner watches it with sound and tries the `.mov` in the editor they use.

### 2026-11-10 — "Powered by Netlify" badge: a dashboard setting, not code

"Follow protocol. remove the badge via script", then "we need to hide it with script". The badge is injected by
Netlify's edge (`/.netlify/scripts/hud?variant=public`, `data-account-tier="free"`): it is in the live HTML of
`https://pharmawallah.com/` and absent from the repo and the build. Netlify's supported off switch is
Project configuration → General → Powered by Netlify badge (no API, CLI or `netlify.toml` option). The owner
chose to hide it in code, after being told this may breach Netlify's Free-plan terms.
**Completed:** one CSS rule at the end of `src/app/globals.css`, `iframe#nl-badge-frame { display:none !important }`.
CSS rather than JS: the badge mounts after the page is parsed, with inline styles that carry no `!important`, so
the rule hides it before it paints, with no flash and no hydration risk. The owner's toolbar (`nl-hud-frame`) is untouched.
**Verification:** the real badge script served locally, in headless Chrome 1280×700: without the rule the frame is
`display:block`, 194 px, and the screenshot shows "Powered by Netlify"; with the rule it is `display:none`, 0 px, and
the screenshot is clean. **NOT run:** `npm run build` and tsc (a CSS-only change), a deployed check.
**Next:** deploy, then load the live site; the badge should be gone (MEMORY 254).

### 2026-11-04 — Hosting moved to Netlify; the site runs with no keys ("unavailable at the moment")

Owner moved hosting off Vercel (Cloudflare Workers Free was tried first and abandoned: OpenNext needs
Next ≥15.5 and the 10 ms CPU limit cannot carry per-request rendering — the half-done migration is in
the uncommitted worktree `../pharma-wallah-cf`, branch `cloudflare-migration`). On Netlify the build
passed but the **secrets scan** failed it; the owner then removed every env var and asked that the
site not require keys and say "unavailable at the moment" instead.

**Completed**
- `src/lib/services.ts` (`isConfigured`, `UNAVAILABLE_MESSAGE`, `ServiceUnavailableError`) and
  `src/lib/service-gate.ts` (`serviceGate(...)` → 503 `{ error, message, success:false }`), inserted
  as the first line of 58 API route files, listing only HARD dependencies. Caches and rate limiters
  fail open instead (DailyMed/PubMed/ClinicalTrials/MedlinePlus caches + limiters, drug finder and
  adverse-effects Mongo caches, histology's offline marker).
- `src/lib/supabase-unavailable.ts`: a stand-in Supabase client (signed-out auth, every query
  resolves to the unavailable error) returned by all client factories without keys; middleware
  skips Supabase entirely and sends account pages to /signin, account APIs to 503.
- No key is read at module load any more: `supabase-server`, `supabase-admin` (lazy proxy), both
  Mongo modules (lazy; the native one no longer connects during the build), Resend in /api/contact,
  `Redis.fromEnv()` in the three clinical literature routes.
- Screens that hid failures now show the sentence: community feed (inline, not a vanishing toast),
  AMR explorer (notice), encyclopedia (reads `message`).
- `netlify.toml`: `SECRETS_SCAN_OMIT_PATHS` = Next's build cache + OpenCV.js only (MEMORY note below).

**Verification** — `npx tsc --noEmit`: 0 errors outside stale `.next/types` stubs. Isolated copy built
with an EMPTY environment: exit 0, 364/364 pages. `next start` with no env: 11 pages 200 (`/dashboard`
307 → /signin); 13 gated APIs answer 503 with the sentence; DailyMed and PubMed still answer live.
Headless Chrome 390×844 touch: 0 JS exceptions, 0 overflow; community, encyclopedia search, AMR and
sign-in all show "unavailable at the moment". Local build output scanned: no `.env` value anywhere,
key-shaped strings only inside OpenCV's base64 WASM. **Not verified:** a successful Netlify deploy
(pending push), the site WITH keys on Netlify, Netlify's env scopes.

**Later the same day — two more Netlify failures, fixed.** (1) The scan flagged
`NEXT_PUBLIC_ADSENSE_CLIENT` (public by design): `netlify.toml` now lists every public
`NEXT_PUBLIC_*` key in `SECRETS_SCAN_OMIT_KEYS` (never `NEXT_PUBLIC_GEMINI_API_KEY`). (2) Build passed
but the upload failed, "request body too large": the server function was **364 MB**, because the
download page's runtime `statSync(process.cwd()/public/…)` made Next trace the WHOLE `public/` folder
(245 MB) into it, plus two copies of sharp's libvips (33 MB). Sizes are now measured once in
`next.config.mjs` (`env.PW_*_BYTES`) and `experimental.outputFileTracingExcludes` drops `public/` and
sharp. Measured with `output: "standalone"` in an isolated copy: **86 MB unzipped, 25.2 MB zipped**
(Netlify allows 50 MB zipped); the standalone server with no env served `/`, a calculator, the
encyclopedia and a real lesson (2,179 words) with 200, and `/download` still shows 9.2 MB.
**Rule:** never read `public/` with a runtime path from server code — measure at build time.

**Next** — owner: push, redeploy; then add keys back in Netlify, secrets scoped to Functions only
(the build needs none).

### 2026-10-25 — Next home page in preview: the molecule landing (`/home-preview`)

Owner: rebuild the home page after a pasted reference brief ("Melli": a 3D bee flown between full-screen sections)
in our own brand; choices (asked): a drug molecule, our own 3D apparatus as imagery, preview route first. Then, after
seeing it: use `ui-ux-pro-max`, remove the leaderboard, add text, add an app-download section, "not sharp, too spacey".

**Completed** — `src/components/Home/molecule-landing/` + `src/app/(site)/home-preview/` (noindexed via
`indexing.ts`). Paracetamol (Molecular Lab library, CID 1983) as a ball-and-stick, conformer precomputed by
`scripts/home/build-home-molecule.mts` with the lab's own `generateConformer` (no OpenChemLib at runtime, rule 18);
three.js loaded by dynamic `import()` after first paint, skipped without WebGL, one still frame per scroll under
reduced motion. It docks on each section's `.dock` box and flies between them (MEMORY 250). Sections: hero (lede,
two CTAs, four counted stats), 01 Calculators (4 subjects counted server-side from `HUB_SUBJECTS`; Clinical not
featured while Known Issue 15 is open), 02 Virtual Labs (brand surface, the 4 experiments), 03 Osteology, Android app
(real screens of `mobile/out`, phone frames, links to `/download`), close. Battle Royale podium removed from this page
only. Imagery is our own: Virtual Labs builders (flask cluster, analytical balance, microscope) and the osteology
femur rendered transparent by `scripts/home/render-apparatus.mjs` at 3×; app screens by `capture-app-screens.mjs`.

**Architecture & Decisions** — The reference's CloudFront assets were not used (someone else's, unknown licence).
Poppins → Outfit, violet → brand surface, Melli nav/badge/loader dropped (the site header stays; a loader would delay
the home page). `ui-ux-pro-max`'s design system (Claymorphism, Comic Neue) rejected; its UX rules applied (16px body
on phones, 60ch lines, 44px+ targets, 4.5:1). Copy claims checked against the repo; "units convert", "every bone on
the syllabus" and "everything is free" were cut as unverifiable. The badge is hidden on phones (it covered copy).

**Verification** — `npx tsc --noEmit`: 0 errors in these files (the remaining errors are a peer session's
in-progress `virtual-labs/benches/pharmaceutics/` and stale `.next/types` stubs). `curl /home-preview` → 200,
`noindex, follow`, copy in the server HTML. Headless Chrome (SwiftShader) on the running dev server at 1440×900,
390×844 and 360×740 (touch): molecule loads, 6 sections, 0 console errors, 0 horizontal overflow; screenshots read
and fixed in four rounds. **NOT run:** `npm run build` (the user's dev server shares `.next`, Known Issue 10), so
bundle size and chunk isolation are unmeasured; no real phone/GPU/Safari; lint not configured.

**Round 2 (same day, owner: "dull, stretched, why a container, fit the viewport, snap, a bit darker", then "fix
Begin anywhere, add assets")** — full-bleed (no max-width container, no rounded app panel); every section exactly
one screen with mandatory scroll-snap scoped to this page (`html.pw-mol-snap`, MEMORY 253); hero, 02 and the app on
a deeper brand surface (gradient under a 0.6 navy scrim + brand glows; white primary buttons), light sections white
with crisp cards; type sized by viewport height so 1366×768 fits; phones use swipe rails for cards. The close is now
five image "doors" (balance, microscope, femur, glassware, the app's home screen) plus quick links. Measured with
headless Chrome: section heights = viewport at 1440×900 (900, hero 824), 1366×768 (768-based) and 390×844 (844,
hero 780); 0 overflow, 0 console errors.

**Next** — owner reviews `/home-preview`; on approval, build in an isolated copy, grep shared chunks for three.js,
then render `MoleculeLanding` from `src/app/page.tsx` and delete the preview route.

### 2026-10-25 — `ui-ux-pro-max` skill installed (third-party)

User: install https://github.com/nextlevelbuilder/ui-ux-pro-max-skill "for the ui skill".

**Completed** — `.claude/skills/ui-ux-pro-max/` (MIT, upstream `d14efff`, 3.3 MB): `SKILL.md`, CSV/JSON data,
`references/`, four Python scripts, upstream `LICENSE`. Installed by hand rather than the global `uipro` npm CLI or
`/plugin`: same layout as `uipro init --ai claude`, with the 11 `${CLAUDE_PLUGIN_ROOT}` script paths rewritten to the
project-relative path the CLI writes, and upstream's `scripts/tests/` left out. A marked "PharmaWallah overrides"
block in its `SKILL.md` subordinates its style/palette/GSAP picks to our brand, Outfit, motion and no-black rules
(its first suggestion for us was "Flat Design" + a "Contact Sales" CTA). Indexed in `.claude/SKILLS.md`.

**Verification** — read `SKILL.md` and grepped every script: stdlib only, no network, no subprocess; the only write is
the opt-in `--persist` (`design-system/<slug>/MASTER.md`). Ran `--design-system` and `--stack nextjs` searches →
results printed, no files written. Not run: tsc/build (no app code changed). Python 3.12.3 is the only prerequisite.

**Next** — none required; updating means re-copying the folder and re-applying the path rewrite + override block.

### 2026-10-25 (later) — Pharmaceutics lab: science core + RoboPharma; no shadows; home intro removed

Owner's "complete Pharmaceutics lab upgrade" brief with a 15-minute limit, plus three requests made mid-task.
**Only a slice of the brief is done** (see Remaining).

**Completed**
- `src/lib/virtual-labs/calculations/pharmaceutics.ts`: pure, unit-explicit, NaN for invalid input. Covers mass
  concentration, % w/v, molarity, C1V1 (refuses to concentrate), serial dilution, density, SG, pycnometer, Ostwald
  relative viscosity, capillary rise (absolute and relative), gravimetric solubility, USP descriptive terms, and
  cumulative % dissolved with and without volume replacement. Water constants are cited (CRC/Kell, IAPWS).
- **RoboPharma** (owner's reference image, original SVG in brand colours, not traced: the reference is a stock
  image of unknown licence). `lib/virtual-labs/tutor.ts` derives every line from the run: the latest mistake or
  refusal first, then the step and `suggest()`'s instrument in Learning; the step only in Practical, where hints
  cost marks as before. `tutor/TutorPanel.tsx` is a collapsible bottom-right card (the joystick is bottom-left)
  that follows the insets. Mounted for `pharmaceutics` only (`TUTOR_LABS`), so it shows on Simple Syrup today.
- **No shadow maps on any tier, in either engine** (owner: "no shadows"). The Babylon room drew a soft white patch on
  the dark bench around the apparatus on a phone (MEMORY 249).
- **Home "What PharmaWallah is" section removed** (owner). `HomeIntro.tsx` deleted, and the `intro` slot is gone from
  `LandingPage`. It was the AdSense phase-4 server-rendered home text, so the home page is thinner for review.

**Verification** — `npx tsc --noEmit` 0 errors. `pharmaceutics-lab` 9/0 and `virtual-labs` 65/0. RoboPharma
rendered to static SVG and screenshotted in four moods (read). **NOT run:** `npm run build`. **NOT checked in a
browser:** the panel inside the lab, the shadow fix on a phone, the home page. Lint not configured.

**Remaining (the brief)** — the three experiment definitions, controllers and benches; the room's Babylon migration
and new apparatus (viscometer, pycnometer, capillary, dissolution bath, cabinets, sink, waste); a fume hood only if a
procedure needs it; splitting the room from the experiment id (MEMORY 248); the Simple Syrup decision; assets.

### 2026-10-25 — `pharmawallah-virtual-labs` skill (the owner's virtual-lab standard)

"Follow protocol. create this skill" + the owner's skill text (four rooms, Babylon.js, registration schema, robotic
tutor, real equipment, scientific integrity, licences, testing, three shortlisted experiments per lab).

**Completed** — `.claude/skills/pharmawallah-virtual-labs/`: `BRIEF.md` (verbatim) and `SKILL.md` (the brief
reconciled with the code). The skill maps the brief's lab ids onto the existing `DisciplineId` and has a gap table
from a read of the code. Met already: equipment-driven experiments, Learning/Practical, quality tiers,
the licence manifest. Missing: experiments are keyed by experiment, not room; one static page per experiment;
three rooms still on three.js; schema has no prerequisites, waste disposal, references or procedure status; no
tutor. The skill also gives procedures (A) add an experiment, (B) migrate a room, (C) a tutor built on
`suggest()`/hints/feedback with AI allowed only to rephrase reviewed text, and (D) integrity. `virtual-labs` skill
updated to point at it: Babylon is now the target for all four rooms, "exactly four" stands until the shortlist exists.

**Files** — new: the two skill files. Edited: `.claude/skills/virtual-labs/SKILL.md`, `.claude/SKILLS.md`,
`.claude/ROADMAP.md` (target items, all ⬜), `.claude/MEMORY.md` (248), this file.

**Architecture & Decisions** — Kept `virtual-labs` (the how-to) and added the standard beside it rather than merging
them, as with `calculator-refinement`/`reel-ads`. Proposed a separate `procedureStatus` instead of overloading
`CurriculumStatus` (syllabus presence ≠ method verified). **The approved shortlist is not in the repo**, so the skill
forbids inventing one and asks for it.

**Verification** — Documentation only. No code changed, so tsc, the tests and the build were not re-run. The new skill
appears in the session's skill list (it is discovered).

**Next** — owner: send the shortlist (12 titles; do the four existing experiments count toward their lab's three?).
Then Procedure A step 1: split the room from the experiment id.

---

> Older entries are in `.claude/history/2026-10.md`: 2026-10-22 (Pharm Chem lab on Babylon.js), 2026-10-21 (Virtual Labs immersive upgrade), 2026-10-20 (3D Virtual Labs replacing the simulations), 2026-10-18 (Osteology Lab, its mobile fixes and the ad-09 reel), 2026-10-17 (contact email, ad-08 GSAP reel), 2026-10-13 (AdSense remediation, phased), 2026-10-12 (AdSense remediation, two briefs), 2026-10-11 (ad-07 dose + dilution reel), 2026-10-11 (ad-06 Biopharmaceutics reel), 2026-10-11 (ad-05 offline reel), 2026-10-10 (`reel-ads` skill + ad-04), 2026-10-08 (calculator guide, APK v1.5, ad videos), 2026-10-08 (Drug Stability Kinetics Calculator); and `.claude/history/2026-09.md`: 2026-09-30 (Battle Royale names/certificates/ranking), 2026-09-29 (Battle Royale podium, certificates, close button), 2026-09-27 (Battle Royale v1/v2), 2026-09-23/24 (ads per page, lesson files), 2026-09-23 (AdSense quality pass), 2026-09-22 (iOS target, Windows desktop target), 2026-09-22 (Dissolution Rate Constant Calculator, calculator-refinement skill), 2026-09-20 (brand kit), 2026-09-13/20 (pharmacy counter, calculator migration finish, disk diffusion, AI Guide, encyclopedia, community, Molecular Lab, about-us, TLC/colony, APK v1.1–1.3), 2026-09-13 (six analytical-practical calculators, calculation-tools hub rebuild, loading screen, dashboard rebuild, header app CTA +
> Master Formula, auth pages, redesign Phase 0, top-design landing page, eight laboratory tools) and
> 2026-09-12 (ADME landing page, AdSense, Outfit, PWA removal, APK distribution, Android app,
> bootstrap).

---

## 9. Verification Baselines

> **Load-bearing.** Without these a future session cannot tell its own breakage from pre-existing
> breakage. Re-measure and update them whenever they change.

| Check | Command | Baseline (last re-measured 2026-09-16) |
| --- | --- | --- |
| Type-check | `npx tsc --noEmit` | **PASSES — 0 errors, re-measured 2026-09-20** after the calculator migration finished (104/104 on the kit). The 4 transient errors a peer recorded in `(tools)/opioid-mme-calculator/page.tsx:229-231` were a `Set` spread needing `downlevelIteration` (gotcha 37) during that migration and are **fixed** — use `Array.from(...)`, not a spread, in this tsconfig. Any error you see now is yours. The app project: `npx tsc --noEmit -p mobile/tsconfig.json` → 0 errors (needs a generated `mobile/app/_generated`, i.e. one `npm run mobile:build`). |
| Lint | `npm run lint` | **NOT AVAILABLE.** No ESLint config; the command opens an interactive setup prompt. Do not report lint as passing. |
| Build | `npm run build` | **PASSES — re-verified 2026-11-30 after performance Phases 2–6** (isolated copy, clean, **no env**): exit 0 in 4:13–5:15, peak RSS 3.75–3.82 GB (HEAD `31664a2` before: 3:31, 3.35 GB), **307 prerendered HTML pages** (216 ○, 9 ●, 82 ƒ incl. API; before: 0 HTML), shared JS 90.8 kB, middleware 88.8 kB (82.6 before; the lockfile sync moved @supabase/ssr). Expect `○` on calculators, lessons, guides and policy pages — a page turning `ƒ` means something read the request. **PASSES — re-verified 2026-11-30** with NO env vars, in isolated copies (performance Phase 1): exit 0, shared JS **90.8 kB**, middleware **82.8 kB**, root-layout JS **210.9 KB gz** (was 258.3), CSS 40.3 KB gz, **0 prerendered HTML pages** (every page route is ƒ — Known Issue 24), `/mcqs-bank/[semesterSlug]/[subject]` 288 kB, `/prescription-reader` 96.4 kB first load. A `next/font` "Failed to fetch … from Google Fonts" failure is network, not code — retry (MEMORY 263). **Earlier: re-verified 2026-10-22** after the Babylon.js chemistry room (exit 0, shared JS 90.1 kB, middleware 82.5 kB, titration page 209 kB first load; Babylon only in lazy chunks). **2026-10-21** after the Virtual Labs immersive upgrade (isolated copy; exit 0, shared JS 88.8 kB, middleware 82.5 kB, lab pages 204–208 kB first load (+6 kB), `/virtual-labs` 108 kB; three.js only in lazy chunks, none in `main-app`/`framework`). **2026-10-20** after the Virtual Labs (exit 0, shared JS 88.8 kB, middleware 82.5 kB, lab pages 198–202 kB first load; three.js only in async chunks). **2026-10-18** after the Osteology Lab (exit 0, shared JS 88.7 kB, middleware 82.5 kB; lesson pages ~184 kB first load; three.js only in lazy chunks). **2026-10-08** after the Drug Stability Kinetics Calculator (exit 0, shared JS 88.6 kB, middleware 81.9 kB, the tool 14.9 kB / 287 kB first load after the same-day refinement). **2026-09-30** after the Battle Royale certificate search (exit 0, shared JS 88.6 kB, middleware 81.9 kB). **2026-09-29** after the Battle Royale podium/certificates work (isolated copy): exit 0, shared JS **88.6 kB**, middleware **81.9 kB**, `/` 223 kB first load. **Earlier: PASSES — re-verified 2026-09-20 after the calculator migration finished** (isolated copy of the tree; peers had agreed not to build in the shared root): exit 0, shared JS **88.5 kB**, middleware **81.9 kB**. All 104 calculators then swept against `next start` at 1440×900 and 390×844 — 104/104 HTTP 200, hydrated, **0 exceptions, 0 console errors, 0 horizontal overflow**. **Also 2026-09-20 after the AI Guide rebuild** (isolated copy; the peer dev server on :3000 was left alone): exit 0, shared JS **88.5 kB** (unchanged), `/ai-guide` **9.7 kB / 150 kB first load**, `/books-library` no longer emitted. **Also 2026-09-20, after the Disk Diffusion Lab rebuild** (in an isolated copy of the tree — two peer `next dev` servers were running on the shared root and had already corrupted its `.next`, MEMORY gotcha 126): exit 0, **277 route lines**, shared JS **88.5 kB**, middleware 81.9 kB, `/simulations/disk-diffusion` 49.1 kB / **241 kB first load**; jsPDF confirmed absent from the page chunk and present in its own, so the report no longer rides in the first load. One extra expected warning: `buffer-lab`'s ambiguous `duration-[2000ms]` class. **Earlier the same day: PASSES — after the `/encyclopedia` redesign** (in an isolated copy of the tree, the peer sessions' dev servers left alone): exit 0, shared JS **88.5 kB**, `/encyclopedia` **16.3 kB / 113 kB first load**, `/molecular-lab` 60.2 kB / 149 kB. OpenChemLib (1.09 MB) and 3Dmol (568 KB) are lazy chunks only — grep the built shared chunks for both and expect **0 hits** before shipping any new 3D consumer. Two 404s on `/_vercel/insights` and `/_vercel/speed-insights` appear under `next start` locally; they come from `Analytics` / `SpeedInsights` in `src/app/layout.tsx` and only resolve on Vercel — not a defect. **Earlier: PASSES — 2026-09-16 after Molecular Lab** (in an isolated copy of the tree, dev server left up): exit 0, shared JS **88.4 kB**, middleware 81.9 kB, `/molecular-lab` 59.5 kB / 148 kB first load, `resources.<hash>.json` 1.35 MB in `static/media`. The build also prints several `Dynamic server usage` stack traces (tournament leaderboard, DailyMed, AMR routes) — logged by those handlers, non-fatal, not new. **Before that** (again after the simple `/about-us`: exit 0, shared JS 88.3 kB, `/about-us` 106 kB first load). Earlier the same day: exit 0 in ~2.5 min, 252 route lines, shared JS **88.3 kB**, middleware 81.9 kB; `/calculation-tools/rf-value-calculator` 184 kB and `/cfu-calculator` 183 kB first load; `.next/static/media/opencv.<hash>.js` 10.8 MB emitted as an asset. Same expected warnings as below. **Earlier (2026-09-12):** with the dev server stopped, after the AdSense work (the first successful run since the PWA removal, the shadcn migration and the Outfit switch): exit 0, ~170 routes, middleware 81.8 kB, shared JS 87.8 kB. Stop `npm run dev` first — they share `.next` and corrupt each other (§7 Known Issue 10). **PASSES with a populated `.env`** — exit 0, ~170 routes emitted, middleware 81.8 kB, shared JS 87.8 kB. Only `/_not-found` is static; everything else is `ƒ` (dynamic, server-rendered on demand). **Without `.env` it FAILS**: `Missing environment variable: NEXT_PUBLIC_SUPABASE_URL` while collecting page data for `/api/admin/registrations`. Expected non-fatal warnings: the `@supabase/supabase-js` Edge-runtime `process.version` notice, the stale `caniuse-lite` Browserslist notice, and two webpack "Serializing big strings" cache notices. |
| Mobile build | `npm run mobile:build` | **PASSES (2026-11-30)** after the reinstall to lockfile versions (Capacitor 8.6.0): 108 entries under `mobile/out/calculation-tools/`, shared JS 88.2 kB, main CSS 92,778 B, 0 ad strings; then `cap sync android` + `cap sync ios` (native paths repointed to the new `.pnpm` folders) and `./gradlew assembleDebug` compiles (106 tool pages in the APK). **PASSES (2026-10-08)** after the calculator guide (isolated copy): exit 0, `/how-to-use` 18.7 kB / 162 kB, shared JS **88.3 kB**, main CSS **92,719 B** (+4 kB: the guide's utilities, via the new `calculator-guide` glob), **0** ad strings. **Earlier: PASSES (2026-09-22, ~3 min)** — re-measured after the iOS target landed and the three Capacitor plugins were installed: exit 0, **106 HTML files** under `mobile/out/calculation-tools/` (105 tools + the hub), CSS **88,734 bytes**, shared JS **88.3 kB**; **0** files match the JWT-shaped secret pattern and **0** contain an ad string. This one export now feeds three native targets — `cap sync android`, `cap sync ios` and the Tauri desktop build. **Earlier: PASSES (2026-09-20, ~2 min)** — after the calculator migration and the liquid-glass kit change: exit 0, **108 HTML files**, 106 entries under `mobile/out/calculation-tools/`, CSS **84,243 + 4,210 bytes**. The glass ships to the APK: `calcSheen`/`calcTide` and the `[@media(hover:none)]` phone path are all present in the exported CSS, and the export renders at 390 px with `backdrop-filter: none`. **Earlier (2026-09-16, ~2 min)** — 105 HTML files under `mobile/out/calculation-tools/`, home `/` 125 kB first load, shared JS 88.2 kB, CSS **113,194 bytes**, `mobile/out` 22 MB (OpenCV.js is 10.8 MB of it). Secret scan: use the JWT-shaped pattern (gotcha 90). **Earlier (v1.1):** 109 static pages, 108 HTML files, 105 under `mobile/out/calculation-tools/`, shared JS 87.9 kB, CSS in two files **98,751 + 4,210 bytes**, 12 MB (re-measured 2026-09-13 by the v1.1 APK build, with 85 of 104 tools on the kit; 103,829 + 4,210 before). Independent of `.env` and safe to run while `npm run dev` is up (separate `mobile/.next`). **Also assert zero ad strings in `mobile/out`** — see `.claude/skills/adsense-monetization/SKILL.md`. A ~10 KB stylesheet is the silent Tailwind failure (gotcha 23). |
| iOS compile | `.github/workflows/ios-app.yml` (Actions → "iOS app" → Run workflow) | **PASSES — first ever run 2026-09-22, `macos-latest`, 5m22s, commit `5b8788e`, conclusion `success`, every step green.** Builds twice with no Apple account and no secrets: **Simulator** (Debug, `-sdk iphonesimulator`) and the **arm64 device slice** (Release, `-sdk iphoneos`, `CODE_SIGNING_ALLOWED=NO`), and uploads `App.app` as the `pharmawallah-ios-simulator-app` artifact. Two guards run before the compile and are part of the baseline: `Info.plist` must request **no permissions**, and **≥100** calculator pages must be in the synced bundle. Needs the committed shared scheme `ios/App/App.xcodeproj/xcshareddata/xcschemes/App.xcscheme` (MEMORY gotcha 159). **This is a compile baseline only** — no signed `.ipa`, and the app has still never been *run* (§7 Known Issue 21). Do not report the iOS app as tested on a device. |
| iOS sync | `npm run ios:sync` (i.e. `cap sync ios`) | **PASSES (2026-09-22, ~4 s after the build)** — exit 0 on **Linux**; Capacitor 8 uses the SPM template so no CocoaPods is involved. Reports **3 Capacitor plugins for ios** (`@capacitor/filesystem@8.1.3`, `@capacitor/keyboard@8.0.5`, `@capacitor/share@8.0.2`) and rewrites `ios/App/CapApp-SPM/Package.swift`. Also assert: `Info.plist` parses with `plistlib` and has **zero** `*UsageDescription` keys, and `ios/App/App/public/calculation-tools` holds one `index.html` per tool. **There is no iOS build baseline** — compiling needs Xcode on macOS and has never been done (§7 Known Issue 21). Do not report the iOS app as building. |
| APK | `npm run mobile:apk` | **PASSES (2026-10-08, v1.5 / versionCode 6)** — signed V2 release APK **9,595,463 B (9.2 MB)**, certificate SHA-256 `afe4c18e…5b03` **identical to v1.4 (checked against `git show HEAD:` of the old file)**, so it installs as an update; 106 tool pages + `how-to-use/index.html` inside. **Earlier: PASSES (2026-09-20, v1.4 / versionCode 5, ~2 min)** — signed V2 release APK **9,369,674 B (8.9 MB)**, certificate SHA-256 `afe4c18e…5b03` **unchanged from v1.3**, so it installs as an update; published file byte-identical to the Gradle output; 104 tool pages inside. **Earlier (2026-09-16, v1.3 / versionCode 4, ~2.5 min)** — signed V2 release APK **9,347,799 B** (8.9 MB), same certificate SHA-256 `afe4c18e…5b03` as v1.2; published file byte-identical to the Gradle output. **Earlier:** (2026-09-14, v1.2 / versionCode 3, built by `pharma-wallah-4b` — new launcher icon + redesigned Serial Dose tool) — signed V2 release APK, 5,945,495 B, copied to `public/downloads/`; same certificate as v1.0/v1.1. Needs JDK 21 (auto-selected) and `android/keystore.properties`. Check `aapt dump badging` for the version and `apksigner verify --print-certs` for the certificate. |
| Tests | `node --test scripts/pharmacy-counter.test.mts` · `node --test scripts/tlc-rf.test.mts scripts/colony-counter.test.mts` · `node --test scripts/molecular-lab.test.mts` · `node --test scripts/community.test.mts` · `node --test scripts/ai-guide.test.mts` · `node --test scripts/dissolution-rate.test.mts` · `node --test scripts/split-for-ads.test.mts` · `node --test scripts/battle-royale.test.mts` · `node --test scripts/stability-kinetics.test.mts` · `node --test scripts/content-governance.test.mts` | **479 pass, 0 fail across 23 suites (2026-11-30, run as `for t in scripts/*.test.mts`)**, incl. the 4 performance suites (progress-batch 8, consent 6, route-metadata 3, preview-images 6). Older per-suite history: **47 pass, 0 fail** (2026-09-20, Community Pharmacy pure layer, ~0.5 s — case-data integrity, the check grader, verification truths, labels, expiry, inventory, the calculators, scoring) · **41 pass, 0 fail** (2026-09-16; 21 TLC + 20 colony, ~10 s) · **21 pass, 0 fail** (2026-09-16, Molecular Lab, ~12 s, real OpenChemLib) · **19 pass, 0 fail** (2026-09-20, community pure layer, <1 s) · **34 pass, 0 fail** (2026-09-20, AI Guide pure layer — request clamps, Gemini history rules, NDJSON framing, study modes — <1 s). · **28 pass, 0 fail** (2026-09-22, Dissolution Rate Constant pure layer — every column of the supplied practical sheet, both k columns proven distinct, the average against 0.000291833 and against each rejected averaging range, division-by-zero paths, duplicate/backwards times, both notations — <1 s). · **6 pass, 0 fail** (2026-09-24, lesson ad spacing — heading-only breaks, never inside a code fence, word-count gaps, lossless over all 69 lesson files, <1 s). · **23 pass, 0 fail** (2026-09-30, Battle Royale — display helpers, schema round-trips, station, titles, certificate search input). · **26 pass, 0 fail** (2026-10-08, Drug Stability Kinetics — % remaining against the sheet, residuals, the two-point tie, all three fits against an independent covariance computation, order selection on exact zero/first/second-order data, k/t½/t90 per order, k ≤ 0, validation, interpretation, <1 s). **8 pass, 0 fail** (2026-10-13, content governance — incl. drafts, and the publish-only-with-reviewer rule). Battle Royale is **29** since 2026-10-13 (+2 name privacy). **17 pass, 0 fail** (2026-10-18, Osteology Lab — content completeness, every zName against the exported models, GLB node names, assets on disk, question determinism/keys/answers, presets fill, grading, token tamper). **65 pass, 0 fail** (2026-10-22, Virtual Labs + Babylon isolation/vessel/quality; was **58 pass, 0 fail** (2026-10-21, Virtual Labs — catalogue, engine, the equipment gate and bypass attempts per lab, modes and hint cost, `suggest()` validity at every scripted state, all four sciences, scripted runs, asset manifest; was 42). Total across all suites: **341**. These cover eleven features' pure modules only — there is no framework, no CI, and nothing else is tested. Report them by name. **The community's SQL is verified separately** by running its migration twice against a throwaway local Postgres 16 and asserting RLS from a `nobypassrls` role — see the `community-system` skill. |

---

## 10. Continuous Maintenance

Updating project intelligence is **part of finishing the work**, not a follow-up task.

After every meaningful change, before reporting done:

1. **`CLAUDE.md`** — add a Work Log entry; update §7 Current Project State; update §9 Baselines if
   a check's result changed.
2. **`.claude/ROADMAP.md`** — move the status markers you actually earned. A file existing is not
   "✅ Implemented".
3. **`.claude/PROJECT_MAP.md`** — add genuinely new entry points; remove ones you deleted.
4. **`.claude/MEMORY.md`** — add durable facts, invariants, and any trap that cost you time.
   Never secrets.
5. **`.claude/skills/`** — if the task taught a reusable procedure, create or update a skill.
   If a skill's steps were wrong, fix the skill.

If you discover a bug, security issue, or debt and are not fixing it now, **record it** under
§7 Known Issues / Technical Debt or in the roadmap. Don't let it evaporate.
