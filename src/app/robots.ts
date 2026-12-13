import { site } from "@/lib/seo";
export default function robots() {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/api/",
        "/admin",
        "/*/orders/",
        "/*/checkout",
        "/*/account",
        "/*/cart",
        "/*/wishlist",
        "/*?preview=",
      ],
    },
    sitemap: site + "/sitemap.xml",
  };
}
