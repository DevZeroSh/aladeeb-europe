import { Catalog } from "@/components/storefront/shop";
import { label } from "@/lib/catalog";
import { meta } from "@/lib/seo";
import type { Locale } from "@/lib/types";
import { transaction } from "@/modules/server/db";
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}) {
  const { locale } = await params;
  return meta(
    locale,
    "/shop",
    label(locale, "shop"),
    label(locale, "categories") + " · Aladeeb Coffee",
  );
}
export default function Shop() {
  const sales = transaction((s) => {
    const totals: Record<string, number> = {};
    for (const order of s.orders)
      if (
        ["paid", "partially_refunded"].includes(order.payment) &&
        !["cancelled", "returned"].includes(order.status)
      )
        for (const line of order.items)
          totals[line.id] = (totals[line.id] || 0) + line.qty;
    return Object.fromEntries(
      Object.keys(totals)
        .sort((a, b) => totals[a] - totals[b])
        .map((id, i) => [id, i + 1]),
    );
  }, false);
  return <Catalog sales={sales} />;
}
