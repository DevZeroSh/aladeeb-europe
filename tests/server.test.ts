import { beforeEach, describe, expect, it, vi } from "vitest";
import { mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createHmac } from "node:crypto";
import {
  actor,
  createCustomer,
  transaction,
  type State,
} from "../src/modules/server/db";
import {
  catalog,
  checkout,
  quote,
  refund,
  transition,
  verified,
} from "../src/modules/server/commerce";
import { admin, adminData } from "../src/modules/server/admin";
import {
  auth,
  account,
  login,
  logout,
  update,
  wholesale,
} from "../src/modules/server/account";
import { exportEntities, webhook } from "../src/modules/server/erp";

const address = {
  country: "NL",
  street: "Demo",
  city: "Demo",
  postcode: "0000",
};
const request = {
  name: "Test user",
  phone: "12345",
  email: "test@example.org",
  address,
  terms: true,
  locale: "en",
  country: "NL",
  shippingId: "standard",
  idempotencyKey: "test-0001",
  expectedTotal: 1495,
  items: [{ id: "test", qty: 1 }],
};
const creds = {
  name: request.name,
  email: request.email,
  password: "test-credentials",
};
function owner(s: State) {
  return createCustomer(
    s,
    "Admin",
    "admin@example.org",
    "test-password",
    "super_admin",
  );
}
beforeEach(() => {
  vi.stubEnv(
    "LOCAL_DB_PATH",
    join(mkdtempSync(join(tmpdir(), "aladeeb-db-")), "test.sqlite"),
  );
  vi.stubEnv("DEV_ADMIN_EMAIL", "");
  transaction((s) => {
    s.seeded = true;
    s.products = [
      {
        id: "test",
        slug: "test",
        stock: 1,
        price: 1000,
        category: "test",
        name: "Testing",
        description: "",
        weight: 200,
        image: "/test.webp",
      },
    ];
  });
});
describe("Local sandbox commerce", () => {
  it("keeps stock changes out of stale product edits and restricts inventory-only staff", () => {
    transaction((s) => {
      const root = owner(s);
      const operator = createCustomer(
        s,
        creds.name,
        creds.email,
        creds.password,
        "warehouse_manager",
      );
      const before = structuredClone(s.products[0]);
      checkout(s, request);
      const action = {
        action: "saveProduct",
        product: { ...before, name: "Updated" },
      };
      expect(() => admin(s, operator, action)).toThrow("Permission");
      admin(s, root, action);
      expect(s.products[0]).toMatchObject({ stock: 0, name: "Updated" });
      const count = {
        action: "stock",
        id: "test",
        stock: 2,
        expectedStock: 1,
        reason: "Shelf audit",
      };
      expect(() => admin(s, operator, count)).toThrow("Stock changed");
      admin(s, operator, { ...count, expectedStock: 0 });
      expect(s.products[0].stock).toBe(2);
      expect(adminData(s, operator).customers).toEqual([]);
      expect(adminData(s, operator).prices).toEqual([]);
    });
  });
  it("recomputes payment, rejects missing consent and duplicate lines, snapshots immutable accounting", () => {
    transaction((s) => {
      expect(() => checkout(s, { ...request, expectedTotal: 1 })).toThrow();
      expect(() => checkout(s, { ...request, terms: false })).toThrow();
      expect(() =>
        quote(s, { ...request, items: [...request.items, ...request.items] }),
      ).toThrow();
      expect(() => quote(s, { ...request, country: "XX" })).toThrow();
      const o = checkout(s, { ...request, payment: "failed", total: 1 });
      s.products[0].price = 2400;
      expect(o.items[0].price).toBe(1000);
      expect(o.total).toBe(1495);
      expect(o.tax).toBe(123);
      expect(o.payment).toBe("paid");
    });
  });
  it("rolls back stock and order together and rejects overselling and key reuse", () => {
    expect(() =>
      transaction((s) => {
        checkout(s, request);
        throw Error("rollback");
      }),
    ).toThrow("rollback");
    const order = transaction((s) => checkout(s, request));
    expect(transaction((s) => checkout(s, request)).id).toBe(order.id);
    expect(() =>
      transaction((s) =>
        checkout(s, { ...request, idempotencyKey: "test-0002" }),
      ),
    ).toThrow("stock");
    expect(() =>
      transaction((s) => checkout(s, { ...request, phone: "67890" })),
    ).toThrow("Idempotency");
    transaction((s) => {
      expect(s.products[0].stock).toBe(0);
      expect(s.orders).toHaveLength(1);
      expect(s.movements).toHaveLength(1);
      expect(s.queue.map((e) => e.entity)).toContain("orders");
    });
  });
  it("declines without consuming stock, accepts partial then complete refund, enforces status changes", () => {
    transaction((s) => {
      expect(
        checkout(s, {
          ...request,
          idempotencyKey: "test-fail",
          simulateFailure: true,
        }).payment,
      ).toBe("failed");
      expect(s.products[0].stock).toBe(1);
      checkout(s, request);
      const o = s.orders[0];
      refund(s, o, 1000, "first");
      refund(s, o, 1000, "first");
      expect(o.payment).toBe("partially_refunded");
      expect(() => refund(s, o, 496, "bad")).toThrow();
      refund(s, o, 495, "second");
      expect(o.payment).toBe("refunded");
      expect(() => transition(s, o, "returned")).toThrow();
      transition(s, o, "cancelled");
      transition(s, o, "cancelled");
      expect(s.products[0].stock).toBe(1);
    });
  });
  it("applies coupons, free shipping and weight pricing in cents", () => {
    transaction((s) => {
      s.coupons = [{ code: "TEST", active: true, percent: 25, minimum: 1000 }];
      s.shipping[0].perKg = 150;
      const input = { ...request, coupon: "test" };
      expect(quote(s, input)).toMatchObject({
        discount: 250,
        shipping: 645,
        total: 1395,
      });
      s.shipping[0].freeFrom = 750;
      expect(quote(s, input).total).toBe(750);
      s.coupons[0].active = false;
      expect(() => quote(s, input)).toThrow();
    });
  });
  it("authorizes B2B rates only after approval and respects country + tiers", () => {
    transaction((s) => {
      const u = createCustomer(s, creds.name, creds.email, creds.password);
      const root = owner(s);
      wholesale(s, u, {
        ...address,
        company: "Demo",
        name: u.name,
        email: u.email,
        phone: "12345",
        vat: "DEV",
        registration: "DEMO",
        activity: "QA",
      });
      s.prices = [
        {
          id: "tier",
          productId: "test",
          price: 800,
          role: "wholesale",
          country: "NL",
          minQty: 1,
        },
      ];
      expect(account(s, u).prices).toEqual([]);
      expect(catalog(s, u).products[0].price).toBe(1000);
      expect(() => adminData(s, u)).toThrow();
      expect(() =>
        admin(s, u, {
          action: "saveCustomer",
          id: u.id,
          role: "wholesale",
          suspended: false,
          businessStatus: "approved",
        }),
      ).toThrow();
      admin(s, root, {
        action: "saveCustomer",
        id: u.id,
        role: "wholesale",
        suspended: false,
        businessStatus: "approved",
      });
      expect(quote(s, request, u).subtotal).toBe(800);
      expect(quote(s, { ...request, country: "DE" }, u).subtotal).toBe(1000);
      expect(quote(s, request).subtotal).toBe(1000);
      s.prices[0].minQty = 2;
      expect(quote(s, request, u).subtotal).toBe(1000);
      s.prices[0].caseSize = 3;
      s.products[0].stock = 10;
      const cases = (qty: number) =>
        quote(s, { ...request, items: [{ id: "test", qty }] }, u).subtotal;
      expect(cases(2)).toBe(2000);
      expect(cases(3)).toBe(2400);
      expect(cases(6)).toBe(4800);
    });
  });
  it("uses server sessions, revokes on logout, never returns password hashes and rejects escalation", () => {
    transaction((s) => {
      const { token } = login(s, creds, true);
      const user = actor(s, token)!;
      expect(JSON.stringify(account(s, user))).not.toContain("password");
      expect(auth(s, user).password).not.toContain(creds.password);
      expect(() =>
        admin(s, user, {
          action: "saveRole",
          role: { name: "hacker", permissions: ["roles.edit"] },
        }),
      ).toThrow();
      expect(() =>
        update(
          s,
          user,
          { action: "request", type: "refund", message: "x", orderId: "x" },
          token,
        ),
      ).toThrow();
      logout(s, token);
      expect(actor(s, token)).toBeUndefined();
      expect(() =>
        login(s, { ...creds, password: "wrong-password" }, false),
      ).toThrow();
    });
  });
  it("isolates unpublished content and refuses script links and untrusted images", () => {
    transaction((s) => {
      const root = owner(s);
      const save = (href: string) =>
        admin(s, root, {
          action: "saveSettings",
          draft: true,
          settings: { menu: [{ href, label: { en: "shop" } }] },
        });
      expect(() => save("javascript:alert(1)")).toThrow();
      expect(() => save("//evil.example")).toThrow();
      save("/shop");
      expect(catalog(s).settings.menu).toBeUndefined();
      expect(catalog(s, root, true).settings.menu).toHaveLength(1);
      expect(() =>
        admin(s, root, {
          action: "saveProduct",
          product: { ...s.products[0], image: "https://example.org/test.jpg" },
        }),
      ).toThrow();
    });
  });
  it("verifies timestamped signatures and replays safely, requires stock conflict resolution", () => {
    transaction((s) => {
      const key = "a".repeat(32);
      vi.stubEnv("ERP_WEBHOOK_SECRET", key);
      function signed(id: string, expected: number) {
        const raw = JSON.stringify({
          id,
          event: "inventory.set",
          expected,
          stock: 2,
          productId: "test",
        });
        const ts = String(Math.floor(Date.now() / 1000));
        const headers = new Headers({
          "x-timestamp": ts,
          "x-signature": createHmac("sha256", key)
            .update(ts + "." + raw)
            .digest("hex"),
        });
        expect(() => verified(raw + " ", headers, key)).toThrow();
        return webhook(s, raw, headers);
      }
      expect(signed("evt", 1).ok).toBe(true);
      expect(signed("evt", 1).repeated).toBe(true);
      expect(() => signed("evt2", 1)).toThrow();
      expect(exportEntities(s, "inventory", null).items[0]).toMatchObject({
        stock: 2,
      });
    });
  });
});
