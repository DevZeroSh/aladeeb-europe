import { ProductView } from "@/components/storefront/products";
import { notFound } from "next/navigation";
import { meta, Schema, site } from "@/lib/seo";
import { local, label } from "@/lib/catalog";
import { storefront } from "@/modules/server";
import type { Locale } from "@/lib/types";
type Props = { params: Promise<{ locale: Locale; slug: string }> };
async function get(slug: string) {
  const p = (await storefront()).products.find((i) => i.slug === slug);
  if (!p) notFound();
  return p;
}
export async function generateMetadata({ params }: Props) {
  const { slug, locale } = await params,
    p = await get(slug);
  return meta(
    locale,
    "/product/" + slug,
    p.seoTitle ||
      (local(p.names, locale) || p.name) +
        (p.weight ? " · " + p.weight + "g" : ""),
    p.seoDescription || local(p.descriptions, locale) || p.description,
    p.image,
  );
}
export default async function Product({ params }: Props) {
  const { slug, locale } = await params,
    p = await get(slug);
  const name = local(p.names, locale) || p.name;
  const url = site + "/" + locale + "/product/" + slug;
  return (
    <>
      <ProductView slug={slug} />
      <Schema
        data={{
          "@context": "https://schema.org",
          "@type": "Product",
          name,
          sku: p.sku,
          image: site + p.image,
          description: local(p.descriptions, locale) || p.description,
          brand: { "@type": "Brand", name: "Aladeeb" },
          offers: {
            "@type": "Offer",
            priceCurrency: "EUR",
            price: (p.price / 100).toFixed(2),
            url,
            availability:
              "https://schema.org/" + (p.stock ? "InStock" : "OutOfStock"),
          },
        }}
      />
      <Schema
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { name: label(locale, "home"), item: site + "/" + locale },
            {
              name: label(locale, "shop"),
              item: site + "/" + locale + "/shop",
            },
            { name, item: url },
          ].map((v, i) => ({ ...v, position: i + 1, "@type": "ListItem" })),
        }}
      />
    </>
  );
}
