import { NextRequest, NextResponse } from "next/server";
import oldProducts from "../docs/redirects.json";
const redirects = new Map(
  Object.entries({
    ...oldProducts,
    "/wp/": "/en",
    "/wp/ar/home-page-2/": "/ar",
    "/wp/shop/": "/en/shop",
    "/wp/offers/": "/en/collections",
    "/wp/about-us/": "/en/about",
    "/wp/contact/": "/en/contact",
    "/wp/my-account/": "/en/account",
    "/wp/wishlist-page/": "/en/wishlist",
  }),
);
export function proxy(req: NextRequest) {
  if (
    req.nextUrl.pathname.startsWith("/wp/") ||
    req.nextUrl.pathname === "/wp"
  ) {
    const path = req.nextUrl.pathname.toLowerCase().replace(/\/?$/, "/");
    const target = redirects.get(path);
    if (target && ["GET", "HEAD"].includes(req.method))
      return NextResponse.redirect(new URL(target, req.url), 301);
  }
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const policy =
    "default-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'; script-src 'self' 'nonce-" +
    nonce +
    "' 'strict-dynamic' " +
    (process.env.NODE_ENV === "development" ? "'unsafe-eval'" : "") +
    "; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'" +
    (process.env.NODE_ENV === "development" ? " ws:" : "");
  const headers = new Headers(req.headers);
  headers.set("x-locale", req.nextUrl.pathname.split("/")[1]);
  headers.set("x-nonce", nonce);
  headers.set(
    "x-preview",
    req.nextUrl.searchParams.get("preview") === "1" ? "1" : "0",
  );
  headers.set("Content-Security-Policy", policy);
  const res = NextResponse.next({ request: { headers } });
  res.headers.set("Content-Security-Policy", policy);
  return res;
}
export const config = {
  matcher: [
    "/((?!api/|_next/|images/|products/|brand/|favicon.ico|robots.txt|sitemap.xml).*)",
  ],
};
