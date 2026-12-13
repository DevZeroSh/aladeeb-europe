import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { GET, POST } from "../src/app/api/[...path]/route";
import { transaction } from "../src/modules/server/db";
import { trackingPath } from "../src/components/customer/validation";

const base = "http://localhost:3100";
const contact = { name: "API test", email: "shopper@example.invalid", phone: "0123456789" };
const credentials = { ...contact, password: "customer-test-password" };
const address = { street: "Street 1", city: "City", postcode: "1000", country: "NL" };
const items = [{ id: "coffee", qty: 1 }];
const checkout = {
  ...contact,
  items,
  address,
  country: "NL",
  idempotencyKey: "test-order",
  shippingId: "standard",
  expectedTotal: 1495,
  terms: true,
  locale: "en",
};

function request(path: string, body?: unknown, cookie = "", origin = base) {
  const method = body ? "POST" : "GET";
  const req = new NextRequest(base + "/api/" + path, {
    method,
    headers: { cookie, origin, host: "localhost:3100", "content-type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const context = { params: Promise.resolve({ path: path.split("?")[0].split("/") }) };
  return (body ? POST : GET)(req, context);
}
async function register() {
  const response = await request("register", credentials);
  expect(response.status).toBe(200);
  const cookie = response.headers.get("set-cookie")!;
  expect(cookie).toMatch(/HttpOnly/i);
  return cookie.split(";")[0];
}
beforeEach(() => {
  vi.stubEnv("LOCAL_DB_PATH", join(mkdtempSync(join(tmpdir(), "aladeeb-customer-")), "test.sqlite"));
  vi.stubEnv("DEV_ADMIN_EMAIL", "");
  transaction((state) => {
    state.seeded = true;
    state.products = [
      {
        id: "coffee",
        name: "Coffee",
        price: 1000,
        slug: "coffee",
        stock: 4,
        description: "",
        category: "coffee",
        image: "/coffee.webp",
      },
    ];
  });
});
afterEach(() => {
  vi.unstubAllEnvs();
});

it("requires a guest tracking token for both the order and its invoice", async () => {
  const order = await (await request("checkout", checkout)).json();
  expect(order.payment).toBe("paid");
  expect(order.token).toBeTruthy();
  const guest = "orders/" + trackingPath(order.id, order.token);
  const unauthorized = await register();
  for (const path of ["orders/" + order.id, "orders/" + order.id + "/invoice"]) {
    expect((await request(path)).status).toBe(404);
    expect((await request(path, undefined, unauthorized)).status).toBe(404);
    expect((await request(path + "?token=bad")).status).toBe(404);
  }
  const snapshot = await (await request(guest)).json();
  expect(snapshot).not.toHaveProperty("token");
  expect(snapshot).not.toHaveProperty("notes");
  const invoice = await request(guest.replace("?", "/invoice?"));
  expect(invoice.headers.get("cache-control")).toContain("no-store");
  expect(await invoice.text()).toContain(order.invoice);
});
it("stores account preferences, empties only purchased items, and accepts a return ticket", async () => {
  const cookie = await register();
  const post = (path: string, body: unknown) => request(path, body, cookie);
  const get = (path: string) => request(path, undefined, cookie);
  expect((await post("account", { action: "profile", name: contact.name, addresses: [address] })).ok).toBe(
    true,
  );
  expect((await post("account", { action: "newsletter", enabled: true })).ok).toBe(true);
  expect((await post("cart", { items, wishlist: ["coffee"] })).ok).toBe(true);
  const order = await (await post("checkout", checkout)).json();
  expect(await (await get("cart")).json()).toEqual({ items: [], wishlist: ["coffee"] });
  expect((await get("orders/" + order.id)).status).toBe(200);
  expect(
    (
      await post("account", {
        action: "request",
        orderId: order.id,
        type: "return",
        message: "Please review",
      })
    ).ok,
  ).toBe(true);
  const data = await (await get("account/export")).json();
  expect(data.addresses).toEqual([address]);
  expect(data.newsletter).toBe(true);
  expect(data.tickets[0].orderId).toBe(order.id);
  expect(data.orders[0].id).toBe(order.id);
  expect((await request("logout", {}, cookie, "https://unauthorized.invalid")).status).toBe(403);
  expect((await post("logout", {})).ok).toBe(true);
  expect((await get("account")).status).toBe(401);
});
