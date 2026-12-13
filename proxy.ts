import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { DEMO_PATH, isDemoMode } from "@/lib/demo-mode";

/**
 * Runs before every page: keeps the login session fresh and sends people
 * to the right portal. (The database security rules are the real lock;
 * this just makes navigation tidy.)
 */
export async function proxy(request: NextRequest) {
  // No Supabase settings yet: send everyone to the interactive demo.
  if (isDemoMode()) {
    if (request.nextUrl.pathname.startsWith("/demo")) return NextResponse.next();
    const url = request.nextUrl.clone();
    url.pathname = DEMO_PATH;
    url.search = "";
    return NextResponse.redirect(url);
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  const path = request.nextUrl.pathname;
  const isProtected = path.startsWith("/admin") || path.startsWith("/coop");

  if (!userId && isProtected) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", path);
    return NextResponse.redirect(url);
  }

  if (path.startsWith("/demo")) return response;

  if (userId && (isProtected || path === "/" || path === "/login")) {
    const { data: profile } = await supabase.from("profiles").select("role").eq("id", userId).maybeSingle();
    const home = profile?.role === "asalvest_admin" ? "/admin" : "/coop";
    if (path === "/" || path === "/login") return redirectKeepingCookies(request, response, home);
    if (path.startsWith("/admin") && profile?.role !== "asalvest_admin") return redirectKeepingCookies(request, response, "/coop");
    if (path.startsWith("/coop") && profile?.role === "asalvest_admin") return redirectKeepingCookies(request, response, "/admin");
  }

  return response;
}

function redirectKeepingCookies(request: NextRequest, from: NextResponse, pathname: string) {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  url.search = "";
  const res = NextResponse.redirect(url);
  from.cookies.getAll().forEach((c) => res.cookies.set(c));
  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
