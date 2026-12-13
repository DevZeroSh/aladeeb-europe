import { expect, test, type Page } from "@playwright/test";
import redirects from "../../docs/redirects.json";
test("legacy URLs resolve without exposing query strings", async ({
  request,
}) => {
  for (const [path, target] of Object.entries(redirects)) {
    const response = await request.get(path + "?ref=old", { maxRedirects: 0 });
    expect(response.status()).toBe(301);
    const location = new URL(response.headers().location, response.url());
    expect(location.pathname).toBe(target);
    expect(location.search).toBe("");
  }
});
async function check(page: Page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(
      Array.from(document.querySelectorAll<HTMLImageElement>("main img"))
        .slice(0, 5)
        .map((img) => {
          img.loading = "eager";
          return img.decode();
        }),
    );
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
}
test("responsive home, category navigation, RTL and LTR", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  for (const width of [1920, 1440, 1280, 1024, 768, 390, 360]) {
    await page.setViewportSize({
      width,
      height: width < 700 ? 844 : width === 1920 ? 1080 : 960,
    });
    for (const locale of ["en", "ar"]) {
      await page.goto("/" + locale);
      await expect(page.locator("html")).toHaveAttribute(
        "dir",
        locale === "ar" ? "rtl" : "ltr",
      );
      await check(page);
      await page.screenshot({
        path: "docs/screenshots/" + locale + "-home-" + width + ".png",
        animations: "disabled",
      });
      if (width === 1440 || width === 390) {
        await page.evaluate(async () => {
          await Promise.all(
            [...document.images].map((img) => {
              img.loading = "eager";
              return img.decode();
            }),
          );
        });
        await page.screenshot({
          path: "docs/screenshots/" + locale + "-home-" + width + "-full.png",
          fullPage: true,
          animations: "disabled",
        });
      }
    }
  }
  expect(errors).toEqual([]);
  await page.locator(".hamburger").click();
  await page.locator('.mobilenav a[href="/ar/shop"]').click();
  await expect(page.locator(".product-card")).toHaveCount(12);
  await page.locator(".filtertoggle").click();
  await page
    .locator(".filterarea select")
    .first()
    .selectOption("turkish-coffee");
  await expect(page).toHaveURL(/category=turkish-coffee/);
  await check(page);
  await page.screenshot({ path: "docs/screenshots/ar-shop.png" });
  await page.locator(".product-card h2 a").first().click();
  await expect(page.locator(".details h1")).toBeVisible();
  await check(page);
  await page.screenshot({ path: "docs/screenshots/ar-product.png" });
});
test("menu, filters, typo search, quick view, variants, cart and wishlist", async ({
  page,
}) => {
  await page.goto("/en");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.locator(".hero h1")).toContainText("Turkish");
  await page.locator(".navitem button").first().click();
  await page.locator(".mega a").first().click();
  await expect(page).toHaveURL(/category=turkish-coffee/);
  await page.getByLabel("List", { exact: true }).click();
  await expect(page.locator(".listview")).toBeVisible();
  await page.getByLabel("Grid", { exact: true }).click();
  await page.locator(".filterarea select").nth(1).selectOption("500");
  await page.locator(".toolbar select").selectOption("price");
  await page.reload();
  await expect(page.locator(".product-card")).toHaveCount(4);
  await check(page);
  await page.screenshot({ path: "docs/screenshots/shop.png" });
  await page.locator(".quick").first().click();
  await expect(page.locator(".modal .details")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.locator(".tools button[aria-label=Search]").click();
  await page.locator(".modal input").fill("cardamom");
  await page.locator('.modal a[href*="turkish-cardamom-500g"]').first().click();
  await expect(page.locator(".details h1")).toContainText("Cardamom");
  await check(page);
  await page.screenshot({ path: "docs/screenshots/product.png" });
  await page.locator(".variants a").filter({ hasText: "200 g" }).click();
  await expect(page).toHaveURL(/200g/);
  await page.locator(".details .like").click();
  await page.locator(".buyrow [data-slot]").click();
  await expect(page.locator(".cu-drawer")).toBeVisible();
  await page.locator(".cu-drawer .cu-counter button").last().click();
  await expect(page.locator(".cu-counter output")).toHaveText("2");
  await expect(page.locator(".cu-drawer-end strong").last()).not.toHaveText(
    "—",
  );
  await page.screenshot({ path: "docs/screenshots/cart.png" });
  await page.keyboard.press("Escape");
  await page.goto("/en/wishlist");
  await expect(page.locator(".product-card")).toHaveCount(1);
  await page.goto("/en/shop?q=cardamom");
  await page.locator(".searchfield input").fill("cardamon");
  await expect(page.locator(".product-card").first()).toBeVisible();
  await page.locator(".searchfield input").fill("ALADEEB0029");
  await expect(page.locator(".product-card")).toHaveCount(1);
});
test("other languages, contact and newsletter", async ({ page }) => {
  for (const l of ["de", "nl", "fr", "tr"]) {
    await page.goto("/" + l);
    await expect(page.locator("html")).toHaveAttribute("lang", l);
    await check(page);
  }
  await page.goto("/en");
  await page.locator(".mailing input[type=email]").fill("example@example.test");
  await page.locator(".mailing input[type=checkbox]").check();
  await page.locator(".mailing button").click();
  await expect(page.locator(".block-newsletter")).toContainText("subscribed");
  for (const p of [
    "contact",
    "about",
    "collections",
    "terms",
    "privacy",
    "returns",
    "shipping",
    "faq",
    "coffee",
  ]) {
    const res = await page.goto("/en/" + p);
    expect(res?.status()).toBe(200);
    if (p === "contact") {
      await page.fill("main input[name=name]", "Test buyer");
      await page.fill("main input[name=email]", "test@example.test");
      await page.fill("main textarea", "Request about coffee packaging");
      await page.locator("main button[type=submit]").click();
      await expect(page.locator(".info-receipt")).toBeVisible();
    }
    await expect(page.locator("main")).not.toBeEmpty();
  }
});
