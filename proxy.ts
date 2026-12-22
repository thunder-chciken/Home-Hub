import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Runs before every request.
 *
 * Two jobs, and deliberately only two:
 *
 *   1. Refresh the Supabase session. Server components cannot write cookies, so
 *      without this the access token would expire mid-session and a signed-in
 *      user would be quietly logged out.
 *   2. An *optimistic* redirect away from `/dashboard` for anyone with no
 *      session at all.
 *
 * The second is a convenience, not a security boundary. Proxy runs on every
 * request including prefetches, so it must not hit the database. The real
 * checks live in `lib/auth/session.ts` next to the data, backed by row-level
 * security — see `docs/AUTHORIZATION_MATRIX.md`. If this file were deleted
 * tomorrow, no private data would become reachable.
 *
 * Renamed from `middleware.ts`: Next.js 16 deprecated that convention.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  // With no project configured the app still runs; there is simply no session
  // to refresh and nothing to protect.
  if (!url || !key) return response;

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  // `getUser()` rather than `getSession()`: it revalidates the token with the
  // auth server instead of trusting whatever the cookie claims. This call is
  // also what triggers the refresh, so it must not be removed as "unused".
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;

  if (!user && path.startsWith("/dashboard")) {
    const signIn = new URL("/sign-in", request.url);
    // Come back here after signing in. Only a same-origin path is ever put in
    // this parameter, and `lib/auth/redirects.ts` re-validates it on the way
    // back out — an open redirect is a phishing primitive.
    signIn.searchParams.set("next", path);
    return NextResponse.redirect(signIn);
  }

  if (user && path === "/sign-in") {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return response;
}

export const config = {
  /**
   * Everything except static assets and image optimisation. Auth cookies need
   * refreshing on ordinary page loads, so this deliberately runs broadly.
   *
   * `/api/track` and `/api/listing-track` are left out: it is a cookieless analytics beacon fired on
   * every sponsored-listing view, and refreshing a session there would cost an
   * auth round trip per beacon and could set a cookie on its response.
   */
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|api/track$|api/listing-track$|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
