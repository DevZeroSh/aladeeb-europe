import { z } from "zod";
import { type AdminData, type Customer, statuses } from "./contracts";
import {
  allPermissions,
  audit,
  check,
  now,
  profile,
  queue,
  stock,
  type State,
} from "./db";
import { country, email, id, name, refund, transition } from "./commerce";

const text = z.string().max(12000);
const translated = z.partialRecord(
  z.enum(["en", "ar", "tr", "nl", "fr", "de"]),
  text,
);
const image = z
  .string()
  .max(500)
  .regex(/^\/(?!\/)[\w./%-]+$/)
  .refine((path) => !path.includes("..") && !path.includes("%"));
const href = z
  .string()
  .max(500)
  .regex(/^(\/|#)(?!\/)[^\\\s<>]*$/);
const secure = z.string().max(1024).url().startsWith("https://");
const money = z.number().int().min(0).max(10000000);
const section = z.object({
  id,
  type: id,
  hidden: z.boolean().optional(),
  title: translated.optional(),
  subtitle: translated.optional(),
  image: image.optional(),
  button: translated.optional(),
  href: href.optional(),
  color: z
    .string()
    .regex(/^(#[a-fA-F0-9]{3,8}|[a-zA-Z-]{1,40})$/)
    .optional(),
  products: z.array(id).max(200).optional(),
});
const settings = z.object({
  announcement: translated.optional(),
  sections: z.array(section).max(60).optional(),
  logo: image.optional(),
  email: email.optional(),
  phone: text.optional(),
  address: text.optional(),
  subscription: z.boolean().optional(),
  categories: z.record(id, translated).optional(),
  pages: z.record(id, z.array(section).max(60)).optional(),
  menu: z
    .array(z.object({ label: translated, href }))
    .max(40)
    .optional(),
});
const opt = text.optional();
const product = z.object({
  id,
  slug: id,
  name,
  names: translated.optional(),
  description: text,
  descriptions: translated.optional(),
  category: id,
  image,
  images: z.array(image).max(40).optional(),
  price: money,
  oldPrice: money.optional(),
  weight: money.optional(),
  sku: opt,
  barcode: opt,
  stock: money,
  featured: z.boolean().optional(),
  published: z.boolean().optional(),
  group: opt,
  roast: opt,
  grind: opt,
  ingredients: opt,
  nutrition: opt,
  allergens: opt,
  origin: opt,
  storage: opt,
  preparation: opt,
  seoTitle: opt,
  seoDescription: opt,
  source: secure.optional(),
});
const roleNames = ["customer", "wholesale", "distributor"] as const;
const shipping = z.object({
  id,
  name,
  countries: z.array(country).min(1),
  cost: money,
  perKg: money,
  freeFrom: money.optional(),
  minimum: money,
  days: name,
  taxBps: z.number().int().min(0).max(10000),
});
const price = z.object({
  id,
  productId: id,
  price: money,
  role: z.enum(roleNames),
  userId: id.optional(),
  country: country.optional(),
  minQty: money.min(1),
  caseSize: money.min(2).max(9999).optional(),
});
const coupon = z.object({
  code: z.string().trim().min(1).max(80).toUpperCase(),
  percent: z.number().int().min(1).max(100),
  minimum: money,
  active: z.boolean(),
  expires: z.iso.date().optional(),
});
const commands = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("saveProducts"),
    products: z.array(product).min(1).max(1000),
    setStock: z.boolean().optional(),
  }),
  z.object({ action: z.literal("saveProduct"), product }),
  z.object({
    action: z.literal("stock"),
    id,
    stock: money,
    expectedStock: money.optional(),
    reason: name,
  }),
  z.object({
    action: z.literal("saveSettings"),
    settings,
    draft: z.boolean().optional(),
  }),
  z.object({
    action: z.literal("saveRole"),
    role: z.object({
      name: id,
      permissions: z.array(z.enum(allPermissions)).max(allPermissions.length),
    }),
  }),
  z.object({
    action: z.literal("saveShipping"),
    shipping: z.array(shipping).max(200),
  }),
  z.object({
    action: z.literal("savePrices"),
    prices: z.array(price).max(5000),
  }),
  z.object({
    action: z.literal("saveCoupons"),
    coupons: z.array(coupon).max(5000),
  }),
  z.object({
    action: z.literal("saveCustomer"),
    id,
    role: id,
    suspended: z.boolean(),
    businessStatus: z.enum(["pending", "approved", "rejected"]).optional(),
  }),
  z.object({
    action: z.literal("saveOrder"),
    id,
    status: z.enum(statuses),
    trackingNumber: opt,
    trackingUrl: secure.or(z.literal("")).optional(),
    note: opt,
  }),
  z.object({
    action: z.literal("refund"),
    id,
    amount: money.min(1),
    idempotencyKey: name,
  }),
  z.object({ action: z.literal("resolve"), id }),
  z.object({ action: z.literal("deleteMedia"), id }),
  z.object({ action: z.literal("sync"), id: id.optional() }),
]);

export function permissions(s: State, user: Customer) {
  return s.roles.find((r) => r.name === user.role)?.permissions || [];
}
export function guard(s: State, user: Customer, permission: string) {
  check(permissions(s, user).includes(permission), "Permission denied", 403);
}
export function adminData(s: State, u: Customer): AdminData {
  const perms = permissions(s, u);
  const can = (r: string) => perms.includes(r + ".read");
  check(
    perms.some((p) => p.endsWith(".read")),
    "Staff only",
    403,
  );
  return {
    user: profile(u),
    permissions: perms,
    roles: can("roles") ? s.roles : [],
    orders: can("orders")
      ? s.orders.map((o) => ({ ...o, token: undefined }))
      : [],
    products: can("products") || can("inventory") ? s.products : [],
    customers: can("customers") ? s.customers : [],
    tickets: can("customers") ? s.tickets : [],
    settings: can("content") ? s.settings : {},
    draft: can("content") ? s.draft : undefined,
    versions: can("content") ? s.versions : [],
    media: can("media") ? s.media : [],
    coupons: can("marketing") ? s.coupons : [],
    prices: can("customers") ? s.prices : [],
    shipping: can("settings") ? s.shipping : [],
    newsletter: can("marketing") ? s.newsletter : [],
    movements: can("inventory") ? s.movements : [],
    audit: can("roles") ? s.audit : [],
    queue: can("integrations") ? s.queue : [],
    connected: false,
  };
}
function unique(keys: (string | undefined)[], field: string) {
  const values = keys.filter(Boolean);
  check(new Set(values).size === values.length, "Duplicate " + field, 409);
}
export function admin(s: State, u: Customer, input: unknown) {
  const c = commands.parse(input);
  const can = (p: string) => guard(s, u, p);
  audit(s, u, c.action, "id" in c ? c.id : undefined);
  switch (c.action) {
    case "saveProducts":
    case "saveProduct": {
      const rows = c.action === "saveProduct" ? [c.product] : c.products;
      unique(
        rows.map((p) => p.id),
        "product ID",
      );
      for (const p of rows) {
        let record = s.products.find((r) => r.id === p.id);
        can(record ? "products.edit" : "products.create");
        if (record && (c.action === "saveProduct" || !c.setStock))
          p.stock = record.stock;
        if (!record) {
          record = { ...p, stock: 0 };
          s.products.push(record);
        }
        if (record.published !== false && p.published === false)
          can("products.delete");
        if (record.stock !== p.stock) can("inventory.edit");
        stock(s, record, p.stock - record.stock, "Product update");
        s.products[s.products.indexOf(record)] = p;
        queue(s, "products", p.id);
      }
      for (const field of ["slug", "sku", "barcode"] as const)
        unique(
          s.products.map((p) => p[field]),
          field,
        );
      break;
    }
    case "stock": {
      can("inventory.edit");
      const p = s.products.find((r) => r.id === c.id);
      check(p, "Missing product", 404);
      check(
        c.expectedStock === undefined || p.stock === c.expectedStock,
        "Stock changed. Please reload.",
        409,
      );
      stock(s, p, c.stock - p.stock, c.reason);
      break;
    }
    case "saveSettings": {
      can("content.edit");
      if (c.draft) s.draft = c.settings;
      else {
        s.versions = [
          { date: now(), settings: s.settings },
          ...s.versions,
        ].slice(0, 20);
        s.settings = c.settings;
        delete s.draft;
      }
      break;
    }
    case "saveRole": {
      check(u.role === "super_admin", "Owner only", 403);
      const r = c.role;
      check(
        r.name !== "super_admin" && !roleNames.some((n) => n === r.name),
        "Reserved role",
      );
      can(
        s.roles.some((old) => old.name === r.name)
          ? "roles.edit"
          : "roles.create",
      );
      s.roles = [...s.roles.filter((old) => old.name !== r.name), r];
      break;
    }
    case "saveCustomer": {
      can("customers.edit");
      const target = s.customers.find((t) => t.id === c.id);
      check(target, "Missing customer", 404);
      check(
        target.role !== "super_admin" && c.role !== "super_admin",
        "Protected account",
        403,
      );
      const staff = s.roles.map((r) => r.name);
      if (staff.includes(target.role) || staff.includes(c.role)) {
        check(u.role === "super_admin", "Owner only", 403);
      }
      check(
        staff.includes(c.role) || roleNames.some((n) => n === c.role),
        "Unknown role",
      );
      if (target.business && c.businessStatus)
        target.business.status = c.businessStatus;
      if (c.role === "wholesale" || c.role === "distributor")
        check(
          target.business?.status === "approved",
          "Business approval required",
        );
      target.suspended = c.suspended;
      target.role = c.role;
      if (target.suspended || staff.includes(c.role))
        s.sessions = s.sessions.filter((v) => v.userId !== target.id);
      queue(s, "customers", c.id);
      break;
    }
    case "saveShipping":
      can("settings.edit");
      unique(
        c.shipping.map((r) => r.id),
        "method",
      );
      s.shipping = c.shipping;
      break;
    case "saveCoupons":
      can("marketing.edit");
      unique(
        c.coupons.map((r) => r.code),
        "code",
      );
      s.coupons = c.coupons;
      break;
    case "savePrices": {
      can("customers.edit");
      unique(
        c.prices.map((r) => r.id),
        "rule ID",
      );
      for (const r of c.prices) {
        check(
          s.products.some((p) => p.id === r.productId),
          "Missing product",
        );
        check(
          !r.userId || s.customers.some((p) => p.id === r.userId),
          "Invalid customer",
        );
      }
      s.prices = c.prices;
      break;
    }
    case "saveOrder":
    case "refund": {
      can("orders.edit");
      const o = s.orders.find((r) => r.id === c.id);
      check(o, "Missing order", 404);
      if (c.action === "refund") {
        refund(s, o, c.amount, c.idempotencyKey);
        break;
      }
      transition(s, o, c.status);
      if (c.note) (o.notes ??= []).push(c.note);
      if (c.trackingNumber !== undefined) o.trackingNumber = c.trackingNumber;
      if (c.trackingUrl !== undefined) o.trackingUrl = c.trackingUrl;
      if (c.trackingNumber || c.trackingUrl) queue(s, "shipments", o.id);
      break;
    }
    case "resolve": {
      can("customers.edit");
      const ticket = s.tickets.find((t) => t.id === c.id);
      check(ticket, "Missing request", 404);
      ticket.resolved = true;
      break;
    }
    case "deleteMedia": {
      can("media.delete");
      const file = s.media.find((f) => f.id === c.id);
      check(file, "Missing file", 404);
      check(
        !JSON.stringify([
          s.products,
          s.orders,
          s.settings,
          s.draft,
          s.versions,
        ]).includes(file.url),
        "Still in use",
        409,
      );
      s.media = s.media.filter((f) => f.id !== c.id);
      return { ok: true, deleted: file };
    }
    case "sync": {
      can("integrations.edit");
      if (c.id) {
        const event = s.queue.find((e) => e.id === c.id);
        check(event, "Missing event", 404);
        event.attempts = 0;
        event.date = now();
        event.status = "queued";
        delete event.error;
      } else {
        for (const p of s.products) queue(s, "products", p.id);
        for (const o of s.orders) queue(s, "orders", o.id);
      }
      break;
    }
  }
  return { ok: true };
}
