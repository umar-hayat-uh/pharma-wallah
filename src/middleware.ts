import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { LEGACY_CALCULATOR_SLUGS } from '@/lib/legacy-slugs';
import { needsConsent, CONSENT_REGION_COOKIE } from '@/lib/consent';
import { isConfigured, UNAVAILABLE_MESSAGE } from '@/lib/services';

/**
 * FIX: the original list included '/leaderboard', which redirected every
 * anonymous spectator to /signin — a public science fair leaderboard
 * cannot require login. Only truly admin/user-account routes stay gated.
 * Tournament play/games pages are intentionally public: participants use
 * an entry code, not an account.
 */
const PROTECTED_PATHS = [
  '/dashboard',
  '/api/progress',
  '/admin',
  '/api/reviews',
];

export async function middleware(request: NextRequest) {
  /* ── Renamed calculator URLs (2026-10-13) ─────────────────────────────
     Exact, case-sensitive match, answered with a 301 before anything else
     runs. See src/lib/legacy-slugs.ts for why this is not in next.config. */
  const calc = request.nextUrl.pathname.match(/^\/calculation-tools\/([^/]+)\/?$/);
  const renamed = calc && LEGACY_CALCULATOR_SLUGS[calc[1]];
  if (renamed) {
    const url = request.nextUrl.clone();
    url.pathname = `/calculation-tools/${renamed}`;
    return NextResponse.redirect(url, 301);
  }

  /* ── Hostname-based subdomain detection ─────────────────────────── */
  const host = request.headers.get('host') || request.headers.get('x-forwarded-host') || '';
  const isClinical = host.startsWith('clinical.');

  /*
   * Nothing is forwarded to the pages any more (2026-11-30, performance
   * Phase 4). The root layout used to read `x-pathname`, `x-subdomain` and
   * `x-consent-region` from the request, and that made every page render per
   * request. Now:
   *   - metadata is declared per route at build time (src/lib/route-metadata.ts);
   *   - the clinical subdomain's home is a REWRITE to the static /clinical page,
   *     and its other pages pick their chrome in the browser (AppShell);
   *   - the ad-consent region travels as a cookie the browser reads.
   */
  let response = isClinical && request.nextUrl.pathname === '/'
    ? NextResponse.rewrite(new URL('/clinical', request.url))
    : NextResponse.next();
  if (isClinical) response.headers.set('x-subdomain', 'clinical');

  // Ad-consent region (src/lib/consent.ts). `request.geo` is filled by the host,
  // not the visitor: Netlify's Next.js adapter copies its own edge geolocation
  // into it (verified in @netlify/plugin-nextjs 5.16.9,
  // edge-runtime/lib/next-request.ts), and Vercel fills it too. Netlify never
  // sends `x-vercel-ip-country`, so before 2026-11-30 the banner silently never
  // showed there; the header stays as the Vercel fallback. Set on every page
  // response so the inline loader script sees it on the first view; cleared for
  // everyone else, so a visitor who travels is not prompted forever.
  const country = request.geo?.country ?? request.headers.get('x-vercel-ip-country');
  if (needsConsent(country)) {
    response.cookies.set(CONSENT_REGION_COOKIE, '1', { path: '/', sameSite: 'lax', maxAge: 60 * 60 * 24 });
  } else if (request.cookies.has(CONSENT_REGION_COOKIE)) {
    response.cookies.set(CONSENT_REGION_COOKIE, '', { path: '/', maxAge: 0 });
  }
  /* ── End subdomain detection ────────────────────────────────────── */

  /*
   * No Supabase keys on this deployment (2026-11-04): nobody can be signed in,
   * so skip the client entirely — creating it without a URL throws, and this
   * runs on every request. Account pages go to /signin, which reports that
   * sign-in is unavailable at the moment; account APIs answer the same 503 as
   * every other unconfigured feature (src/lib/service-gate.ts).
   */
  if (!isConfigured('supabase')) {
    const pathname = request.nextUrl.pathname;
    if (PROTECTED_PATHS.some((path) => pathname.startsWith(path))) {
      if (pathname.startsWith('/api/')) {
        return NextResponse.json({ error: UNAVAILABLE_MESSAGE }, { status: 503 });
      }
      const redirectUrl = new URL('/signin', request.url);
      redirectUrl.searchParams.set('redirect', pathname);
      return NextResponse.redirect(redirectUrl);
    }
    return response;
  }

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          const responseCookie = response.cookies.get(name);
          if (responseCookie) return responseCookie.value;
          return request.cookies.get(name)?.value;
        },
        set(name: string, value: string, options: any) {
          response.cookies.set({
            name,
            value,
            ...options,
            path: '/',
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
          });
        },
        remove(name: string, options: any) {
          response.cookies.set({
            name,
            value: '',
            ...options,
            path: '/',
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            maxAge: 0,
          });
        },
      },
    }
  );

  /*
   * A signed-in student who opens the student landing page (`/`) goes straight
   * to their dashboard — the landing page is a pitch they no longer need.
   *
   * This keeps the "only call Supabase when it matters" rule below: the
   * network `getUser()` runs only when a Supabase auth cookie is present, so
   * anonymous visitors and crawlers (no cookie) pay nothing. The clinical
   * subdomain's `/` is a different product and is left alone. Any auth error
   * fails open — the visitor simply sees the landing page.
   */
  if (!isClinical && request.nextUrl.pathname === '/' && hasSupabaseAuthCookie(request)) {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const redirect = NextResponse.redirect(new URL('/dashboard', request.url));
        // Carry any refreshed session cookies across the redirect.
        response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
        return redirect;
      }
    } catch (err) {
      console.error('Middleware landing redirect check failed:', err);
    }
  }

  try {
    const pathname = request.nextUrl.pathname;
    const isProtected = PROTECTED_PATHS.some(path => pathname.startsWith(path));

    // Only bother calling Supabase auth at all if the path is protected —
    // saves a network round trip on every public tournament page request.
    if (isProtected) {
      const { data: { user }, error } = await supabase.auth.getUser();
      if (error || !user) {
        const redirectUrl = new URL('/signin', request.url);
        redirectUrl.searchParams.set('redirect', pathname);
        return NextResponse.redirect(redirectUrl);
      }
    }
  } catch (err) {
    console.error('Middleware auth error:', err);
    const redirectUrl = new URL('/signin', request.url);
    redirectUrl.searchParams.set('redirect', request.nextUrl.pathname);
    return NextResponse.redirect(redirectUrl);
  }

  return response;
}

/** @supabase/ssr stores the session as `sb-<project-ref>-auth-token`, chunked as `.0`, `.1`… when large. */
function hasSupabaseAuthCookie(request: NextRequest) {
  return request.cookies.getAll().some((c) => c.name.startsWith('sb-') && c.name.includes('-auth-token'));
}

/*
 * Where middleware runs (narrowed 2026-11-30, performance phase 1). On Netlify
 * this matcher becomes the edge function's path pattern (@netlify/plugin-nextjs
 * registers it as `pattern`), so a request it does not match never invokes the
 * edge function at all. Before, it ran on every 3D model, video, the APK,
 * robots.txt, sitemap.xml and every API call — none of which use anything it does.
 *
 *  1. The account APIs in PROTECTED_PATHS. Their routes also authenticate
 *     themselves (getUser → 401), so this is defence in depth, kept as it was.
 *  2. Every page (legacy calculator 301s, the clinical-home rewrite, the
 *     consent-region cookie, session refresh, the dashboard redirect) — not
 *     other API routes, which use none of that and do their own auth and rate
 *     limiting — and not files
 *     served from public/ or _next. Next matches these case-sensitively, so
 *     upper-case photo extensions (a camera's `.JPG`) are listed as well.
 */
export const config = {
  matcher: [
    '/api/progress/:path*',
    '/api/reviews/:path*',
    '/((?!api/|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpe?g|gif|webp|avif|ico|bmp|glb|gltf|bin|hdr|ktx2|mp4|webm|mov|mp3|wav|ogg|woff2?|ttf|otf|apk|exe|zip|pdf|txt|xml|json|js|mjs|css|map|webmanifest|SVG|PNG|JPE?G|GIF|WEBP|AVIF)$).*)',
  ],
};