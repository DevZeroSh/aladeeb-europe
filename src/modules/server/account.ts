import { z } from "zod";
import type { Account, Customer, Order } from "./contracts";
import {
  check,
  type State,
  now,
  digest,
  audit,
  passwordHash,
  session,
  createCustomer,
  queue,
  profile,
  same,
  uuid,
} from "./db";
import {
  address,
  eligible,
  email,
  name,
  phone,
  id,
  publicOrder,
} from "./commerce";

const password = z.string().min(10).max(128);
const message = z.string().trim().min(1).max(4000);
const credentials = z.object({ email, password });
const business = address.extend({
  company: name,
  name,
  email,
  phone,
  vat: name,
  registration: name,
  activity: name,
});
const commands = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("profile"),
    name,
    addresses: z.array(address).max(50),
  }),
  z.object({ action: z.literal("password"), password, newPassword: password }),
  z.object({
    action: z.literal("request"),
    type: z.enum(["refund", "return", "quote", "delete"]),
    orderId: id.optional(),
    message,
  }),
  z.object({ action: z.literal("newsletter"), enabled: z.boolean() }),
  z.object({ action: z.literal("subscription"), productId: id.nullable() }),
]);

export function login(s: State, raw: unknown, register: boolean) {
  const c = credentials.parse(raw);
  const user = register
    ? createCustomer(
        s,
        credentials.extend({ name }).parse(raw).name,
        c.email,
        c.password,
      )
    : s.customers.find((u) => u.email === c.email);
  if (!register) {
    const hash =
      s.accounts.find((a) => a.id === user?.id)?.password ||
      "00000000000000000000000000000000:";
    const matches = same(hash, passwordHash(c.password, hash.split(":")[0]));
    check(user && !user.suspended && matches, "Sign-in failed", 401);
  }
  check(user, "Account unavailable", 401);
  if (register) queue(s, "customers", user.id);
  audit(s, user, register ? "register" : "login");
  return { data: profile(user), token: session(s, user.id) };
}
export function logout(s: State, token: string) {
  const hash = digest(token);
  s.sessions = s.sessions.filter((t) => t.hash !== hash);
}
export function contact(s: State, raw: unknown) {
  const c = z.object({ name, email, message }).parse(raw);
  s.tickets.unshift({ ...c, type: "contact", id: uuid(), createdAt: now() });
}
export function subscribe(s: State, raw: unknown) {
  const c = z
    .object({ email, locale: z.string().max(12), consent: z.literal(true) })
    .parse(raw);
  if (!s.newsletter.some((n) => n.email === c.email))
    s.newsletter.unshift({ email: c.email, locale: c.locale, date: now() });
}
export function wholesale(s: State, u: Customer, raw: unknown) {
  check(
    !u.business || u.business.status === "rejected",
    "Application already submitted",
    409,
  );
  u.business = { ...business.parse(raw), userId: u.id, status: "pending" };
  queue(s, "customers", u.id);
  audit(s, u, "wholesale.apply");
}
export function auth(s: State, u: Customer) {
  const account = s.accounts.find((a) => a.id === u.id);
  check(account, "Account unavailable", 401);
  return account;
}
export function account(s: State, u: Customer): Account {
  return {
    user: profile(u),
    addresses: u.addresses,
    business: u.business,
    orders: s.orders
      .filter((o) => o.userId === u.id)
      .map((o) => publicOrder(o)),
    newsletter: s.newsletter.some((n) => n.email === u.email),
    tickets: s.tickets.filter((t) => t.userId === u.id),
    subscription: auth(s, u).subscription,
    prices: s.prices.filter((p) => eligible(p, u)),
  };
}
export function update(s: State, u: Customer, raw: unknown, token: string) {
  const c = commands.parse(raw);
  const a = auth(s, u);
  audit(s, u, "account." + c.action);
  switch (c.action) {
    case "profile":
      u.name = c.name;
      u.addresses = c.addresses;
      queue(s, "customers", u.id);
      break;
    case "password":
      check(
        same(passwordHash(c.password, a.password.split(":")[0]), a.password),
        "Incorrect password",
        401,
      );
      a.password = passwordHash(c.newPassword);
      s.sessions = s.sessions.filter(
        (t) => t.userId !== u.id || t.hash === digest(token),
      );
      break;
    case "request":
      if (c.type === "refund" || c.type === "return" || c.orderId) {
        check(
          s.orders.some(
            (o) =>
              o.userId === u.id && o.id === c.orderId && o.payment !== "failed",
          ),
          "Order unavailable",
          404,
        );
      }
      if (c.type === "quote")
        check(
          u.business?.status === "approved",
          "Business approval required",
          403,
        );
      s.tickets.unshift({
        type: c.type,
        message: c.message,
        orderId: c.orderId,
        userId: u.id,
        name: u.name,
        email: u.email,
        id: uuid(),
        createdAt: now(),
      });
      if (c.type === "return") queue(s, "returns", s.tickets[0].id);
      break;
    case "newsletter":
      if (!c.enabled)
        s.newsletter = s.newsletter.filter((n) => n.email !== u.email);
      else subscribe(s, { email: u.email, locale: "en", consent: true });
      break;
    case "subscription":
      if (c.productId === null) delete a.subscription;
      else {
        check(
          s.settings.subscription &&
            s.products.some(
              (p) => p.published !== false && p.id === c.productId,
            ),
          "Subscription unavailable",
        );
        a.subscription = c.productId;
      }
  }
}

export function invoice(o: Order) {
  check(o.invoice, "No invoice available", 404);
  const escape = (s: string) =>
    s
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  const money = (c: number) => (c / 100).toFixed(2) + " EUR";
  const location = o.billing || o.address;
  return `<!doctype html><html lang="en"><meta charset="UTF-8"><title>${escape(o.invoice)}</title>
 <main><h1>Aladeeb Coffee</h1><h2>Sandbox invoice · ${escape(o.invoice)}</h2>
 <p>Development only. No payment collected. Not a tax document.</p>
 <p>${escape(o.createdAt)} · ${escape(o.id)}</p>
 <p>${escape(o.name)}<br>${escape(location.street)}<br>${escape(location.city)} ${escape(location.postcode)}, ${escape(location.country)}</p>
 <table cellpadding="10"><thead><tr><th>Item</th><th>Qty</th><th>Unit</th><th>Amount</th></tr></thead>
 <tbody>${o.items.map((i) => `<tr><td>${escape(i.name)}</td><td>${i.qty}</td><td>${money(i.price)}</td><td>${money(i.price * i.qty)}</td></tr>`).join("")}</tbody></table>
 <p>Discount −${money(o.discount)} · Shipping ${money(o.shipping)} · Included tax ${money(o.tax)}</p>
 <h2>Total ${money(o.total)}</h2><p>Refunded ${money(o.refunded)}</p></main></html>`;
}
