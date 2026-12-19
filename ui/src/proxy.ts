import { NextResponse, type NextRequest } from "next/server";

/**
 * Penjaga rute di server: halaman member & admin butuh cookie sesi.
 * (Validitas sesi dan role tetap dicek API; ini hanya agar tamu tidak
 * melihat kerangka halaman yang terkunci.)
 */
const PUBLIC_PATHS = ["/splash", "/login", "/signup", "/verify-email", "/forgot-password", "/reset-password", "/offline", "/guidelines"];
const SESSION_COOKIE = "chibi_rt";
/** Mode demo: sesi ada di browser (bukan cookie), jadi penjaga client-side yang bekerja. */
const DEMO_MODE = process.env.NEXT_PUBLIC_DEMO_MODE === "true";

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const hasSession = DEMO_MODE || request.cookies.has(SESSION_COOKIE);
  const isPublic = PUBLIC_PATHS.includes(pathname) || pathname.startsWith("/guidelines/");

  if (pathname === "/") {
    return NextResponse.redirect(new URL(hasSession ? "/home" : "/splash", request.url));
  }
  if (!isPublic && !hasSession) {
    const url = new URL("/login", request.url);
    url.searchParams.set("next", `${pathname}${search}`);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  // Lewati API, aset statis, dan file PWA.
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|icons|.*\\.(?:png|jpg|svg|webp|ico)$).*)"],
};
