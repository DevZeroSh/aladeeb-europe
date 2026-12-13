import "@fontsource-variable/inter";
import "@fontsource-variable/cormorant-garamond";
import "@fontsource-variable/cormorant-garamond/wght-italic.css";
import "@fontsource/ibm-plex-sans-arabic/400.css";
import "@fontsource/ibm-plex-sans-arabic/600.css";
import "./globals.css";
import { headers } from "next/headers";
import { locales, type Locale } from "@/lib/types";
export const metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL || "http://127.0.0.1:3000",
  ),
  title: {
    default: "Aladeeb Coffee Europe",
    template: "%s | Aladeeb Coffee Europe",
  },
  icons: { icon: "/brand/aladeeb.webp" },
};
export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const code = (await headers()).get("x-locale") as Locale;
  return (
    <html
      lang={locales.includes(code) ? code : "en"}
      dir={code === "ar" ? "rtl" : "ltr"}
    >
      <body>{children}</body>
    </html>
  );
}
