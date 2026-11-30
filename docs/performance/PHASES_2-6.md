# Performance Phases 2–6 — results, decisions, deployment notes

**Date:** 2026-11-30 · **Branch:** `performance/phase-1-optimization` (shared with Phase 1, uncommitted) ·
**Session:** `pharma-wallah-b1`. Phase 1 (middleware matcher, API CDN caching, Gemini limits, lazy PDF libraries,
Vercel analytics removal) was done in the same tree by session `pharma-wallah-76` and is described in
`CLAUDE.md` §8; it is credited separately below wherever a number mixes the two.

Nothing was deployed, pushed or committed. No database migration was run. Every production read during
verification was an anonymous read of public data (the AMR surveillance table).

---

## 1. Headline results

| Metric | Before (HEAD `31664a2`) | After | How measured |
| --- | --- | --- | --- |
| Prerendered HTML pages | **0** (229 page routes all per-request) | **307** (216 static ○, 9 SSG ●, 82 dynamic ƒ incl. API) | `next build`, clean, no env; `find .next/server/app -name '*.html'` |
| SEO head of every route | — | **identical** on all 319 URLs × 2 hosts (title, description, canonical, robots, OG, AdSense meta, JSON-LD count) | snapshot diff, §7 |
| First-load JS, 37 chart calculators | median **289 kB**, max 310 | median **176 kB**, max 192 | build output (gzip) |
| First-load JS, home | 224 kB | 179 kB (mostly Phase 1) | build output |
| Main CSS | 273,351 B | 258,202 B (−5.5 %) | `.next/static/css` |
| Physical Pharmacy subject page images | **32.4 MB** of originals (load event never fired in 60 s on slow 4G) | **0.38 MB** of thumbnails; load 4.7 s | file sizes; CDP lab run |
| Kidney spotting lesson | 3,825 KB transferred, 3,056 KB images, load 19.4 s | 1,651 KB, 897 KB images, load 7.0 s | CDP lab run |
| Home LCP, low-end phone (deviceMemory 2) | 6.42 s | **1.82 s** | CDP lab run |
| AMR explorer requests | 9 on load, 8 per filter change, 8 per page change | 3, 2, 1 | code + browser (dev) |
| Progress batch DB round trips | ~4 per event, sequential (25 events ≈ 100) | 4 sequential stages whatever the size | unit test + equivalence test |
| Build | 3:31, 3.35 GB peak RSS | 4:13–5:15, 3.75–3.82 GB | `/usr/bin/time -v`, 3 clean builds |

Build time and memory went **up**: the build now renders 307 pages once, instead of every visitor's request
rendering them. That is the intended trade. The peer's Phase 1 baseline of the same commit was 4:23 / 3.1 GB on
a different run — this machine is shared, so treat build timings as ±1 min.

---

## 2. Phase 2 — frontend and assets

### Images (`scripts/optimize-images.mjs`)
`images.unoptimized` is on, so nothing resized images — not Next, not Netlify (the old config comment claimed
Netlify's image CDN did; it does not when `unoptimized` is set). The course "preview" infographics were
2752×1536 **PNGs named `.jpg`**, 3–6.5 MB each, and the subject page drew them as 144-px card thumbnails.

- Previews: `<name>.webp` (≤1920 px, q80) + `<name>.thumb.webp` (800 px, q72) beside each original.
  83 sources → 140 outputs, 15.5 MB. Code uses `previewSrc()` / `previewThumb()` (`src/lib/courses/preview-image.ts`).
- Spotting slides over 300 KB or 1600 px: `<name>.webp` (≤1600 px, q82 — higher, because identification is the
  point). 48 slides, 30.2 MB → 12.6 MB; 65 references in 27 files switched. Every output is smaller than its
  source (least gain 544 → 493 KB). Detail compared at the same scale: indistinguishable.
- Originals are **kept** (they are the script's inputs). Deleting the 177 MB of unreferenced preview originals
  would shrink the repo and every deploy upload — owner's call (§10).
- `scripts/preview-images.test.mts` fails if any referenced output is missing.

### JavaScript
- **Recharts lazy on every calculator** (`src/components/calculators/lazy-recharts.tsx`): 38 files converted
  mechanically — the chart becomes a render function receiving the module, the static import goes. The chart box
  already had its height, so the late chart shifts nothing (CLS 0 measured on three tools).
- Dead code: 49 files / 4,660 lines removed (reachability from every Next entry point of web, mobile and desktop;
  list in §6). The unregistered course subjects were kept (roadmap).

### Homepage
The hero was hidden until hydration, then a ~1.75 s 3-2-1 leader and a ~1.25 s entrance played. Low-end phones
(`deviceMemory ≤ 4`), Save-Data and 2G/3G now get the page's existing reduced-motion path, decided by a tiny
inline script **before first paint** (`isLiteDevice` in `useIndexMotion.ts`). Capable devices are unchanged.

### Link prefetching
With static pages, Next prefetches a visible link's whole page payload and its JavaScript (measured: 9 requests,
129 KB of RSC data on a phone opening `/about-us`). Header, mega menu, logo and footer links now use
`prefetch={false}` (desktop still prefetches on hover): 4 requests / 65 KB remain, from links in page bodies.

### Not done in Phase 2 (deliberately)
- 3D models (40 GLBs, 8.8 MB) have no mesh compression; one ~200 KB model per lesson. Meshopt would need a new
  CLI tool and a decoder; low value now.
- AMR charts still import recharts statically (charts are that page's content).
- Tailwind CSS is one global stylesheet by design (v3); not split.

---

## 3. Phase 3 — backend, database, API

| Change | File | Effect |
| --- | --- | --- |
| Progress events applied in bulk | `src/lib/progress-server.ts`, `api/progress/batch` | Fixed 4 stages instead of ~4 sequential round trips per event. Same per-event success/failure contract; 300 random batches gave identical results and final table state vs the old code. |
| Progress cache write awaited | `api/progress/route.ts` | A fire-and-forget Upstash write can be cut off when the function freezes → every dashboard load re-read Postgres. |
| Comments: one query per page | `api/comments/route.ts` | `countDocuments` + `find` → `find(limit+1)`. Page clamped, `unitId` ≤ 200 chars, comment ≤ 2,000 chars, shared Upstash limiter (in-memory one kept as backstop). |
| Comments load on approach | `components/course/Comments.tsx` | The thread is fetched when the reader is within 600 px of it, not on every lesson view (measured: 0 requests before scrolling, 1 after). |
| AMR `view=dashboard` | `api/clinical/amr/route.ts`, `AMRExplorer.tsx` | Seven views in one invocation and one CDN entry, computed by the very same code (in-process self-call): 56/56 sections byte-identical to the stand-alone views across 8 filter sets. Page changes now refetch only `records`. |
| AMR `q` sanitised | same | `q` was interpolated into a PostgREST `.or()` filter string; commas/parentheses could add clauses. |
| Rate-limit analytics opt-in | `rateLimit.ts`, `tournament-redis.ts`, `api/chat` | 15 limiters: analytics only with `UPSTASH_RATELIMIT_ANALYTICS=1`. Fewer billed Redis commands per check (not measured — needs the Upstash console). |
| Home podium without Redis | `battle-royale/leaderboard.ts`, `HomeBattleSection.tsx` | Upstash's no-store fetch would make the prerendered home dynamic; Postgres read in a 30 s `unstable_cache`. |
| `/api/autocomplete` removed | — | Orphaned (no caller anywhere), anonymous, un-rate-limited full Mongo scan. |

**Proposed, NOT executed (need approval / dashboard access):**
- MongoDB index `comments: { unitId: 1, createdAt: -1 }` (the query sorts by `createdAt`; the schema has only
  `unitId`). Adding it to the mongoose schema would create it on production at the next connection.
- AMR aggregation in Postgres: a SQL function per view (`GROUP BY` + `avg(resistant_percent)`) instead of reading
  every matching row into the function. Also: every unpaged `select` here is capped at PostgREST's default
  max-rows (1,000 on Supabase) — if `amr_surveillance` ever exceeds that, the aggregates are silently computed on
  a truncated set. Not measured (row count needs DB access).
- Encyclopedia search does an unanchored regex scan across 12,673 documents; an Atlas Search index would make it
  indexed. The response is already CDN-cached for a day.

---

## 4. Phase 4 — static rendering and hosting

**Why every page was dynamic:** the root layout read `headers()` (path, subdomain, consent region) and
`cookies()` (consent). One request read in a shared layout makes every route below it render per request.

**What replaced each read (owner chose each option, 2026-11-30):**
1. *Per-page metadata* — `routeMetadata(path)` in a **generated** `layout.tsx` beside every page
   (`scripts/generate-route-metadata.mjs`). Pages are client components and cannot export metadata, and a layout
   cannot see its child without the request, so one tiny server module per route is the minimum; it is generated,
   and `scripts/route-metadata.test.mts` fails when one is missing or stale. Calculators get a tool layout
   rendering `ToolFrame` (`calculation-tools/tool-frame.tsx`, formerly `(tools)/layout.tsx`).
2. *Clinical subdomain* — middleware **rewrites** `clinical.…/` to the static `/clinical`; other pages on that host
   swap to the clinical navbar in the browser (`AppShell`), no URL changes.
3. *Ad consent* — middleware sets a readable `pw_consent_region=1` cookie for EEA/UK/CH visitors (cleared for
   others); an inline script adds the AdSense loader after `load` unless that cookie is set without consent;
   `ConsentGate` shows the banner. Tested in a VM (`scripts/consent.test.mts`) and in Chrome.

**Still dynamic, correctly:** community (DB per request), Battle Royale admin (auth) and leaderboards,
`/leaderboard`, `/encyclopedia` and two osteology pages (server `searchParams`), `/tournament/play/[game]`,
API routes, middleware. MCQ bank pages are now prerendered (`generateStaticParams` from the MCQ registry).
The home page is ISR (`revalidate = 300`).

**Subdomains:** `www` serves everything; `clinical.` = same deployment, `/` rewritten, chrome swapped
client-side, every page canonical to www (unchanged). Apex → www is a 308 at the host (unchanged).
`academia.pharmawallah.com` is not handled anywhere in the code; per `docs/TECHNICAL_SEO_AUDIT.md` it points at
the same deployment and serves a full duplicate of the site (every page canonicalises to www, so it is a crawl-budget
and bandwidth duplicate, not an SEO error). **Proposal:** a host-level 301 to www, as `HUMAN_TODO.md` already asks
(Netlify → Domain management). A middleware redirect would also work (one `host.startsWith('academia.')` check); not
done, because it changes routing for a host the owner manages at the DNS/host level.

---

## 5. Phase 5 — dependencies and dead code

**Removed (29), each verified by an import-graph walk from every web/mobile/desktop entry point, a grep of scripts
and config, and a clean `next build` + `tsc` + all tests afterwards:**
`@iconify/icons-ion`, `@iconify/react`, `@tailwindplus/elements`, `@vercel/analytics`, `@vercel/speed-insights`,
`aos`, `axios`, `canvas`, `canvas-confetti`, `date-fns`, `gray-matter`, `next-auth`, `next-cloudinary`,
`next-mdx-remote`, `react-slick`, `remark`, `remark-html`, `remark-toc`, `slick-carousel`, `unist-util-visit`,
`use-image`; dev: `@types/aos`, `@types/canvas-confetti`, `@types/react-slick`, `@types/recharts` (recharts 3 ships
its own), `dotenv`, `gh-pages` (+ the stale `predeploy`/`deploy` scripts), `ts-node`, `tsx`. Lockfile: −1,911 lines.

`canvas` needed care: konva's Node entry `require`s it, so the server build failed without it; it is now aliased to
`false` for the server build (`next.config.mjs`) — konva only runs in the browser (`ssr: false`).

**Kept, though no direct import:** Capacitor platforms/CLI, `@tauri-apps/cli`, `react-dom`, Tailwind/PostCSS,
TypeScript and the `@types` of used libraries, `konva` (react-konva's peer), `ai` (prescription reader), `lodash`.

**Lockfile vs node_modules:** `package.json` and `pnpm-lock.yaml` agreed; `node_modules` was 34 packages older
(commit `1dc4246` bumped the lock without reinstalling), so local checks ran older code than Netlify. Fixed with
the owner-approved `pnpm install --frozen-lockfile` (no version changed in package.json or the lock), then
`cap sync android` / `cap sync ios` to repoint the native projects at the new `.pnpm` paths.

**Dead code removed (49 files):** the old Home sections (Hero, Companies, Courses, Features, ContactForm, Mentor,
tournament banner), LaunchPopup, Blog, Volunteer, UnderConstructionBanner, Breadcrumbs, Common loaders,
ScrollTable, Metadata, MCQCard, ThemeToggler and two header link components, a stale copy of `progress-server`,
`Usecachedfetch`, the unused API data modules (`calculators.tsx`, `data.tsx`, `physiology-data.ts`,
`biochemistry-data.ts`, `contex/ToasetContex.tsx`), the markdown pipelines (`src/utils/markdown*.ts`,
`src/lib/markdown.ts`), `src/actions/lesson.ts`, `DailyMedSearch`, `drug-drug-interactions.ts`, the `Review` and
`userProgress` mongoose models, unused types/utils, and the orphaned `/api/autocomplete` route.
All recoverable from git (`31664a2`).

---

## 6. Phase 6 — verification (what was actually run)

- `npx tsc --noEmit`: **0 errors**.
- `node --test scripts/*.test.mts`: **479 pass, 0 fail, 23 suites** (4 new: progress-batch 8, consent 6,
  route-metadata 3, preview-images 6).
- `next build` (isolated copy, clean, **no env**, as on Netlify): exit 0, 307 HTML.
- **SEO head diff**: all 319 URLs (every static route + sitemap + sampled dynamic routes) on www and on the
  clinical host — identical on every key listed in §1. It caught three real regressions during the work (pages
  losing canonicals, `noindex` leaking from a hub onto its lessons, an admin canonical) — all fixed.
- **Headless Chrome (CDP), production build**: home full vs lite; consent outside/inside region + Accept; clinical
  host home + navbar swap (React #418 found and fixed); comments lazy; charts render with CLS 0; subject page
  thumbnails; 20 pages × 360 and 390 px: **0 overflow, 0 console errors**.
- Middleware coverage (peer's script): public files 0/498, API routes 2/68 — unchanged from Phase 1; legacy
  calculator 301s, `/api/progress` gating, `/dashboard` → `/signin`, DE/PK consent cookie — checked with curl.
- Mobile: `npm run mobile:build` passes (108 entries, 0 ad strings); `cap sync android` + `ios`; **Android debug
  APK compiles** (106 tool pages inside). Desktop: `desktop:build` + `desktop:audit` pass.
- Lab performance (390 px, touch, 4× CPU, 150 ms / 1.6 Mbps, median of 3, local `next start`):

| Page | LCP before → after | Transfer before → after | Notes |
| --- | --- | --- | --- |
| `/` capable device | 6.42 → 5.77 s | 984 → 1,019 KB | full motion by design |
| `/` low-end device | 6.42 → **1.82 s** | — | lite path |
| calibration calculator | 1.55 → 1.50 s | 1,040 → 836 KB | script 756 → 563 KB |
| ke calculator | 1.58 → 1.54 s | 1,014 → 969 KB | |
| `/courses/physical-pharmacy` | 1.59 → 1.47 s | load 60 s (timed out) → 4.7 s | images 32 MB → 310 KB |
| kidney lesson | 6.45 → 5.75 s | 3,825 → 1,651 KB | images 3,056 → 897 KB |
| `/about-us` | 1.61 → 1.43 s | 889 → 949 KB | body-link prefetches |

CLS is 0 on every measured page after. **TBT is not reported as an improvement**: on this shared machine the same
build gave 580 ms and 1,445 ms on consecutive runs. TTFB is local (~150 ms) and says nothing about the CDN.

**NOT verified:** a Netlify deploy; real phones/Safari; production CDN behaviour of the prerendered pages; the AMR
explorer and comments against a production build with keys (verified in `next dev` with keys, read-only);
Upstash command savings; the iOS app compile (needs macOS — the CI workflow covers it); the Tauri/Rust half.

---

## 7. Security findings

Fixed: AMR filter-string injection; unbounded comment length and in-memory-only comment limiter; orphaned
`/api/autocomplete`. Checked: no service-role client in client code; no personalised response marked public
(`publicCache` only on public data; progress responses stay private); consent region cookie carries no secret.
**Process incident:** one isolated build copy briefly contained `.env` (rsync did not exclude it), so that one
build read production Redis/Supabase read-only. The copy was deleted; every later copy excludes `.env*`.

**Dependency audit (`pnpm audit --prod`): 30 advisories, all in `next` 14.2.35 (and its bundled postcss); every fix
needs Next ≥ 15.5 — a major upgrade, not done.** Most do not apply here: the image-optimizer RCEs (images are
unoptimized; on Netlify `/_next/image` is Netlify's CDN), the Windows RCE, the Server Actions ones (the app has
none), rewrites SSRF (the only rewrite has a fixed destination). The Server Components DoS advisories do apply —
plan the Next 15 upgrade.

---

## 8. Compatibility notes

- `@capacitor/ios` is pinned at exactly 8.5.2 while core is 8.6.0; `cap sync ios` warns. Aligning means changing a
  pinned version — owner decision.
- Every new page must get a metadata layout: run `node scripts/generate-route-metadata.mjs` (the test fails
  otherwise). New large images: run `node scripts/optimize-images.mjs`.
- A calculator must not `import … from "recharts"`; use `ChartPanel`'s render function or `WithRecharts`.
- Do not add `headers()`/`cookies()` to any layout — it silently makes every page below it dynamic again.

---

## 9. Recommended Netlify settings

- Keep the build env empty (the build needs no keys); secrets scoped to Functions only.
- The `○` pages are served from Netlify's CDN with `s-maxage=31536000, stale-while-revalidate` set by Next; a
  deploy invalidates them. No Netlify config change is needed for that.
- Optional: set `UPSTASH_RATELIMIT_ANALYTICS=1` only if you want Upstash's limiter charts.

## 10. Deployment checklist (owner)

1. Review and commit (Phase 1 and Phases 2–6 separately if you want them reviewable apart).
2. Push → Netlify build. In the deploy log, expect `○` for the calculators, lessons, guides and policy pages.
3. After deploy: open `/`, a calculator, a lesson, `/clinical/amr`, `clinical.pharmawallah.com/`; view source of a
   lesson — the HTML should arrive with content and `x-nextjs-cache`/Netlify cache headers.
4. From an EEA IP (or VPN): the consent banner appears; no `adsbygoogle.js` request until Accept.
5. Watch Netlify function invocations for a day — page views should no longer invoke functions.
6. Later, owner decisions: delete unreferenced preview originals (177 MB); the Mongo index; AMR SQL functions;
   Next 15 upgrade; Capacitor iOS pin; rebuild and publish the APK (not done here).

## 11. Rollback

Nothing is committed. To roll back everything: discard the working-tree changes (owner action). To roll back one
part: static rendering = restore `src/app/layout.tsx`, `src/middleware.ts`, `src/components/AppShell.tsx`,
`src/app/(site)/calculation-tools/(tools)/layout.tsx` from `31664a2` and delete the generated `layout.tsx` files
(they all carry `@generated by scripts/generate-route-metadata.mjs`); lazy charts = revert the 38 calculator files;
dependencies = restore `package.json` + `pnpm-lock.yaml` and run `pnpm install --frozen-lockfile`.
