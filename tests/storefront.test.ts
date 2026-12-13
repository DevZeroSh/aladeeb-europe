import { it, expect } from "vitest";
import { matches, category, localPath } from "../src/lib/catalog";
import products from "../src/data/products.json";
import redirects from "../docs/redirects.json";
import { locales } from "../src/lib/types";
import { existsSync } from "node:fs";
it("finds multilingual, mistyped and SKU queries", () => {
  const p = products[0];
  for (const q of [
    "cardammon",
    "cardamon",
    "قهوة",
    "الهال",
    "aladeeb0029",
    "Kardamom",
  ])
    expect(matches(p, q)).toBe(true);
  expect(matches(p, "unrelated")).toBe(false);
  expect(category(p.category, "ar")).toBe("القهوة التركية");
  expect(localPath("ar", "/shop")).toBe("/ar/shop");
});
it("pairs each language and legacy link with a unique product and local images", () => {
  expect(new Set(products.map((p) => p.id)).size).toBe(36);
  expect(Object.keys(redirects)).toHaveLength(72);
  for (const p of products) {
    for (const locale of locales) expect(p.names[locale]).toBeTruthy();
    for (const img of p.images) expect(existsSync("public" + img)).toBe(true);
    expect(Number.isInteger(p.price)).toBe(true);
  }
});
