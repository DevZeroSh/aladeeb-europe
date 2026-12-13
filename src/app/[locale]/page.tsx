import { Sections } from "@/components/storefront/home";
import { meta, Schema, site } from "@/lib/seo";
import { label } from "@/lib/catalog";
import type { Locale } from "@/lib/types";
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}) {
  const { locale } = await params;
  return meta(
    locale,
    "",
    label(locale, "home"),
    label(locale, "coffee") + " · Aladeeb Coffee Europe",
  );
}
export default function Home() {
  return (
    <>
      <Sections />
      <Schema
        data={{
          "@context": "https://schema.org",
          "@type": "Organization",
          name: "Aladeeb Coffee Europe",
          url: site,
          logo: site + "/brand/aladeeb.webp",
        }}
      />
    </>
  );
}
