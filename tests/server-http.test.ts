import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET, POST } from "../src/app/api/[...path]/route";
import { transaction } from "../src/modules/server/db";
import sharp from "sharp";

const credentials = {
  email: "admin@local.test",
  password: "sandbox-admin-only",
};
const base = "http://localhost:3000";
async function api(path: string, body?: unknown, cookie = "", origin = base) {
  const form = body instanceof FormData;
  const headers = new Headers({ cookie, origin, host: "localhost:3000" });
  if (!form) headers.set("content-type", "application/json");
  else headers.set("content-length", "5000");
  const req = new NextRequest(base + "/api/" + path, {
    method: body ? "POST" : "GET",
    headers,
    body: form ? body : JSON.stringify(body),
  });
  return (body ? POST : GET)(req, {
    params: Promise.resolve({ path: path.split("?")[0].split("/") }),
  });
}
beforeEach(() => {
  vi.stubEnv(
    "LOCAL_DB_PATH",
    join(mkdtempSync(join(tmpdir(), "aladeeb-http-")), "test.sqlite"),
  );
  vi.stubEnv("DEV_ADMIN_EMAIL", credentials.email);
  vi.stubEnv("DEV_ADMIN_PASSWORD", credentials.password);
  vi.stubEnv("ERP_API_KEY", "");
  transaction((s) => {
    s.seeded = true;
    s.products = [
      {
        id: "test",
        slug: "test",
        stock: 1,
        price: 1000,
        category: "test",
        name: "<test>",
        description: "",
        weight: 200,
        image: "/test.webp",
      },
    ];
  });
});
it("denies cross origin writes, anonymous administration and customer privilege escalation", async () => {
  expect((await api("admin")).status).toBe(401);
  expect((await api("v1/prices")).status).toBe(503);
  expect(
    (await api("login", credentials, "", "https://other.test")).status,
  ).toBe(403);
  const signed = await api("register", {
    ...credentials,
    name: "Buyer",
    email: "buyer@example.org",
    role: "super_admin",
  });
  expect(signed.status).toBe(200);
  expect(signed.headers.get("set-cookie")).toContain("HttpOnly");
  const cookie = signed.headers.get("set-cookie")!.split(";")[0];
  expect((await signed.json()).role).toBe("customer");
  expect((await api("admin", undefined, cookie)).status).toBe(403);
  expect(
    (await api("admin", { action: "saveCoupons", coupons: [] }, cookie)).status,
  ).toBe(403);
  expect(
    (
      await api(
        "cart",
        { items: [{ id: "test", qty: 1 }], wishlist: ["test"] },
        cookie,
      )
    ).status,
  ).toBe(200);
  expect(
    (await (await api("cart", undefined, cookie)).json()).wishlist,
  ).toEqual(["test"]);
  await api("logout", {}, cookie);
  expect((await api("account", undefined, cookie)).status).toBe(401);
});
it("serves order details and escaped invoices to token owner only", async () => {
  const order = { country: "NL", items: [{ id: "test", qty: 1 }] };
  const quote = await (await api("quote", order)).json();
  const checkout = await api("checkout", {
    ...order,
    shippingId: quote.shippingId,
    terms: true,
    address: { street: "Test", city: "Test", country: "NL", postcode: "123" },
    phone: "12345",
    name: "<script>",
    email: "guest@example.org",
    locale: "en",
    idempotencyKey: "testing-key",
    expectedTotal: quote.total,
  });
  expect(checkout.status).toBe(200);
  const { id, token } = await checkout.json();
  expect((await api("orders/" + id)).status).toBe(404);
  expect((await api("orders/" + id + "/invoice?token=bad")).status).toBe(404);
  const invoice = await api("orders/" + id + "/invoice?token=" + token);
  expect(invoice.status).toBe(200);
  expect(await invoice.text()).toContain("&lt;script&gt;");
});
it("re-encodes media, restricts deletion while referenced and avoids secrets in admin payloads", async () => {
  const login = await api("login", credentials);
  const token = login.headers.get("set-cookie")!.split(";")[0];
  const data = await (await api("admin", undefined, token)).json();
  expect(data.user.role).toBe("super_admin");
  expect(data.accounts).toBeUndefined();
  const bytes = await sharp({
    create: { width: 4, height: 4, channels: 3, background: "red" },
  })
    .png()
    .toBuffer();
  const form = new FormData();
  form.set(
    "file",
    new File([new Uint8Array(bytes)], "test.png", { type: "image/png" }),
  );
  const upload = await api("admin/media", form, token);
  expect(upload.status).toBe(200);
  const media = await upload.json();
  const image = await api("media/" + media.id);
  expect(image.headers.get("content-type")).toBe("image/webp");
  const saved = await api(
    "admin",
    { action: "saveSettings", settings: { logo: media.url } },
    token,
  );
  expect(saved.status).toBe(200);
  expect(
    (await api("admin", { action: "deleteMedia", id: media.id }, token)).status,
  ).toBe(409);
});
