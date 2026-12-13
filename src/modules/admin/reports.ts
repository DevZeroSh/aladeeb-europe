import type { Order, Status } from "@/modules/server/contracts";

export const transitions: Record<Status, Status[]> = {
  pending: ["processing", "cancelled"],
  processing: ["shipped", "completed", "cancelled"],
  shipped: ["completed", "returned"],
  completed: ["returned"],
  returned: [],
  cancelled: [],
};

export function report(orders: Order[]) {
  const paid = orders.filter((o) => o.payment !== "failed");
  const gross = paid.reduce((sum, o) => sum + o.subtotal, 0);
  const discount = paid.reduce((sum, o) => sum + o.discount, 0);
  const refunded = paid.reduce((sum, o) => sum + o.refunded, 0);
  const shipping = paid.reduce((sum, o) => sum + o.shipping, 0);
  const tax = paid.reduce((sum, o) => sum + o.tax, 0);
  const net = gross - discount + shipping - refunded;
  const byCountry: Record<string, number> = {};
  const byPeriod: Record<string, number> = {};
  const byProduct: Record<string, number> = {};
  for (const order of paid) {
    const month = order.createdAt.slice(0, 7);
    const amount = order.total - order.refunded;
    byCountry[order.country] = (byCountry[order.country] || 0) + amount;
    byPeriod[month] = (byPeriod[month] || 0) + amount;
    if (order.status === "returned" || order.status === "cancelled" || order.payment === "refunded") continue;
    for (const item of order.items) {
      const key = item.name + " · " + (item.sku || item.id);
      byProduct[key] = (byProduct[key] || 0) + item.qty;
    }
  }
  return {
    gross,
    discount,
    refunded,
    shipping,
    tax,
    net,
    average: paid.length ? Math.round(net / paid.length) : 0,
    byCountry,
    byPeriod,
    byProduct,
    pending: orders.filter((o) => o.status === "pending" || o.status === "processing").length,
    completed: orders.filter((o) => o.status === "completed").length,
  };
}
