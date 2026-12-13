import { z } from "zod";
import { id, verified } from "./commerce";
import { check, now, same, stock, type State, digest } from "./db";

export const entities = [
  "products",
  "categories",
  "inventory",
  "prices",
  "customers",
  "orders",
  "payments",
  "invoices",
  "shipments",
  "returns",
  "outbox",
] as const;
export function apiKey(headers: Headers) {
  const key = process.env.ERP_API_KEY;
  check(key && key.length >= 32, "ERP disabled", 503);
  check(
    same(headers.get("authorization") || "", "Bearer " + key),
    "Unauthorized",
    401,
  );
}
export function exportEntities(
  s: State,
  resource: string,
  page: string | null,
) {
  const n = z.coerce
    .number()
    .int()
    .min(1)
    .max(100000)
    .parse(page || 1);
  const items = () => {
    switch (resource) {
      case "products":
        return s.products;
      case "categories":
        return [...new Set(s.products.map((p) => p.category))].map((id) => ({
          id,
          labels: s.settings.categories?.[id],
        }));
      case "inventory":
        return s.products.map(({ id, sku, stock }) => ({ id, sku, stock }));
      case "prices":
        return [
          ...s.products.map((p) => ({
            id: p.id,
            productId: p.id,
            price: p.price,
            role: "retail",
          })),
          ...s.prices,
        ];
      case "customers":
        return s.customers.filter((c) =>
          ["customer", "wholesale", "distributor"].includes(c.role),
        );
      case "orders":
        return s.orders.map((o) => ({
          ...o,
          token: undefined,
          notes: undefined,
          idempotencyKey: undefined,
        }));
      case "payments":
        return s.orders.map(({ id, payment, history, total, refunded }) => ({
          id,
          payment,
          total,
          refunded,
          events: history.filter((e) => e.event.startsWith("mock.")),
        }));
      case "invoices":
        return s.orders
          .filter((o) => o.invoice)
          .map(({ id, invoice, items, tax, total }) => ({
            id,
            invoice,
            items,
            tax,
            total,
          }));
      case "shipments":
        return s.orders
          .filter((o) => o.trackingNumber)
          .map(({ id, trackingNumber, trackingUrl }) => ({
            id,
            trackingNumber,
            trackingUrl,
          }));
      case "returns":
        return s.tickets.filter(
          (t) => t.type === "return" || t.type === "refund",
        );
      case "outbox":
        return s.queue
          .filter(
            (e) =>
              e.status === "queued" &&
              Date.parse(e.date) + delay(e.attempts) <= Date.now(),
          )
          .reverse();
      default:
        check(false, "Resource unavailable", 404);
    }
  };
  const data = items();
  return {
    page: n,
    size: 100,
    total: data.length,
    items: data.slice((n - 1) * 100, n * 100),
  };
}
function delay(attempts: number) {
  return attempts ? Math.min(3600000, 1000 * 2 ** attempts) : 0;
}
const incoming = z.discriminatedUnion("event", [
  z.object({
    id,
    event: z.literal("inventory.set"),
    productId: id,
    expected: z.number().int().nonnegative(),
    stock: z.number().int().min(0).max(10000000),
  }),
  z.object({
    id,
    event: z.literal("ack"),
    outboxId: id,
    ok: z.boolean(),
    error: z.string().max(500).optional(),
  }),
]);
export function webhook(s: State, raw: string, headers: Headers) {
  const c = incoming.parse(
    verified(raw, headers, process.env.ERP_WEBHOOK_SECRET),
  );
  const key = "erp:" + c.id;
  const prior = s.events.find((e) => e.key === key);
  const value = digest(raw);
  if (prior) {
    check(prior.value === value, "Duplicate event conflict", 409);
    return { ok: true, repeated: true };
  }
  if (c.event === "inventory.set") {
    const p = s.products.find((p) => p.id === c.productId);
    check(p, "Missing product", 404);
    check(
      p.stock === c.expected,
      "Stock changed. Read current stock and reconcile.",
      409,
    );
    stock(s, p, c.stock - p.stock, "ERP " + c.id);
  } else {
    const event = s.queue.find((q) => q.id === c.outboxId);
    check(event, "Unknown outbox event", 404);
    check(event.status === "queued", "Outbox event no longer pending", 409);
    event.date = now();
    event.attempts++;
    event.error = c.ok ? undefined : c.error || "Delivery failed";
    event.status = c.ok ? "sent" : event.attempts >= 5 ? "failed" : "queued";
  }
  s.events.push({ key, value, date: now() });
  return { ok: true };
}
