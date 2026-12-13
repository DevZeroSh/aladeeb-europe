import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { storefront } from "@/modules/server";
import { locales, type Locale } from "@/lib/types";
import { ShopProvider } from "@/lib/shop";
import { Header, Footer } from "@/components/storefront/frame";
import { CartDrawer } from "@/components/customer/CartDrawer";
export default async function Layout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const locale = (await params).locale as Locale;
  if (!locales.includes(locale)) notFound();
  const preview = (await headers()).get("x-preview") === "1";
  const initial = await storefront(preview);
  return (
    <ShopProvider locale={locale} initial={initial}>
      <Header />
      <main id="content">{children}</main>
      <Footer />
      <CartDrawer />
    </ShopProvider>
  );
}
