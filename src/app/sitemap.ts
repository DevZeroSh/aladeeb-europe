import { site } from "@/lib/seo";
import { locales } from "@/lib/types";
import { transaction } from "@/modules/server/db";
export const dynamic = "force-dynamic";
export default function sitemap() {
  const paths = transaction(
    (s) => [
      "",
      "/shop",
      "/about",
      "/coffee",
      "/collections",
      "/wholesale",
      "/contact",
      "/faq",
      ...s.products
        .filter((p) => p.published !== false)
        .map((p) => "/product/" + p.slug),
      ...Object.keys(s.settings.pages || {}).map((k) => "/pages/" + k),
    ],
    false,
  );
  return locales.flatMap((l) =>
    paths.map((p) => ({ url: site + "/" + l + p })),
  );
}
