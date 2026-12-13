import { expect, test, type Locator, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import type { Order, Quote } from "../../src/modules/server/contracts";
import type { Storefront } from "../../src/lib/types";

const variant = "36159";
test("staff media validates, re-encodes and protects referenced files", async ({
  page,
}) => {
  await staffLogin(page);
  const uploader = "/api/admin/media";
  const invalid = await page.request.post(uploader, {
    multipart: {
      file: {
        name: "example.webp",
        mimeType: "image/webp",
        buffer: Buffer.from("invalid"),
      },
    },
  });
  expect(invalid.status()).toBe(400);
  const response = await page.request.post(uploader, {
    multipart: {
      file: {
        name: "mark.webp",
        mimeType: "image/webp",
        buffer: await (await page.request.get("/brand/mark.webp")).body(),
      },
      alt: "Test",
      folder: "Demo",
    },
  });
  expect(response.status()).toBe(200);
  const { url, id } = await response.json();
  expect((await page.request.get(url)).headers()["content-type"]).toBe(
    "image/webp",
  );
  const change = (data: object) => page.request.post("/api/admin", { data });
  expect(
    (
      await change({
        action: "saveSettings",
        draft: true,
        settings: { logo: url },
      })
    ).ok(),
  ).toBe(true);
  expect((await change({ action: "deleteMedia", id })).status()).toBe(409);
  await change({ action: "saveSettings", draft: true, settings: {} });
  expect((await change({ action: "deleteMedia", id })).ok()).toBe(true);
  expect((await page.request.get(url)).status()).toBe(404);
});
test("guest lines merge once with a saved account cart and survive reload", async ({
  page,
}) => {
  const email = randomUUID() + "@example.test",
    password = randomUUID();
  await page.request.post("/api/register", {
    data: { email, password, name: "Cart buyer" },
  });
  await page.request.post("/api/cart", {
    data: { items: [{ id: variant, qty: 2 }], wishlist: [] },
  });
  await page.request.post("/api/logout", { data: {} });
  await page.goto("/en/product/turkish-cardamom-500g");
  await page.locator(".details .like").click();
  await page.locator(".buyrow [data-slot]").click();
  await expect(page.locator(".cu-drawer")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.goto("/en/account");
  const auth = page.locator(".cu-auth");
  await fillInputs(auth, { email, password });
  await auth.locator('button[type="submit"]').click();
  await expect
    .poll(
      async () => (await (await page.request.get("/api/cart")).json()).items,
    )
    .toEqual([{ id: variant, qty: 3 }]);
  await page.reload();
  await expect(page.locator(".tools .bag span")).toHaveText("3");
  await expect(page.locator(".cu-account")).toBeVisible();
  expect((await (await page.request.get("/api/cart")).json()).wishlist).toEqual(
    [variant],
  );
});
const street = "Test Street 1";
const customer = {
  email: "buyer@example.test",
  name: "Sandbox Buyer",
  phone: "000000000",
};

async function fillInputs(form: Locator, values: Record<string, string>) {
  for (const [field, value] of Object.entries(values)) {
    await form.locator('input[name="' + field + '"]').fill(value);
  }
}

async function staffLogin(page: Page) {
  const password = process.env.ALADEEB_TEST_PASSWORD;
  const email = "admin@example.test";
  if (!email || !password) throw Error("Isolated test credentials missing");
  await page.goto("/admin");
  const form = page.locator(".ops .auth form");
  await fillInputs(form, { email, password });
  await form.getByRole("button", { name: "Sign in" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Overview" }),
  ).toBeVisible();
}

async function checkout(page: Page, decline: boolean) {
  const form = page.locator("form.cu-columns");
  await expect(form.locator('[name="delivery"]').first()).toBeChecked();
  await fillInputs(form, {
    ...customer,
    "address.street": street,
    "address.city": "Amsterdam",
    "address.postcode": "0000 XX",
  });
  await form.locator('input[name="terms"]').check();
  if (decline) await form.locator('input[name="simulateFailure"]').check();
  const response = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/checkout") &&
      response.request().method() === "POST",
  );
  await form.locator('button[type="submit"]').click();
  const result = await response;
  expect(result.status()).toBe(200);
  const order = (await result.json()) as Order;
  await expect(page.locator(".cu-page h1")).toHaveText(
    decline ? "Failed" : "Thank you for your order",
  );
  await expect(
    page.locator(".cu-page").getByText(order.id, { exact: true }),
  ).toBeVisible();
  expect(order.payment).toBe(decline ? "failed" : "paid");
  return { order, body: result.request().postDataJSON() };
}

async function snapshot(page: Page, preview = false) {
  const response = await page.request.get(
    "/api/storefront" + (preview ? "?preview=1" : ""),
  );
  expect(response.ok()).toBeTruthy();
  return (await response.json()) as Storefront;
}

test("guest cart, declined payment, retry, private invoice and partial staff refund", async ({
  page,
  browser,
}) => {
  const product = (await snapshot(page)).products.find((p) => p.id === variant);
  expect(product?.stock).toBeGreaterThan(1);
  await page.addInitScript((id) => {
    if (
      location.pathname !== "/en/cart" ||
      localStorage.getItem("aladeeb-basket")
    )
      return;
    localStorage.setItem(
      "aladeeb-basket",
      JSON.stringify({
        state: { items: [{ id, qty: 1 }], wishlist: [], country: "NL" },
        version: 0,
      }),
    );
  }, variant);
  await page.goto("/en/cart");
  const counter = page.locator(".cu-page .cu-counter");
  await counter.getByRole("button", { name: "Increase quantity" }).click();
  await expect(counter.locator("output")).toHaveText("2");
  await counter.getByRole("button", { name: "Decrease quantity" }).click();
  await expect(counter.locator("output")).toHaveText("1");
  await page.locator('.cu-page a[href="/en/checkout"]').click();
  await expect(
    page.locator('.cu-page [name="delivery"]').first(),
  ).toBeChecked();
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    path: "docs/screenshots/checkout.png",
    fullPage: true,
    animations: "disabled",
  });
  const decline = await checkout(page, true);
  expect(decline.order.invoice).toBeUndefined();
  expect(
    (await snapshot(page)).products.find((p) => p.id === variant)?.stock,
  ).toBe(product!.stock);
  await page.locator('.cu-page a[href="/en/checkout"]').click();
  const { order, body } = await checkout(page, false);
  expect(order.total).toBe(order.subtotal + order.shipping - order.discount);
  expect(order.items[0]).toMatchObject({
    id: variant,
    qty: 1,
    price: product!.price,
  });
  expect(order.token).toBeTruthy();
  const replay = await page.request.post("/api/checkout", { data: body });
  expect((await replay.json()).id).toBe(order.id);
  expect(
    (await snapshot(page)).products.find((p) => p.id === variant)?.stock,
  ).toBe(product!.stock - 1);
  const path = "/api/orders/" + order.id;
  expect((await page.request.get(path)).status()).toBe(404);
  expect((await page.request.get(path + "/invoice?token=wrong")).status()).toBe(
    404,
  );
  const invoiceLink = await page
    .getByRole("link", { name: "View invoice" })
    .getAttribute("href");
  const invoice = await page.request.get(invoiceLink!);
  expect(invoice.status()).toBe(200);
  expect(await invoice.text()).toContain(order.invoice!);

  const admin = await browser.newPage({
    baseURL: test.info().project.use.baseURL,
    viewport: { width: 1440, height: 980 },
  });
  try {
    await staffLogin(admin);
    await admin.screenshot({
      path: "docs/screenshots/admin.png",
      fullPage: true,
      animations: "disabled",
    });
    await admin.locator('a[href="#orders"]').click();
    await admin.getByRole("button", { name: order.id, exact: true }).click();
    const dialog = admin.getByRole("dialog");
    await dialog.locator('input[name="amount"]').fill("0.50");
    admin.once("dialog", (confirmation) => confirmation.accept());
    await dialog.getByRole("button", { name: "Refund mock payment" }).click();
    await expect(
      dialog.getByText("mock.partially_refunded: 50 EUR cents"),
    ).toBeVisible();
    await dialog.getByLabel("Order status").selectOption("shipped");
    await fillInputs(dialog, {
      trackingNumber: "TEST-SHIP-1",
      note: "Internal QA note",
    });
    await dialog.getByRole("button", { name: "Save changes" }).click();
    await expect(dialog).toHaveCount(0);
  } finally {
    await admin.close();
  }
  await page.reload();
  await expect(
    page.getByText("Partially refunded", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText("TEST-SHIP-1", { exact: true })).toBeVisible();
  const status = await page.request.get(path + "?token=" + order.token);
  expect(await status.json()).toMatchObject({
    payment: "partially_refunded",
    refunded: 50,
    status: "shipped",
  });
  expect(await status.text()).not.toContain("Internal QA note");
});

test("registration, sign-out, login, wholesale application, approval and account-specific pricing", async ({
  page,
  browser,
  request,
}) => {
  const email = "trade-" + randomUUID() + "@example.test";
  const password = randomUUID();
  const company = "Sandbox Roastery";
  const name = "Trade applicant";
  await page.goto("/en/account");
  const auth = page.locator("form.cu-auth");
  await auth.locator('button[type="button"]').click();
  await fillInputs(auth, { email, name, password });
  await auth.locator('button[type="submit"]').click();
  const signOut = page
    .locator(".cu-page")
    .getByRole("button", { name: "Sign out" });
  await signOut.click();
  await expect(auth).toBeVisible();
  expect((await page.request.get("/api/account")).status()).toBe(401);
  await fillInputs(auth, { email, password });
  await auth.locator('button[type="submit"]').click();
  await expect(signOut).toBeVisible();
  expect((await page.request.get("/api/admin")).status()).toBe(403);
  await page.locator('.cu-account a[href="/en/wholesale"]').click();
  const form = page.locator(".cu-business form.cu-box");
  await fillInputs(form, {
    company,
    street,
    postcode: "0000 XX",
    city: "Amsterdam",
    phone: customer.phone,
    vat: "TEST-VAT",
    registration: "TEST-REG",
    activity: "Coffee shop",
  });
  await form.locator('[name="country"]').selectOption("NL");
  await form.locator("button.cu-button").click();
  await expect(page.getByText("Pending review", { exact: true })).toBeVisible();
  const pending = await (await page.request.get("/api/account")).json();
  expect(pending.prices).toEqual([]);
  expect(pending.user.role).toBe("customer");
  expect(
    (
      await page.request.post("/api/admin", {
        data: {
          action: "saveCustomer",
          id: pending.user.id,
          role: "wholesale",
          suspended: false,
          businessStatus: "approved",
        },
      })
    ).status(),
  ).toBe(403);
  const admin = await browser.newPage({
    baseURL: test.info().project.use.baseURL,
    viewport: { width: 1440, height: 980 },
  });
  try {
    await staffLogin(admin);
    await admin.locator('a[href="#customers"]').click();
    const row = admin.getByRole("row").filter({ hasText: email });
    await row.getByRole("button", { name }).click();
    const dialog = admin.getByRole("dialog");
    await dialog.getByLabel("Business approval").selectOption("approved");
    await expect(dialog.getByLabel("Account role")).toHaveValue("wholesale");
    await dialog.getByRole("button", { name: "Save changes" }).click();
    await expect(row).toContainText("Approved");
    await admin.locator('a[href="#prices"]').click();
    await admin.getByRole("button", { name: "Add price" }).click();
    await dialog
      .getByRole("combobox", { name: "Product", exact: true })
      .selectOption(variant);
    await dialog
      .getByRole("combobox", { name: "Customer", exact: true })
      .selectOption({ label: email });
    await dialog.getByLabel("Country code").fill("NL");
    await dialog.getByLabel("Minimum units").fill("2");
    await dialog.getByLabel("Unit price").fill("1.23");
    await dialog.getByRole("button", { name: "Save changes" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(row).toContainText("1.23");
  } finally {
    await admin.close();
  }
  await page.reload();
  await expect(
    page.locator(".cu-business").getByText("Approved", { exact: true }),
  ).toBeVisible();
  await expect(page.locator('.cu-bulk input[name="qty"]')).toHaveValue("2");
  const data = { items: [{ id: variant, qty: 2 }], country: "NL" };
  const trade = (await (
    await page.request.post("/api/quote", { data })
  ).json()) as Quote;
  const guest = (await (
    await request.post("/api/quote", { data })
  ).json()) as Quote;
  expect(trade.subtotal).toBe(246);
  expect(guest.subtotal).toBe(
    (await snapshot(page)).products.find((p) => p.id === variant)!.price * 2,
  );
  expect(guest.subtotal).not.toBe(trade.subtotal);
  await form
    .locator('textarea[name="message"]')
    .fill("Test quotation for a wholesale case");
  await form.locator("button.cu-button").click();
  await expect(page.locator(".cu-business aside[role=status]")).toBeVisible();
});

test("site builder draft remains visible only to authorized preview readers", async ({
  page,
  request,
}) => {
  await staffLogin(page);
  await page.locator('a[href="#content"]').click();
  await page
    .getByText("Store identity & announcements", { exact: true })
    .click();
  const text = "Sandbox preview " + randomUUID();
  await page.getByLabel(/Announcement · en/).fill(text);
  await page
    .getByRole("button", { name: "Save draft", exact: true })
    .first()
    .click();
  await expect(page.getByText("Changes saved")).toBeVisible();
  const preview = page.getByRole("link", { name: "Preview", exact: true });
  await expect(preview).toHaveAttribute("href", "/en?preview=1");
  expect((await snapshot(page, true)).settings.announcement?.en).toBe(text);
  expect((await snapshot(page)).settings.announcement?.en).not.toBe(text);
  const visitor = await request.get("/api/storefront?preview=1");
  expect(await visitor.text()).not.toContain(text);
  const popup = page.context().waitForEvent("page");
  await preview.click();
  const previewPage = await popup;
  await expect(previewPage).toHaveURL(/\/en\?preview=1$/);
  await expect(previewPage.locator("body")).toContainText(text);
  await previewPage.close();
});
