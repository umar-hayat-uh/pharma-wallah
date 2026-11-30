# PROJECT MAP — PharmaWallah

"Where is this implemented?" Only meaningful entry points are listed. Paths are repo-relative.

---

## Quick lookup

| Question | Answer |
| --- | --- |
| Where is auth enforced? | `src/middleware.ts` (`PROTECTED_PATHS`) + per-route `auth.getUser()` |
| How do I get the logged-in user on the server? | `createServerSupabaseClient()` — `src/lib/supabase-server.ts` |
| How do I get the logged-in user in a client component? | `useSupabaseUser()` — `src/hooks/useSupabaseUser.ts` |
| How do I bypass RLS (carefully)? | `createServiceSupabaseClient()` — same file. Read `MEMORY.md` §3 first |
| Who is an admin? | Hardcoded `ADMIN_EMAILS` in the three `src/app/api/admin/**/route.ts` files |
| Where's the Mongo connection? | `src/lib/mongodb.ts` (mongoose → `pharmawallah`) **and** `lib/mongodb.tsx` (native → `pharmacopedia`) |
| Where's Redis / rate limiting? | `src/lib/redis.ts` + `src/lib/rateLimit.ts` (progress); `src/lib/tournament-redis.ts` (tournament) |
| Where is the DB schema? | **Not in this repo.** Supabase dashboard only — see `MEMORY.md` §8 gotcha 2 |
| How do I add a calculator? | `.claude/skills/calculator-tool/SKILL.md` |
| Where is the Android app? | `mobile/` (second Next project) + `android/` — see `.claude/skills/android-app-capacitor/SKILL.md` |
| Where is the iOS app? | the same `mobile/` bundle + `ios/` (Capacitor, SPM) — see `.claude/skills/ios-app-capacitor/SKILL.md` |
| How do I add a course subject? | `.claude/skills/course-content-system/SKILL.md` |
| Where's the list of calculators shown on the hub? | `HUB_SUBJECTS` in `src/app/(site)/calculation-tools/tool-index.ts` |
| Where's the subject registry? | `src/lib/courses/registry.ts` |
| Where does lesson markdown live? | `content/<subject>/<unit>.md` (69 files, repo root — **not** under `public/` since 2026-09-23, so never served raw); also `src/content/` |
| How is progress recorded? | `src/lib/activityQueue.ts` → `/api/progress/batch` → `applyProgressEvent()` |
| Where are Gemini prompts? | Inline in each AI route under `src/app/api/` — see the AI table below |
| Where are external drug/literature API clients? | `src/lib/api/*.ts` |
| Where are the brand colours? | `tailwind.config.ts` (`brandBlue`, `brandGreen`, `clinical*`) |
| Where is the clinical subdomain detected? | `src/middleware.ts` (rewrites `clinical.…/` → `/clinical`) + `src/components/AppShell.tsx` (navbar chosen in the browser) — since 2026-11-30 |
| Where does a page's metadata come from? | its generated `layout.tsx` → `routeMetadata(path)` (`src/lib/route-metadata.ts`, `scripts/generate-route-metadata.mjs`); the root layout reads no request (static rendering) |
| Where are the lab simulations? | `/virtual-labs` (4 × 3D labs) — `src/lib/virtual-labs/` + `src/components/virtual-labs/`; legacy `/simulations` removed 2026-10-20. See `.claude/skills/virtual-labs/SKILL.md` |
| How do I add an ad? | `<AdSlot slot={process.env.NEXT_PUBLIC_ADSENSE_SLOT_*} />` — `.claude/skills/adsense-monetization/SKILL.md` |

---

## Cross-cutting infrastructure

| Concern | Files |
| --- | --- |
| Root layout, theming, PWA manifest, analytics | `src/app/layout.tsx`, `src/components/AppShell.tsx`, `public/manifest.json` |
| **Advertising (AdSense)** | `src/components/calculators/AdSlot.tsx` (the only placement component), `src/lib/adsense.ts` (publisher ID, app-safe), `src/lib/ads/split-for-ads.ts` (lesson in-content spacing), the loader (`adsLoaderScript` in `src/lib/consent.ts`, inlined by `src/app/layout.tsx`; consent banner `ConsentGate`), `public/ads.txt`, `src/app/(site)/calculation-tools/tool-frame.tsx` (nav strip + band under every tool). The home landing has no placement. |
| Subdomain + auth gating | `src/middleware.ts` |
| Build / PWA config | `next.config.mjs` |
| Design tokens | `tailwind.config.ts`, `src/app/globals.css`, `src/Style/` |
| Loading screens | `src/components/loading/PharmaLoader.tsx` + `pharma-loader.css` (shared mark), `src/app/loading.tsx` (website route loading), `mobile/app/_components/StartupSplash.tsx` (Android splash) |
| Header / footer / nav | `src/components/Layout/Header/` (reading-progress hairline, Android "Get the app" CTA `AppCta`, `.pw-brand-btn` in `index.tsx`; desktop layout from `xl`), `src/components/Layout/Footer/` (one responsive grid on the brand gradient) |
| Favicon / app icons | `src/app/favicon.ico`, `src/app/icon.png`, `src/app/apple-icon.png` (Next file convention; generated from `public/icons/icon-512x512.png` — `MEMORY.md` gotcha 58) |
| Science Fair launch dialog (site-wide, 24h dismissal) | `src/components/LaunchPopup.tsx`, mounted by `src/components/AppShell.tsx` |
| Desktop mega menu | `src/components/Layout/Header/MegaMenu.tsx` (Radix NavigationMenu) + `Navigation/menuMeta.tsx` (icons/tints/descriptions, shared with the mobile drawer) |
| Footer wordmark | `src/components/Layout/Footer/Wordmark.tsx` |
| shadcn/ui primitives | `src/components/ui/{button,card,badge,input,label,navigation-menu,separator,alert,progress,tabs}.tsx` (the last four dependency-free), `cn()` in `src/lib/utils.ts`, tokens in `src/app/globals.css` — **shared with the Android app** |
| 404 | `src/app/not-found.tsx`, `src/components/NotFound/` |

---

### Search engines & review metadata (added 2026-09-23)
- `src/lib/seo.ts` — per-path title/description/noindex (`STATIC_META`, `NOINDEX_PREFIXES`, slug-derived spotting/MCQ), `canonicalFor()`; read at build time via `routeMetadata(path)` in each route's generated layout (`src/lib/route-metadata.ts`) set in `src/middleware.ts` (MEMORY 162)
- `src/app/(site)/calculation-tools/tool-frame.tsx` — `toolMetadata(slug)` + `ToolFrame` for every calculator from `tool-index.ts`, rendered by each tool's generated `(tools)/<slug>/layout.tsx`
- `src/app/robots.ts`, `src/app/sitemap.ts` — both derived from the registries
- `src/lib/mcq-availability.ts` — which MCQ subjects have a bank; used by the hub, semester pages, metadata and sitemap

## Authentication & accounts

| Piece | File |
| --- | --- |
| Browser Supabase client | `src/lib/supabase.ts` |
| Server + service-role clients | `src/lib/supabase-server.ts` |
| Service-role singleton (`supabaseAdmin`) | `src/lib/supabase-admin.ts` |
| Client-side user hook | `src/hooks/useSupabaseUser.ts` |
| OAuth / magic-link callback | `src/app/api/auth/callback/route.ts` |
| Route gating | `src/middleware.ts` → `PROTECTED_PATHS` |
| Sign in / sign up / OTP / password reset pages | `src/app/(site)/{signin,signup,verify-otp,forgot-password,update-password}/page.tsx` (logic) |
| Shared auth page frame (layout, brand panel, fields, buttons) | `src/components/auth/AuthKit.tsx` |
| Brand gradient surfaces (no black grounds) | `src/components/page-kit/brand.ts` |

---

## Progress tracking & dashboard

| Piece | File |
| --- | --- |
| Page | `src/app/(site)/dashboard/page.tsx` |
| UI (props-only view) | `src/components/dashboard/DashboardView.tsx` → `Shell.tsx` (rail, top bar, sheet, account), `Sections.tsx` (panels), `CommandPalette.tsx` (⌘K) |
| Every derived figure (streak, coverage, next-up, milestones) | `src/components/dashboard/dashboard-data.ts` |
| Dashboard motion (lazy GSAP) + styles | `src/components/dashboard/useDashboardMotion.ts`, `dashboard.css` (`.pw-dash`) |
| Signed-in `/` → `/dashboard`; no header/footer there | `src/middleware.ts`, `src/components/AppShell.tsx` |
| "Mark as read" event | `useTracker().markUnitRead` → `unit_progress.completed` |
| Read + single-write API | `src/app/api/progress/route.ts` |
| Batched-write API | `src/app/api/progress/batch/route.ts` |
| **Shared write logic + validation** | `src/lib/progress-server.ts` → `applyProgressEvent()`, `ProgressEventValidationError` |
| Client batching queue | `src/lib/activityQueue.ts` |
| Client read hook (module-scope cache, 20s stale) | `src/hooks/useProgress.ts` |
| Page-visit tracker | `src/hooks/useTracker.ts`, `src/components/UnitTracker.tsx` |
| Cache keys / TTL | `src/lib/redis.ts` → `progressCacheKey()`, `PROGRESS_CACHE_TTL_SECONDS` |
| Rate limiters | `src/lib/rateLimit.ts` (incl. the three Gemini routes' limiters and `clientIp()`, 2026-11-30) |
| CDN caching for public API answers (`publicCache()`, policies, `Netlify-Vary`) | `src/lib/http-cache.ts` — used by `api/clinical/{amr,drug-drug-interactions,drug-food-interactions,pubmed,medlineplus,clinicaltrials}` and `api/drugs/{finder,adverse-effects}` (+ `suggest/`) |
| Authorization point | Inside both progress routes: `auth.getUser()` then `.eq("user_id", user.id)` on a **service-role** client |
| Tables | `progress`, `unit_progress`, `flashcard_progress`, `quiz_attempts`, `spotting_progress`, `activity_log` |

---

## Battle Royale (Pharma Fest event, added 2026-09-27)
Separate from the tournament below. Skill: `.claude/skills/battle-royale/`.
- Schema + engine: `supabase/migrations/20260927_battle_royale.sql` then `20260928_battle_royale_v2.sql`
  (NOT applied — owner runs them; `supabase/battle_royale_setup.sql` = both + questions + admins in one file);
  question seed `supabase/seed/20260927_battle_royale_questions.sql`; demo data `supabase/seed/battle_royale_demo.sql` (never production).
- Pages: `src/app/(site)/battle-royale/` — landing, `register`, `success`, `instructions`, `status`
  (tracker + results; `/check-in` and `/results` redirect here), `battle` (the station, chromeless),
  `leaderboard` (TV mode), `admin/` (overview,
  participants, sessions, questions, results, emails, settings; chromeless), `loading.tsx`.
- API: `src/app/api/battle-royale/` — `register`, `status`, `leaderboard` (Upstash-cached),
  `battle/{start,state,submit}`, `admin/{participants,participants/[id],sessions,sessions/[id],questions,questions/[id],settings,results,emails}`.
- Lib: `src/lib/battle-royale/` — `server.ts` (service client, `BR_*` error map, token/cookie, admin check,
  cached settings), `schemas.ts` (Zod, shared client/server), `email.ts` (Resend + `br_email_logs`),
  `leaderboard.ts`, `format.ts`, `types.ts`, `constants.ts`, `admin.ts`, `admin-page.ts`, `questions.ts`.
- Emails: `src/emails/battle-royale/` (HTML-string templates, six types).
- UI: `src/components/battle-royale/` (+ `battle/` station: `BattleApp` state machine, `station.ts` offline
  store + grid geometry, `WordSearch`, `Matching`, `Quiz`, `Panels`; `admin/` incl. `CodeSlip`/`SlipHost`),
  `battle-royale.css` (`.pw-br`). Flow map of every screen: https://claude.ai/artifact/HDPyC8TJ1f3UUzuLqjfKNy
- Home-page podium: `src/components/battle-royale/HomeBattleSection.tsx` (server, streamed from `src/app/page.tsx`
  into `LandingPage`'s `battle` slot); shared `Podium.tsx` + `podium.css` (also on the event page and leaderboard).
- Titles: `src/lib/battle-royale/titles.ts`. E-certificate: `src/components/battle-royale/certificate/`
  (`draw.ts` canvas drawing, `Certificate.tsx` preview + PDF/PNG), shown by `ResultView.tsx` on `/battle-royale/status`.
- Certificate by name (2026-09-30): `CertificateSearch.tsx` (combobox) → `GET /api/battle-royale/certificates`
  (`?q=` search, `?code=` result); the result is built by `src/lib/battle-royale/result.ts`, shared with the
  Player ID + email `status` route. `StatusClient.tsx` leads with the search.
- Organiser SQL: `supabase/queries/battle_royale_top10.sql` (Top 10 with contact details, read-only).
- Tests: `scripts/battle-royale.test.mts` (node --test), `scripts/battle-royale-engine.test.sql` (throwaway Postgres).

## Tournament (entry-code competition)

| Piece | File |
| --- | --- |
| Home-page promo section | `src/components/Home/tournament/index.tsx` (**there is no `/tournament` landing page — `/tournament` itself 404s; entry is `/tournament/play`**) |
| Game picker | `src/app/(site)/tournament/games/page.tsx` |
| Play shell + registration + per-game | `src/app/(site)/tournament/play/page.tsx` (registration form lives here), `play/[game]/page.tsx`, `play/snake/page.tsx` |
| Leaderboard page | `src/app/(site)/leaderboard/page.tsx` (public — not gated) |
| Admin console | `src/app/(site)/admin/tournament/page.tsx` |
| Leaderboard UI | `src/components/tournament/LeaderboardClient.tsx` |
| Register API | `src/app/api/tournament/register/route.ts` |
| Validate code API | `src/app/api/tournament/validate-code/route.ts` |
| Serve questions (answers stripped) | `src/app/api/tournament/game-questions/route.ts` |
| **Grade one answer (server-side)** | `src/app/api/tournament/check-answer/route.ts` |
| **Submit score (reads Redis, not body)** | `src/app/api/tournament/submit-score/route.ts` |
| Leaderboard API | `src/app/api/tournament/leaderboard/route.ts` |
| Leaderboard data + cache | `src/lib/leaderboard-data.ts` |
| Question banks (**server-only**) | `src/lib/tournament-data/mcq-bank.ts`, `flashcard-bank.ts` |
| Redis client + limiters | `src/lib/tournament-redis.ts` |
| Snake game engine | `src/lib/game-engine/`, `src/components/games/snake/` |
| Admin: mint codes | `src/app/api/admin/codes/route.ts` |
| Admin: list registrations | `src/app/api/admin/registrations/route.ts` |
| Admin: approve → mint code | `src/app/api/admin/registrations/approve/route.ts` |
| Authorization point | `requireAdmin()` in `admin/codes/route.ts`; inline `ADMIN_EMAILS` check in the other two |
| Tables / view / RPC | `entry_codes`, `tournament_registrations`, `tournament_scores`, `tournament_leaderboard_best` (view), `claim_tournament_attempt` (RPC) |

---

## Educational content & governance (added 2026-10-12)

- `src/lib/content/references.ts` — the only citation registry (cite by id). `src/lib/content/governance.ts` — review status, `reportErrorHref`.
- `src/components/calculators/CalcLearn.tsx` + `(tools)/<slug>/_learn.ts` (21 tools) — worked example, mistakes, limitations, references.
- `src/lib/guides/` (types, registry, `content/<slug>.ts` ×5) → `src/components/guides/GuideArticle.tsx` → `/guides`, `/guides/[slug]`.
- `src/app/(site)/editorial-policy/page.tsx` — public editorial & corrections policy (mirror of `docs/content-review-policy.md`).
- `src/lib/structured-data.tsx` — JSON-LD helpers (home: Organization/WebSite; calculators & guides: BreadcrumbList; guides: Article).
- `src/lib/battle-royale/ranking.ts` — board tie-break and podium slots.
- `scripts/content-inventory.mjs` → `docs/adsense-content-inventory.{md,json}`; `scripts/audit-crawl.py` + `scripts/route-inventory.py` → `docs/ADSENSE_ROUTE_INVENTORY.md`.
- `docs/ADSENSE_*.md`, `docs/CALCULATOR_INVENTORY_AND_ACCURACY.md`, `docs/CONTENT_AND_FEATURE_AUDIT.md`, `docs/PRIVACY_AND_TRUST_AUDIT.md`, `docs/TECHNICAL_SEO_AUDIT.md` — the 2026-10-12 audit set.

## AdSense remediation, 2026-10-13 (phases 1–5)

- `AUDIT.md` (before) / `docs/AUDIT-after-2026-10-13.md` (after) ← `scripts/audit-crawl.py` + `scripts/audit-report.py`.
- `HUMAN_TODO.md` — everything a person must do (reviewers, drafts, Search Console, CMP, migrations).
- `src/lib/indexing.ts` (noindex switches) · `src/lib/legacy-slugs.ts` (old URL → new) · `src/lib/consent.ts` + `src/components/ConsentBanner.tsx`.
- `src/lib/seo.ts` → `pageMeta()`, `fitTitle()`, `fitDescription()`. `scripts/gen-lastmod.mjs` → `src/generated/lastmod.json` (sitemap lastmod).
- `src/lib/content/bylines.ts` + `src/components/content/ContentByline.tsx`. `src/lib/guides/related.ts` (unit → guides).
- `src/components/Home/HomeIntro.tsx`; `/community-guidelines`; `/api/battle-royale/privacy` + `LeaderboardPrivacyForm`.
- 25 draft guides `src/lib/guides/content/*`, briefs `content/briefs/*.md`.

## Calculation tools (106 calculators)

| Piece | File |
| --- | --- |
| Hub page | `src/app/(site)/calculation-tools/page.tsx` |
| **Hub registry (`HUB_SUBJECTS`, tools nested per subject)** | `src/app/(site)/calculation-tools/tool-index.ts` |
| Hub search, subject rail, scroll-spy (client island) | `src/app/(site)/calculation-tools/HubCatalogue.tsx` + `hub.css` (`.pw-hub`) |
| One tool | `src/app/(site)/calculation-tools/(tools)/<tool-slug>/page.tsx` |
| Clinical-only tool hub | `src/app/clinical/dose-calculators/page.tsx`, `src/app/clinical/calculators/page.tsx` |
| **Dead legacy registry — do not edit** | `src/app/api/calculators.tsx` |
| **Web-only wrapper for every tool** | `src/app/(site)/calculation-tools/tool-frame.tsx` via each tool's generated `layout.tsx` — never reaches the APK |
| **Lazy charts** | `src/components/calculators/lazy-recharts.tsx` (`WithRecharts`, `ChartPanel` render functions) — no tool imports `recharts` statically |
| **Android app catalogue (all 104)** | `mobile/app/_data/tool-registry.ts` |
| **Shared calculator kit** | `src/components/calculators/` — shell, fields, result card, `AdSlot`, and the lab layer below. **All 104 tool pages import it** (complete 2026-09-20) |
| Liquid-glass surfaces | `src/components/calculators/ResultCard.tsx` and `ModeSwitch.tsx` — transform-only `animate-calc-sheen` / `animate-calc-tide` layers behind the content; keyframes are in `tailwind.config.ts`. `ModeSwitch` uses `backdrop-saturate` on fine pointers only and a pre-saturated fill under `[@media(hover:none)]`. Reaches the APK, which re-exports the real tool pages |
| Pure maths siblings (`_x.ts` next to a large tool page) | `dose-response-curve-generator/_curves.ts` (Hill curves), `ed50-td50-ld50-calculator/_probit.ts` (probit regression), `opioid-mme-calculator/_mme.ts`, `geriatric-dosing-calculator/_geriatric.ts`, `vancomycin-auc-calculator/_vanco.ts` (1-compartment PK + dose optimiser), `tpn/_tpn.ts` (admixture engine), `osmolality-calculators/_osmolality.ts` (5 calculators), `reconstitution-calculator/_recon.ts` (11-drug database), `animal-dose/_animal.ts`, `renal-dosing-adjuster/_renal.ts` (20-drug database + CrCl/CKD-EPI/KDIGO). Each is DOM-free and hand-checkable with `node` |
| **"How to use the calculators" guide** (2026-10-08) | `src/components/calculator-guide/` — `CalculatorGuide.tsx` (the page), `GuideTour.tsx` (8-step tour: Back/Next/Skip, arrows, swipe), `illustrations.tsx` (generic sketches, never screenshots), `content.ts` (all copy as data + the measured facts it relies on, MEMORY 190), `guide.css` (`.pw-guide`). Web route `src/app/(site)/calculation-tools/how-to-use/page.tsx` (outside `(tools)/` on purpose); app route `mobile/app/how-to-use/page.tsx`. Entry points: hub hero link, "How to use" in `tool-frame.tsx`, header menu (`menuData`/`menuMeta`), sitemap; in the app the ? in `MobileShell` and the first-use card in `ToolHub` |
| Calculator disclaimer ("educational purposes only") | `src/components/calculators/CalcDisclaimer.tsx`, mounted only in `tool-frame.tsx` (web) and `mobile/app/_components/MobileShell.tsx` (APK) |
| Master Formula Calculator (Dosage Form Lab) | `src/app/(site)/calculation-tools/(tools)/master-formula-calculator/` — `page.tsx` + pure `_scale.ts` (`%`/`q.s.` not scaled) |
| **Shared page kit** (non-calculator pages) | `src/components/page-kit/` — `PageHero`/`Trail`, `PageSection`, `Figure`/`FigureRow`, `EmptyState`/`ErrorState`/`LoadingState`, `Eyebrow`, `Reveal` (2026-09-13; not yet used by a page) |
| **Site-wide redesign tracker** | `.claude/redesign-tracker.md` — every page and calculator, batch status, chosen directions, measured faults F1–F19 |
| **Lab-record card (copy / PNG / print)** | `src/components/calculators/LabReport.tsx` (`LabReport`, `LabActions`, `reportToText`, `downloadReportPng`, `printReport`) |
| **Analytical-practical layer** (calibration line, replicates, regression, graphs) | `src/components/calculators/lab-analysis/` — `math.ts` (`linearFit` with textbook sums, `concentrationFromAbsorbance`, `sampleSD`, `parseReplicates`), `format.ts` (typographic minus, equations), `figure.ts` (`chartSvg` for PNG/print), `calibration-store.ts` (hand-off: `?a=&b=&unit=` + `localStorage` `pw_lab_calibration_v1`), `parts.tsx` (`CalibrationFields`, `DataTable`, `ChartPanel`, `StepBlock`, `ReportSteps`, `ResultTable`, `CHART` palette). Not re-exported from the kit's `index.ts` |
| **TLC Rf Analyzer** (`/calculation-tools/rf-value-calculator`, 2026-09-16) | Page `(tools)/rf-value-calculator/page.tsx` (tabs) + `_DistanceMode.tsx` (the original distance calculator, lazy). Analyzer in `src/components/calculators/tlc/`: pure `rf.ts` (`calculateRf`, `analyzePlate`), `geometry.ts` (screen↔image, homography), `spots.ts` (detector), `plate.ts` (plate finder), `sample.ts` (synthetic plate), `storage.ts` (IndexedDB saves), `canvas.ts` (decode/rotate/crop/warp/annotate), `detection.ts` + `detect.worker.ts`, `report.ts`; UI `TLCAnalyzer.tsx`, `TLCStage.tsx`, `TLCUploader.tsx`, `TLCResults.tsx`. Tests: `scripts/tlc-rf.test.mts` |
| **Colony Counter & CFU Calculator** (`/calculation-tools/cfu-calculator`, 2026-09-16) | Page `(tools)/cfu-calculator/page.tsx`. `src/components/calculators/colony/`: `detect.ts` (OpenCV pipeline, pure — takes `cv`), `opencv.ts` (asset URL + thenable-safe `waitForCv`), `colony.worker.ts`, `client.ts` (worker → main-thread fallback), `cfu.ts` (CFU maths/format/parse), `sample.ts`, `validation.ts` (P/R/F1), `export.ts` (annotated PNG, text result), UI `ColonyCounter.tsx`, `ColonyStage.tsx`. Tests: `scripts/colony-counter.test.mts` + `test-data/colony-counter/fixtures.json`. Dev metrics panel: `?validate=1` |
| Analytical-practical tools | `(tools)/{calibration-curve-calculator,dissolution-calculator,dissolution-rate-constant-calculator,stability-kinetics-calculator,accuracy-recovery-calculator,dialysis-diffusion-calculator,cumulative-drug-release-calculator,partition-coefficient-calculator}/` — `page.tsx` + pure `_*.ts` maths; the calibration tool is the reference implementation. `dissolution-rate-constant-calculator/_dissolution-rate.ts` is the one with unit tests (`scripts/dissolution-rate.test.mts`, 28) and the one to copy for a practical whose sheet defines its own conventions. `stability-kinetics-calculator/_stability-kinetics.ts` (`scripts/stability-kinetics.test.mts`, 26) is the one to copy for a practical that compares several linearised fits by R² — its `KINETIC_MODELS` record keeps each model's transform, k rule and t½/t90 in one place |
| Lab helpers | `lab-math.ts` (parsing, `fieldError`, sig figs, units, `calculatorHref`), `ModeSwitch.tsx`, `LabFields.tsx`, `chemistry.ts` (formula → molar mass), `hemocytometer.ts` |
| **Reference lab tool** (copy this) | `(tools)/theoretical-yield-calculator/page.tsx` |
| Theoretical → percentage yield hand-off | `calculatorHref("percentage-yield-calculator", …)` in theoretical-yield; `readQuery()` in percentage-yield |
| Multi-file tools | `(tools)/uv-spectrum-plotter/_*.ts(x)`, `(tools)/serial-dilution-calculator/_*.ts` |
| Android app home screen | `mobile/app/_components/ToolHub.tsx` |
| Android route generator | `scripts/generate-mobile-routes.mjs` |

Naming is inconsistent by design-drift: some directories are `kebab-case`, others `PascalCase`
(`anion-gap-calculator`). Match whatever the neighbouring tool does; the URL is the directory name.

---

## Courses, units & MCQ bank

| Piece | File |
| --- | --- |
| Course list | `src/app/(site)/courses/page.tsx` |
| Subject page | `src/app/(site)/courses/[subjectSlug]/page.tsx` |
| Unit page | `src/app/(site)/courses/[subjectSlug]/[unit]/page.tsx` |
| **Subject registry** | `src/lib/courses/registry.ts` (`SUBJECTS`, `getSubject`, `getUnit`, `getSemesters`) |
| Subject shape | `src/lib/courses/types.ts` (`SubjectMeta`, `CourseUnit`) |
| Per-subject metadata | `src/lib/courses/subjects/*.ts` — **only 4 of 14 are registered** |
| Markdown loader (content.ts) | `src/lib/courses/content.ts` |
| Course preview images (WebP) | `src/lib/courses/preview-image.ts` (`previewSrc`/`previewThumb`), generated by `scripts/optimize-images.mjs` |
| Markdown → HTML | `src/utils/markdownToHtml.ts`, `src/lib/markdown.ts`, `src/utils/markdown.ts` |
| Lesson prose | `content/<subject>/<unit>.md` (server-read only), `src/content/` |
| **End-of-lesson block** (5 optional questions, Mark as read, next unit) | `src/components/course/LessonCheckpoint.tsx`, mounted in `src/components/course/UnitPageClient.tsx` |
| Lesson ↔ MCQ-bank unit table (explicit, not by number) | `src/lib/courses/lesson-questions.ts` |
| Slug helpers + MCQ types | `src/lib/mcq-utils.ts` |
| MCQ bank pages | `src/app/(site)/mcqs-bank/page.tsx`, `[semesterSlug]/page.tsx`, `[semesterSlug]/[subject]/page.tsx` |
| **MCQ question data (ships to client)** | `src/app/api/mcq-data/*.ts` |
| MCQ UI | `src/components/Mcq/`, `src/components/PharmaWallahQuiz.tsx` |
| Unit comments API | `src/app/api/comments/route.ts` (Mongo + Supabase auth) |
| Flashcards | `src/app/(site)/flash-cards/page.tsx` (`flash-cards/sample/` deleted 2026-09-23, 308 → `/flash-cards`) |
| Semester metadata | `src/app/api/semester-data.tsx` |

---

## Spotting labs (histology / pathology / powder microscopy)

| Piece | File |
| --- | --- |
| Hub + shared layout | `src/app/(site)/spotting/page.tsx`, `spotting/layout.tsx` |
| Histology lesson index | `src/app/(site)/spotting/histology/lessons/page.tsx` |
| One histology lesson (17) | `src/app/(site)/spotting/histology/lessons/<slide>/page.tsx` |
| **Shared lesson template** | `src/components/spotting/HistologyLessonTemplate/index.tsx` |
| Histology timed test | `src/app/(site)/spotting/histology/test/page.tsx` (`SLIDE_DATA` inline) |
| Pathology lessons (16) + test | `src/app/(site)/spotting/pathology/<condition>/page.tsx`, `pathology/test/` |
| Powder microscopy (3) | `src/app/(site)/spotting/powder-microscopy/lessons/<drug>/`; `powder-microscopy/test/` is a "being rebuilt" notice — no powder images exist in `public/` |
| **AI grading of written observations** | `src/app/api/evaluate-histology/route.ts` |
| Slide images | `public/images/spotting/<category>/` |
| Image zoom | `src/components/ui/ImageZoom.tsx` |

---

## Virtual Labs (3D, added 2026-10-20; immersive upgrade 2026-10-21 — `docs/virtual-labs/UPGRADE_PLAN.md`)

Skill: `.claude/skills/virtual-labs/SKILL.md`. Replaced the legacy `/simulations` labs (hub, titration, buffer,
dilution, disk diffusion, UV, staining, organic ID, lab guide) and `/compounding-lab` — all **removed 2026-10-20**.
Permanent redirects in `next.config.mjs`: `/simulations` and `/simulations/:path*` → `/virtual-labs`,
`/simulations/titration` → the titration lab, `/compounding-lab` → the Simple Syrup lab. Old code is in git history only.

| Piece | File |
| --- | --- |
| Landing (server: four rooms, each listing its experiments by course; curriculum badges; credits from the manifest) | `src/app/(site)/virtual-labs/page.tsx` (room images `ROOMS[room].image`) |
| **Every experiment page** — ONE route `/virtual-labs/<discipline>/<experiment>` (2026-10-25; replaced the four static pages, same URLs/titles); `generateStaticParams` + metadata from the catalogue | `src/app/(site)/virtual-labs/[discipline]/[experiment]/page.tsx` → `src/components/virtual-labs/labs/LabLoader.tsx` → `labs/<X>Lab.tsx` |
| Pharmaceutical Chemistry: acid–base titration | `labs/TitrationLab.tsx` |
| **Pharmaceutics (4 experiments, one room)**: solution preparation & dilution, physical properties of liquids, solubility & dissolution (owner's shortlist, 2026-10-25) + Simple Syrup | `labs/{SolutionPrep,LiquidProperties,SolubilityDissolution,Syrup}Lab.tsx`; definitions `src/lib/virtual-labs/experiments/pharmaceutics/{solutionPrep,liquidProperties,solubilityDissolution}.ts` + `experiments/syrup.ts`; room↔experiment contract `experiments/pharmaceutics/contract.ts`; cabinets/sink/waste `experiments/pharmaceutics/common.ts` + `benches/pharmaceutics/CommonControls.tsx`; panels `benches/pharmaceutics/*Controls.tsx`; science `calculations/{pharmaceutics,solutionPrep,liquidProperties,solubilityDissolution}.ts`; cited data `docs/virtual-labs/PHARMACEUTICS_REFERENCE_DATA.md` |
| Pharmacology: graded dose–response | `labs/DoseResponseLab.tsx` (graph lives in the recorder controller) |
| Pharmacognosy: powdered clove microscopy | `labs/CloveLab.tsx` (eyepiece lives in the microscope controller) |
| **RoboPharma** lab companion (words derived from the run; SVG robot; collapsible panel; Pharmaceutics only via `TUTOR_LABS`) | `src/lib/virtual-labs/tutor.ts`, `src/components/virtual-labs/tutor/{RoboPharma,TutorPanel}.tsx` |
| One lab, start to finish (briefing + mode cards → immersive full-screen lab → assessment → results; tracking; fullscreen, scroll lock, pause on hide, insets) | `src/components/virtual-labs/LabExperience.tsx` |
| 3D viewport (`next/dynamic` ssr:false; loads only its own room; `window.__vlab`) | `src/components/virtual-labs/Viewport.tsx`, `webgl.ts` |
| Shared three.js runtime (walking, colliders, picking + Q/E keyboard picking, focus tweens, pixel-budget quality tiers `QUALITY`, view-offset insets, pause, static shadows, markers, `where`/`moving` for automation, dispose) | `src/components/virtual-labs/three/runtime.ts`, `three/types.ts` |
| Rooms | `three/rooms/{chemistry,pharmaceutics,pharmacology,pharmacognosy}.ts` + `rooms/helpers.ts` (`RoomBuilder`, `TOP`) |
| **Babylon.js room — Pharmaceutical Chemistry only (2026-10-22)**: runtime (same API as `LabRuntime`; WebGL 2 baseline, WebGPU on High/`?engine=webgpu` with fallback; static merge per material; render-once shadows), kit + furniture, apparatus, room. Chosen in `Viewport.tsx` (`BABYLON_LABS`); `?engine=three` opens the old room | `src/components/virtual-labs/babylon/{runtime,kit,apparatus,chemistry,types}.ts`; `docs/virtual-labs/BABYLON_MIGRATION.md` |
| Engine-neutral shared modules (both engines): quality tiers, vessel volume↔height, canvas artwork | `src/components/virtual-labs/{quality,vessel}.ts`, `art/canvas.ts` (three wrappers: `three/textures.ts`) |
| Procedural parts (furniture, glassware, instruments, materials, canvas textures) | `three/{kit,glass,instruments,materials,textures}.ts` |
| Instrument controllers (one panel per `ControllerDef`, opened by selecting its equipment) + 2D instruments + eyepiece | `src/components/virtual-labs/benches/{Titration,Syrup,Dose,Clove}Controls.tsx`, `instruments2d.tsx`, `MicroscopeView.tsx`, `types.ts` |
| Immersive chrome (top bar, controller dock / phone bottom sheet, Next prompt, info card) + control kit (`ActBtn`, `Hl`, `HoldControl`, Learning "next" ring) | `src/components/virtual-labs/interface/{LabChrome,controls}.tsx` |
| Interface (briefing + mode cards, objectives, equipment guide, notebook view, assessment, results, overlays, UI kit) | `src/components/virtual-labs/interface/*.tsx`; namespaced CSS `virtual-labs.css` (`.pw-vlab`, `.vl-immersive`) |
| Engine (pure): experiment contract (incl. controllers, suggest, modes), run machine (equipment gate, operate, mode, undo/hints/answers/submit/scoring) | `src/lib/virtual-labs/engine/{types,machine}.ts` |
| Calculations (pure science) | `src/lib/virtual-labs/calculations/{titration,syrup,doseResponse,microscopy}.ts` |
| Experiment definitions + room visual derivations | `src/lib/virtual-labs/experiments/{titration,syrup,doseResponse,clove,index}.ts` |
| Catalogue (4 rooms → experiments; `procedure` method status) / curriculum statuses / shared labels | `src/lib/virtual-labs/{catalog,curriculum,labels}.ts` |
| Asset manifest (licences, decisions, used + rejected) | `src/lib/virtual-labs/assets/manifest.ts`; files `public/models/virtual-labs/{environments,specimens}/` |
| Progress (localStorage `pw-vlabs:v1`, quality pref) + landing badge | `src/lib/virtual-labs/progress.ts`, `src/components/virtual-labs/LabProgressBadge.tsx` |
| Tests: catalogue/engine/original four labs/Babylon isolation (66) · Pharmaceutics science (12) · shared bench (9) · solution prep (36) · liquid properties (31) · solubility & dissolution (19) | `scripts/virtual-labs.test.mts`, `scripts/pharmaceutics-lab.test.mts`, `scripts/vlab-*.test.mts` |
| Docs | `docs/virtual-labs/` (`IMPLEMENTATION_PLAN.md`; code comments also cite `CURRICULUM_MAPPING.md`, `ASSET_RESEARCH.md`, `ASSET_LICENSES.md`, `EXPERIMENT_CATALOG.md` — not present as of 2026-10-20) |

## Simulations & other labs

| Piece | File |
| --- | --- |
| **Community Pharmacy Simulation Lab** | `/pharmacy-counter` → `src/components/Simulations/CommunityPharmacy/` |
| ↳ page (server, metadata, resolves the pharmacy's date) | `src/app/(site)/pharmacy-counter/page.tsx` |
| ↳ shell (three zones, persistence, tracking) | `CommunityPharmacy/CommunityPharmacyLab.tsx` |
| ↳ state machine (the whole encounter) | `CommunityPharmacy/useCounterMachine.ts` |
| ↳ stage order + gating | `CommunityPharmacy/engine/flow.ts` |
| ↳ the answer key (cases and their findings) | `CommunityPharmacy/data/scenarios.ts` |
| ↳ shelf catalogue, patients, fixed vocabulary | `CommunityPharmacy/data/{medicines,patients,constants}.ts` |
| ↳ pure model (checks, quantities, verification, labels, scoring) | `CommunityPharmacy/engine/*.ts` |
| ↳ what a check shows (evidence, never the answer) | `CommunityPharmacy/engine/evidence.ts` |
| ↳ screens | `CommunityPharmacy/{HomeScreen,StageView,Debrief,Chrome}.tsx` |
| ↳ workflow modules | `CommunityPharmacy/modules/{Patient,Prescription,Checks,Dispensing,Counselling,Otc,Support}Module*.tsx` |
| ↳ drawn pharmacy (packs, shelves, equipment) | `CommunityPharmacy/environment/objects.tsx` |
| ↳ bespoke surfaces (namespaced `.pw-cph`) | `CommunityPharmacy/pharmacy.css` |
| ↳ tests | `scripts/pharmacy-counter.test.mts` |
| Antibiogram simulator | `src/app/(site)/antibiogram-simulator/page.tsx`, `src/components/AntibiogramSimulator.tsx` |
| ~~Compounding lab~~ | **Removed 2026-10-20** (`/compounding-lab` → redirects to `/virtual-labs/pharmaceutics/simple-syrup`); `ExtemporaneousCompoundingLab.tsx` deleted |
| ~~AI colony counting~~ | `src/app/api/scan-colonies/route.ts` — **no caller since 2026-09-16** (the CFU tool counts on the device); still called by APK v1.0–1.2 on phones. Unauthenticated, not rate-limited — see CLAUDE.md Known Issue 17 |
| Osteology & Arthrology Lab (`/osteology-lab`) | pages `src/app/(site)/osteology-lab/` (home, `bones/[slug]`, `joints/[slug]`, spotting, viva, exam, progress, about; `layout.tsx` = tabs + phone bottom bar) |
| — content (one file per bone / joint), registry, types | `src/lib/osteology/{bones,joints}/*.ts`, `registry.ts`, `types.ts` |
| — 3D assets registry, attribution, view presets | `src/lib/osteology/{models,attribution,views}.ts`, generated `src/lib/osteology/generated/{models,spotting-images}.json`, files `public/models/osteology/*.glb`, `public/images/osteology/spotting/*.webp` |
| — question engine, exam presets, signed tokens (server-only) | `src/lib/osteology/{questions,exam-config,token,server,spotting-images}.ts`; routes `src/app/api/osteology/{session,check,submit}/route.ts` |
| — three.js viewer, explorers, practice/exam UI, progress store | `src/components/osteology/` (`viewer/{Viewer3D,ModelViewer}.tsx`, `BoneExplorer`, `JointExplorer`, `PracticeSession`, `ExamRunner`, `ExamResults`, `VivaTrainer`, `SkeletonViva`, `ProgressOverview`, `progress-store.ts`, `osteology.css`) |
| — asset pipeline (Blender, Z-Anatomy) | `scripts/osteology/{export-zanatomy.py,render-spotting.py,hash-images.mjs,zanatomy-specs.json,README.md}`; tests `scripts/osteology.test.mts` |
| Molecular Lab (was Molecule Viewer; `/molecule-viewer` 308-redirects via `next.config.mjs`) | `src/app/(site)/molecular-lab/page.tsx` → `src/components/molecular-lab/MolecularLab.tsx` |
| — molecule graph, valence, formula, undo | `molecular-lab/{graph,history}.ts` |
| — rings, aromaticity, functional groups, learning tasks, measurements | `molecular-lab/{groups,learning,measure}.ts` |
| — OpenChemLib (SMILES/MOL in, 2D layout, 3D conformer, SMILES out, MCS) | `molecular-lab/chem-core.ts`, worker `chem.worker.ts` + `chem-tasks.ts`, client `chem.ts` |
| — V2000 molfile read/write | `molecular-lab/molfile.ts` |
| — 2D editor / drawing / export | `molecular-lab/{Editor2D.tsx,drawing.ts,export.ts}` |
| — 3D view (3Dmol, npm) | `molecular-lab/{Viewer3D.tsx,model3d.ts}` |
| — library (generated), PubChem/PDB, saved molecules | `molecular-lab/{library.ts,library-data.ts,pubchem.ts,storage.ts}`; generator `scripts/build-molecule-library.mts` |
| — panels, pickers, compare | `molecular-lab/{panels,ElementPicker,LibraryPanel,ComparePanel,ui}.tsx`, `lab.css` |
| — tests | `scripts/molecular-lab.test.mts` (+ `scripts/lib/ts-resolve.mjs`) |

---

## Clinical subdomain

| Piece | File |
| --- | --- |
| Landing | `src/app/clinical/page.tsx` |
| Drug–drug interactions | `src/app/clinical/drug-drug-interaction/page.tsx` → `src/app/api/clinical/drug-drug-interactions/route.ts` |
| Drug–food interactions | `src/app/clinical/drug-food-interaction/page.tsx` → `src/app/api/clinical/drug-food-interactions/route.ts` |
| AMR surveillance | `src/app/clinical/amr/page.tsx` → `src/app/api/clinical/amr/route.ts`; `src/lib/amr/{constants,utils}.ts`; `src/types/amr.ts`; `src/components/Clinical/amr/` |
| ADR | `src/app/clinical/adr/page.tsx` |
| Encyclopedia (clinical) | `src/app/clinical/encyclopedia/page.tsx` — still the old `DrugSearch`/`DrugCard` pair |
| Literature resources | `src/app/clinical/resources/page.tsx`, `resources/[source]/page.tsx` |
| Dose calculators hub | `src/app/clinical/dose-calculators/page.tsx` |
| Interaction datasets (seed) | `src/data/drug-drug-interactions.json`, `src/data/Drug to Food interactions Dataset.json`; loaders `src/lib/drug-{drug,food}-interactions.ts` |
| Shared clinical UI | `src/components/Clinical/`, `src/components/ClinalHospitalPharmacy/`, `src/components/MedicalDisclaimerBanner.tsx` |

---

## External API clients & their routes

| Source | Client | Route |
| --- | --- | --- |
| RxNorm (NLM) | `src/lib/api/rxnorm.ts` | `src/app/api/drugs/finder/route.ts` (+ `finder/suggest/`) |
| openFDA | `src/lib/api/openfda.ts` | `src/app/api/drugs/adverse-effects/route.ts` (+ `suggest/`) |
| DailyMed | `src/lib/api/dailymed.ts` | `src/app/api/clinical/dailymed/route.ts` (+ `suggest/`) |
| MedlinePlus | `src/lib/api/medlineplus.ts` | `src/app/api/clinical/medlineplus/route.ts` |
| PubMed (NCBI) | `src/lib/api/pubmed.ts` | `src/app/api/clinical/pubmed/route.ts` |
| ClinicalTrials.gov | `src/lib/api/clinicaltrials.ts` | `src/app/api/clinical/clinicaltrials/route.ts` |
| Cache-key hashing (shared) | `src/lib/api/cacheKey.ts` → `buildCacheKey(namespace, params)` | — |

Mongo cache models: `src/lib/models/{DrugFinderCache,AdverseEffectCache,DrugDrugInteraction,DrugFoodInteraction}.ts`.
Supabase cache tables: `pubmed_cache`, `medlineplus_cache`, `clinicaltrials_cache`.

---

## AI (Google Gemini)

| Feature | Route | SDK | Notes |
| --- | --- | --- | --- |
| Chat tutor | `src/app/api/chat/route.ts` | `@google/generative-ai` | **Streams NDJSON; rate limited; input clamped** (2026-09-20). Prompt in `src/lib/ai-guide/prompt.ts`, clamps + history rules in `src/lib/ai-guide/pure.ts` |
| Prescription reader | `src/app/api/prescription-reader-v2/route.ts` | `ai` + `@ai-sdk/google` | `runtime = 'edge'`, `maxDuration = 60`, `streamText`, model `gemini-2.5-flash` |
| Histology evaluation | `src/app/api/evaluate-histology/route.ts` | raw fetch | Grades free-text observations; **has a `NEXT_PUBLIC_GEMINI_API_KEY` fallback that should be removed** |
| Colony counting (**orphaned**) | `src/app/api/scan-colonies/route.ts` | raw fetch | No web caller since 2026-09-16; old APKs only. `GEMINI_MODEL` env override |
| Chat UI | `src/app/(site)/ai-guide/page.tsx` (server, metadata) → `src/components/ai-guide/AIGuideClient.tsx` | — | Study modes, saved threads, streaming, stop/regenerate/copy |
| Chat UI internals | `src/components/ai-guide/{Markdown,useChatStream,useThreads}.tsx/.ts`, `ai-guide.css` | — | Markdown styling is bespoke — `prose*` generates nothing here (MEMORY gotcha 127) |
| Chat pure layer | `src/lib/ai-guide/{pure,modes,prompt,resources,types}.ts` | — | Tested by `scripts/ai-guide.test.mts` (34) |
| Prescription UI | `src/app/(site)/prescription-reader/page.tsx` | — | |

---

## Community (Reddit-shaped)

Rebuilt 2026-09-20; replaced the flat Q&A. Schema is **not** applied automatically —
`supabase/migrations/20260920_community.sql` must be run in the Supabase SQL editor.

| Piece | File |
| --- | --- |
| Schema + RLS + seed + backfill | `supabase/migrations/20260920_community.sql` |
| Feed page | `src/app/(site)/community/page.tsx` → `src/components/community/pages/CommunityHome.tsx` |
| Space | `src/app/(site)/community/s/[slug]/page.tsx` → `pages/SpaceView.tsx` |
| Post + thread | `src/app/(site)/community/post/[id]/page.tsx` → `pages/PostView.tsx` |
| Composer | `src/app/(site)/community/submit/page.tsx` → `pages/Submit.tsx` |
| Spaces index | `src/app/(site)/community/spaces/page.tsx` → `pages/SpacesIndex.tsx` |
| Saved | `src/app/(site)/community/saved/page.tsx` → `pages/SavedView.tsx` |
| Legacy redirects | `community/ask/`, `community/question/[id]/`, `.../answer/` (resolve via `legacy_question_id`) |
| Shell / rails | `src/components/community/CommunityShell.tsx` |
| Feed list | `src/components/community/Feed.tsx`, `PostCard.tsx` |
| Nested comments | `src/components/community/CommentThread.tsx` |
| Vote rail | `src/components/community/VoteControl.tsx` |
| Save / share / report / menu | `src/components/community/PostActions.tsx` |
| Icons, avatar, markdown, time | `src/components/community/kit.tsx` |
| Vote hook (server-authoritative) | `src/hooks/useCommunityVote.ts` |
| Pure logic (tested) | `src/lib/community/pure.ts` |
| Server helpers (`ensureMember`) | `src/lib/community/server.ts` |
| Types / limits | `src/lib/community/types.ts`, `constants.ts` |
| Feed + create API | `src/app/api/community/posts/route.ts` |
| Post read/edit/delete | `src/app/api/community/posts/[id]/route.ts` |
| Comments | `src/app/api/community/posts/[id]/comments/route.ts`, `comments/[id]/route.ts` |
| Vote | `src/app/api/community/vote/route.ts` (calls the `community_vote` RPC) |
| Save / accept answer | `posts/[id]/save/route.ts`, `posts/[id]/accept/route.ts` |
| Spaces / membership | `spaces/route.ts`, `membership/route.ts` |
| Report / me | `report/route.ts`, `me/route.ts` |
| Tests | `scripts/community.test.mts` (17) |
| Authorization | **RLS-enforced (Model B)** — anon/user client only. Policies ARE in the repo, in the migration |
| Tables | `community_members`, `_spaces`, `_posts`, `_comments`, `_votes`, `_saves`, `_memberships`, `_reports` |

### Legacy Q&A (data kept, UI gone)

| Piece | File |
| --- | --- |
| Questions API | `src/app/api/qa/questions/route.ts`, `questions/[id]/route.ts` |
| Answers / votes API | `src/app/api/qa/answers/route.ts`, `votes/route.ts` |
| Tables | `questions`, `answers`, `votes`, `profiles` — **untouched**, copied into the new tables |
| Status | No UI calls these any more. Kept so the backfill is reversible; delete once the community is proven in production |

---

## Search, drugs & misc

| Piece | File |
| --- | --- |
| Drug search API (Mongo `pharmacopedia`, 3 collections as one set) | `src/app/api/search/route.ts` (limiter `drugSearchLimiter` in `src/lib/rateLimit.ts`) |
| Encyclopedia `/encyclopedia` | `src/app/(site)/encyclopedia/page.tsx` (server: metadata, URL params, streamed figures) → `src/components/encyclopedia/` — `EncyclopediaClient.tsx` (always-present search bar + result ledger + URL state), `Monograph.tsx` (the **tabbed** drug card: masthead, at-a-glance, eight sections), `StructurePlate.tsx` (2D ⇄ 3D switch, lazy-loads the 3D), `Structure3D.tsx` (conformer from SMILES + the lab's `Viewer3D` — the **only** consumer of OpenChemLib/3Dmol outside `molecular-lab/`, §6 rule 18), `prose.tsx` (DrugBank text cleaner), `useDrugSearch.ts`, `EncyclopediaFigures.tsx` (server, daily-cached counts), `types.ts`, `encyclopedia.css` |
| Autocomplete | `src/components/AutocompleteSearch.tsx` (generic; callers use `/api/drugs/finder/suggest`, `/api/drugs/adverse-effects/suggest`) — `/api/autocomplete` removed 2026-11-30 (orphaned) |
| Drug finder UI | `src/app/(site)/drug-finder/page.tsx` (self-contained — it does **not** use `DrugSearch`/`DrugCard`, which only `/clinical/encyclopedia` imports) |
| Contact form → Resend | `src/app/api/contact/route.ts`, `src/app/contact/page.tsx`, `src/components/Home/ContactForm/` |
| Blog (MDX) | `markdown/blog/*.mdx`, `src/components/SharedComponent/Blog/` |
| **Landing page (`/`)** | `src/components/Home/landing/` — `LandingPage.tsx` composes it, `useIndexMotion.ts` holds every GSAP tween, `landing.css` the scoped `.pw-idx` styles, `data.ts` the copy, figures and chapters |
| Landing page sections | `src/components/Home/landing/{Hero,Specimen,IndexSection,Sections,Chrome,Btn}.tsx`; marker annotations `Marks.tsx`; scroll timeline bar `Player.tsx` |
| **Next home page — preview (`/home-preview`, noindexed)** | `src/components/Home/molecule-landing/` — `MoleculeLanding.tsx` (markup, reveal, badge, lazy boot), `flight.ts` (three.js paracetamol docking on each section's `.dock`), `molecule-landing.css` (`.pw-mol`), `molecule-data.ts` (GENERATED). Route `src/app/(site)/home-preview/page.tsx` (summarises 4 calculator subjects server-side). Assets: `public/images/home/` from `scripts/home/{render-apparatus.mjs,apparatus-harness.ts,capture-app-screens.mjs,build-home-molecule.mts}` |
| **Unused** home sections | `src/components/Home/{Hero,Features,Courses,Mentor,Companies,ContactForm}/` — replaced 2026-09-12, still on disk, rendered nowhere |
| Home page promo strip | `src/components/Home/tournament/` (`OfficialLaunchBanner`, still rendered) |
| **About / the team (`/about-us`)** | `src/app/(site)/about-us/` — `page.tsx` (server: hero, story, pillars, leadership `LeadCard`s, grouped team), `FlipCard.tsx` (client flip card), `_Plate.tsx` (monogram, or a `photo` if the roster ever sets one) |
| **Team roster (data)** | `src/lib/team.ts` — one `ROSTER` array; groups, monograms, gradient angles, ids and card descriptions (`ROLE_NOTE`) are derived. Was `src/app/api/team-members.tsx` (deleted 2026-09-16) |
| Static pages | `src/app/(site)/{careers,faqs,privacy,terms,pw}/page.tsx` (`/mentor` → `/contact` and `/documentation` → `/` are 308s since 2026-09-23) |
| Toast context (misfiled under api/) | `src/app/api/contex/ToasetContex.tsx` |
| Shared types | `src/types/*.ts` |

---

## Dead or orphaned code (do not build on)

| Path | Status |
| --- | --- |
| `src/app/api/calculators.tsx` | 419 lines, zero importers — superseded by `tool-index.ts` |
| `src/app/api/data.tsx`, `physiology-data.ts`, `biochemistry-data.ts` | Zero importers |
| `src/lib/courses/subjects/*-data.ts` (9 files) | Zero importers; incompatible `*_META`/`*Units` shape |
| `src/lib/courses/subjects/natural-toxins.ts` | Correct `SubjectMeta` shape, but not in the `SUBJECTS` array |
| `src/lib/models/Review.ts`, `src/lib/models/userProgress.ts` | Models with no route; progress moved to Supabase |
| `/api/reviews` in `PROTECTED_PATHS` | Route does not exist |
| `(tools)/osmolar-gap-calculator`, `(tools)/opioid-conversion-calculator` | Pages exist, linked from nowhere **on the web**; both ship on the Android app |
| `next-auth`, `next-cloudinary`, `next-mdx-remote` | Installed, zero importers |
| `npm run predeploy` / `deploy` | gh-pages scripts that cannot work (no static export) |

---

## Windows desktop app (Tauri 2)

Offline, calculators + reference library. A **third Next.js project root** wrapped in a Rust shell.
See `desktop/README.md`. Fully offline by requirement: no API, no auth, no cloud, no ad network.

| Piece | File |
| --- | --- |
| Tauri config (window 1400×900, min 1000×650, CSP, NSIS/MSI) | `src-tauri/tauri.conf.json` |
| Permissions (`core:default` only — no shell/fs/net/updater/dialog) | `src-tauri/capabilities/default.json` |
| Rust backend — 4 commands, no plugins, no networking crate | `src-tauri/src/lib.rs` (`store_load`, `store_save`, `store_path`, `export_save`) |
| Desktop Next config (`output: "export"`, `IS_MOBILE_APP=true`) | `desktop/next.config.mjs` |
| App frame (rail + one scrolling pane, external-link interception) | `desktop/app/_components/DesktopShell.tsx`, `desktop/app/globals.css` (`.pw-desk`) |
| Per-tool chrome — Save / PDF / Text / Print | `desktop/app/_components/ToolFrame.tsx`, `desktop/app/calculation-tools/layout.tsx` |
| Dashboard (figures counted, never typed) | `desktop/app/_components/Dashboard.tsx` |
| Calculator index, grouped by the shared registry's categories | `desktop/app/_components/CalculatorIndex.tsx`, `desktop/app/_data/catalog.ts` (re-exports `mobile/app/_data/tool-registry.ts`) |
| Searchable values library (212 rows, every row sourced) | `desktop/app/_components/ValuesLibrary.tsx`, `desktop/app/_data/values.ts` |
| Formula reference (40, each linked to its calculator) | `desktop/app/_components/FormulaLibrary.tsx`, `desktop/app/_data/formulas.ts` |
| Unit converter (kit's own factors) | `desktop/app/_components/UnitConverter.tsx`, `desktop/app/_data/units.ts` |
| Calculation history + export | `desktop/app/_components/HistoryView.tsx`, `desktop/app/_lib/{store,export}.ts` |
| Reads the calculation out of the rendered DOM | `desktop/app/_lib/snapshot.ts` (see MEMORY gotcha 150) |
| Tauri bridge (global `window.__TAURI__`, localStorage fallback) | `desktop/app/_lib/bridge.ts` |
| Route generator (re-exports the real tools) | `scripts/generate-desktop-routes.mjs` |
| Windows icons from the PharmaWallah mark (hand-rolled ICO) | `scripts/generate-desktop-icons.mjs` → `src-tauri/icons/` |
| Offline audit of the built bundle | `scripts/audit-desktop-offline.mjs` (`npm run desktop:audit`) |
| Generated, gitignored | `desktop/app/calculation-tools/<slug>/`, `desktop/app/_generated/`, `desktop/out/`, `src-tauri/target/` |
| Installer output | `src-tauri/target/release/bundle/nsis/*.exe`, `.../msi/*.msi` — **must be built on Windows** |
| Windows build CI (real `windows-latest` runner) | `.github/workflows/desktop-windows.yml` — the repo's **only** CI workflow |

## Android app (Capacitor)

Offline, calculators-only. A **second Next.js project root** — the main app cannot be statically
exported. See `.claude/skills/android-app-capacitor/SKILL.md`.

| Piece | File |
| --- | --- |
| Capacitor config (`webDir: mobile/out`) | `capacitor.config.ts` |
| Native iOS project (committed; bundle + generated config gitignored) | `ios/` |
| iOS icon + launch screen generator | `scripts/generate-ios-assets.mjs` → `ios/App/App/Assets.xcassets/` |
| iOS keyboard accessory bar / focus scroll | `mobile/app/_components/NativeShell.tsx` |
| Native share sheet for a lab record | `src/components/calculators/native-share.ts` (used by `LabActions`) |
| Source link that degrades offline in the apps | `src/components/calculators/SourceLink.tsx` |
| Native Android project | `android/` (committed; build output + copied assets gitignored) |
| Mobile Next config (`output: "export"`) | `mobile/next.config.mjs` |
| Mobile shell / tool app bar (star, Recent) | `mobile/app/layout.tsx`, `mobile/app/_components/MobileShell.tsx` (no bar on the home screen) |
| Home screen (hash views: home / `#browse` / `#saved` / `#cat/<id>`) | `mobile/app/_components/ToolHub.tsx`, `SpaceHero.tsx` (animated hero + search), `BottomNav.tsx`, `parts.tsx` (category icons/hues, `ToolRow`, `ToolChip`) |
| Recent / Saved (localStorage) | `mobile/app/_components/useLibrary.ts` |
| Assembled catalogue + search | `mobile/app/_data/catalogue.ts` (descriptions borrowed from `tool-index.ts`) |
| Ambient motion (`.pw-space`, `.pw-star`, `.pw-rise`…) | `mobile/app/globals.css` |
| Catalogue of every tool (names, categories) | `mobile/app/_data/tool-registry.ts` |
| Route generator (re-exports the real tools) | `scripts/generate-mobile-routes.mjs` |
| Generated, gitignored | `mobile/app/calculation-tools/<slug>/`, `mobile/app/_generated/`, `mobile/out/` |
| shadcn/ui components | **none of its own** — `@/*` → `../src/*`, so the app uses `src/components/ui/` and `src/components/calculators/` |
| Mobile design tokens | `mobile/app/globals.css` (`--primary` = brandBlue) |
| Release APK build | `scripts/build-apk.sh` (`npm run mobile:apk`) |
| Release signing | `android/app/build.gradle`, `android/keystore.properties` (gitignored) |
| Public download page | `src/app/(site)/download/{page,DownloadClient}.tsx` |
| Setup + commands | `mobile/README.md` |

## Marketing videos (2026-10-08)

**Not in this repo, by the owner's decision** — every push to `main` deploys the site. The ad kit, the
renderer, the music synth and the ads live at `/home/umar-hayat/personal/pharmawallah-marketing/video/`
(procedure in that folder's `README.md`; the skill is `.claude/skills/reel-ads/`). `/marketing/video/` is gitignored here as a guard.
The 60-second **brand film** (16:9, eight scene files, a three.js world, real site captures, an original score) is in `video/ad-10/`; its MP4 is also copied to the gitignored `public/videos/`.
The 5-second **logo reveal** (16:9, 60 fps, with and without a background) and the mark as vector (`mark.js`) are in `video/logo-reveal/`.
