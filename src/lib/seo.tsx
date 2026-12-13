import type { Metadata } from "next";
import { locales, type Locale } from "./types";
import { headers } from "next/headers";
export const site = process.env.NEXT_PUBLIC_SITE_URL || "http://127.0.0.1:3000";
export function meta(
  locale: Locale,
  path: string,
  title: string,
  description: string,
  image = "/images/hero.webp",
): Metadata {
  const url = site + "/" + locale + path;
  return {
    title,
    description,
    alternates: {
      canonical: url,
      languages: Object.fromEntries(
        [...locales, "x-default"].map((l) => [
          l,
          site + "/" + (l === "x-default" ? "en" : l) + path,
        ]),
      ),
    },
    openGraph: { title, description, url, images: [image] },
  };
}
export async function Schema({ data }: { data: unknown }) {
  return (
    <script
      type="application/ld+json"
      nonce={(await headers()).get("x-nonce") || undefined}
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(data).replace(/</g, "\\u003c"),
      }}
    />
  );
}
