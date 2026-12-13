import { z } from "zod";
import { createHmac } from "node:crypto";
import type { Product, Storefront } from "../../lib/types";
import type { Customer, Order, Price, Quote, Status } from "./contracts";
import {
  check,
  type State,
  now,
  digest,
  profile,
  stock,
  audit,
  queue,
  same,
  uuid,
} from "./db";

export const id = z.string().regex(/^[a-zA-Z0-9_-]{1,180}$/);
export const country = z.string().regex(/^[A-Z]{2}$/);
export const email = z.string().trim().toLowerCase().email().max(254);
export const name = z.string().trim().min(1).max(200);
export const phone = z.string().trim().min(5).max(40);
export const address = z.object({
  street: name,
  city: name,
  postcode: name,
  country,
});
export const items = z
  .array(z.object({ id, qty: z.number().int().min(1).max(9999) }))
  .max(200);
const pricing = z.object({
  country,
  items,
  coupon: z.string().trim().toUpperCase().max(80).optional(),
  shippingId: z.string().max(180).optional(),
});
const checkoutInput = pricing.extend({
  shippingId: id,
  name,
  email,
  phone,
  address,
  billing: address.optional(),
  terms: z.literal(true),
  idempotencyKey: z.string().min(8).max(200),
  locale: z.enum(["ar", "de", "en", "nl", "fr", "tr"]),
  simulateFailure: z.boolean().optional(),
  expectedTotal: z.number().int().nonnegative(),
});

export function eligible(p: Price, u?: Customer) {
  if (!u) return false;
  if (
    p.role !== "customer" &&
    (!u.business || u.business.status !== "approved")
  )
    return false;
  return (
    p.role === u.role &&
    (!p.userId || p.userId === u.id) &&
    (!p.country || !u.business || p.country === u.business.country)
  );
}
function priced(
  s: State,
  p: Product,
  user?: Customer,
  qty = 1,
  countryCode = user?.business?.country,
) {
  const specificity = (r: Price) => (r.userId ? 2 : 0) + (r.country ? 1 : 0);
  const deal = s.prices
    .filter(
      (r) =>
        r.productId === p.id &&
        r.minQty <= qty &&
        (!r.caseSize || qty % r.caseSize === 0) &&
        eligible(r, user) &&
        (!r.country || r.country === countryCode),
    )
    .sort((a, b) => specificity(b) - specificity(a) || b.minQty - a.minQty)[0];
  return deal
    ? {
        ...p,
        price: deal.price,
        oldPrice: deal.price < p.price ? p.price : undefined,
      }
    : p;
}
export function catalog(
  s: State,
  user?: Customer,
  preview = false,
): Storefront {
  return {
    settings: preview && s.draft ? s.draft : s.settings,
    user: user ? profile(user) : null,
    products: s.products
      .filter((p) => p.published !== false)
      .map((p) => priced(s, p, user)),
  };
}
export function quote(s: State, raw: unknown, user?: Customer): Quote {
  const input = pricing.parse(raw);
  check(input.items.length > 0, "Cart is empty");
  check(
    new Set(input.items.map((i) => i.id)).size === input.items.length,
    "Duplicate item",
  );
  let weight = 0,
    subtotal = 0;
  const lines = input.items.map(({ id, qty }) => {
    const product = s.products.find(
      (p) => p.id === id && p.published !== false,
    );
    check(
      product && product.stock >= qty,
      "Item unavailable or quantity exceeds stock",
      409,
    );
    const { name, price, image, sku } = priced(
      s,
      product,
      user,
      qty,
      input.country,
    );
    weight += (product.weight || 0) * qty;
    subtotal += price * qty;
    return { id, qty, price, name, image, sku };
  });
  let discount = 0;
  if (input.coupon) {
    const coupon = s.coupons.find(
      (c) =>
        c.code === input.coupon &&
        c.active &&
        (!c.expires || c.expires >= now().slice(0, 10)),
    );
    check(
      coupon && subtotal >= coupon.minimum,
      "Coupon unavailable or minimum not met",
    );
    discount = Math.round((subtotal * coupon.percent) / 100);
  }
  const methods = s.shipping.filter((m) => m.countries.includes(input.country));
  const method = input.shippingId
    ? methods.find((m) => m.id === input.shippingId)
    : methods[0];
  check(method, "Shipping unavailable for this address or method");
  const shipping =
    method.freeFrom !== undefined && subtotal - discount >= method.freeFrom
      ? 0
      : method.cost + method.perKg * Math.ceil(weight / 1000);
  const total = subtotal - discount + shipping;
  check(
    Number.isSafeInteger(total) && total >= 0 && total <= 1_000_000_000,
    "Order total outside sandbox limits",
  );
  const tax = Math.round((total * method.taxBps) / (10000 + method.taxBps));
  return {
    methods,
    items: lines,
    weight,
    subtotal,
    discount,
    tax,
    shipping,
    total,
    shippingId: method.id,
    minimum: method.minimum,
  };
}

export function publicOrder(order: Order, withToken = false) {
  return {
    ...order,
    notes: undefined,
    token: withToken ? order.token : undefined,
  };
}
interface PaymentProvider {
  authorize(cents: number, simulateFailure: boolean): "paid" | "failed";
  refund(cents: number): "accepted" | "failed";
}
const mock: PaymentProvider = {
  authorize: (amount, decline) => (!decline && amount >= 0 ? "paid" : "failed"),
  refund: (amount) => (amount > 0 ? "accepted" : "failed"),
};
export function checkout(s: State, raw: unknown, user?: Customer) {
  const input = checkoutInput.parse(raw);
  const key = digest([user?.id || "guest", input.idempotencyKey].join(":"));
  const prior = s.orders.find((o) => o.idempotencyKey === key);
  const signature = digest(JSON.stringify(input));
  if (prior) {
    check(
      s.events.some((e) => e.key === key && e.value === signature),
      "Idempotency key reused with different checkout",
      409,
    );
    return publicOrder(prior, true);
  }
  check(input.country === input.address.country, "Country mismatch");
  const values = quote(s, input, user);
  check(values.subtotal >= values.minimum, "Minimum order not met");
  check(
    input.expectedTotal === values.total,
    "Prices changed. Please refresh.",
    409,
  );
  const id = "AL-" + uuid().slice(0, 13).toUpperCase();
  const payment = mock.authorize(values.total, !!input.simulateFailure);
  const paid = payment === "paid";
  const order: Order = {
    ...input,
    ...values,
    id,
    idempotencyKey: key,
    createdAt: now(),
    userId: user?.id,
    role: user?.role || "guest",
    token: uuid() + uuid(),
    payment,
    refunded: 0,
    status: paid ? "processing" : "cancelled",
    invoice: paid ? "DEV-" + id : undefined,
    history: [{ date: now(), event: "mock." + payment }],
  };
  if (paid)
    for (const { id: productId, qty } of values.items)
      stock(
        s,
        s.products.find((p) => p.id === productId)!,
        -qty,
        id,
      );
  s.events.push({ key, value: signature, date: now() });
  s.orders.unshift(order);
  audit(s, user, "checkout", id);
  queue(s, "orders", id);
  queue(s, "payments", id);
  if (paid) queue(s, "invoices", id);
  return publicOrder(order, true);
}
const transitions: Record<Status, Status[]> = {
  pending: ["processing", "cancelled"],
  processing: ["shipped", "completed", "cancelled"],
  shipped: ["completed", "returned"],
  completed: ["returned"],
  returned: [],
  cancelled: [],
};
export function transition(s: State, o: Order, status: Status) {
  if (o.status === status) return;
  check(
    transitions[o.status].includes(status),
    "Invalid status transition",
    409,
  );
  o.status = status;
  o.history.push({ date: now(), event: status });
  if (status === "cancelled" || status === "returned") {
    for (const line of o.items)
      stock(
        s,
        s.products.find((p) => p.id === line.id)!,
        line.qty,
        o.id + " " + status,
      );
  }
  queue(s, "orders", o.id);
}
export function refund(
  s: State,
  o: Order,
  amount: number,
  idempotencyKey: string,
) {
  const key = "refund:" + idempotencyKey;
  const value = o.id + ":" + amount;
  const prior = s.events.find((e) => e.key === key);
  if (prior) {
    check(prior.value === value, "Refund conflict", 409);
    return;
  }
  check(
    o.payment !== "failed" &&
      o.refunded + amount <= o.total &&
      mock.refund(amount) === "accepted",
    "Invalid refund",
    409,
  );
  o.refunded += amount;
  o.payment = o.refunded === o.total ? "refunded" : "partially_refunded";
  o.history.push({
    date: now(),
    event: "mock." + o.payment + ": " + amount + " EUR cents",
  });
  s.events.push({ key, value, date: now() });
  queue(s, "payments", o.id);
}

export function verified(raw: string, headers: Headers, secret?: string) {
  check(secret && secret.length >= 32, "Webhook disabled", 503);
  const stamp = headers.get("x-timestamp") || "";
  check(
    Math.abs(Number(stamp) * 1000 - Date.now()) < 300000,
    "Expired webhook",
    401,
  );
  const signature = createHmac("sha256", secret)
    .update(stamp + "." + raw)
    .digest("hex");
  check(
    same(signature, headers.get("x-signature") || ""),
    "Invalid signature",
    401,
  );
  return JSON.parse(raw);
}
