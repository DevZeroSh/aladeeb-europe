import { describe, expect, it } from "vitest";
import { catalogCsv, preview } from "../src/modules/admin/catalog";
import { report } from "../src/modules/admin/reports";
import type { Product } from "../src/lib/types";
import type { Order } from "../src/modules/server/contracts";

const sample: Product = {
  id: "a",
  name: "Test, one",
  names: { ar: "عينة" },
  description: "One\nTwo",
  category: "coffee",
  price: 795,
  stock: 5,
  slug: "sample-one",
  image: "/products/a.webp",
  images: ["/products/b.webp"],
  sku: "A001",
  barcode: "00123",
  featured: false,
  published: true,
};

describe("Admin import", () => {
  it("round-trips multilingual CSV, preserving leading zeroes and money", () => {
    expect(preview(catalogCsv([sample]), [])).toEqual({ products: [sample], errors: [], updated: 0 });
  });
  it("escapes spreadsheet formulas in exports", () => {
    const csv = catalogCsv([{ ...sample, name: "=SUM(A1)" }]);
    expect(csv).toContain("'=SUM");
    expect(preview(csv, []).products[0]?.name).toBe("=SUM(A1)");
  });
  it("maps simple Woo export prices, weights, images and identifiers", () => {
    const csv =
      "ID,Type,Name,SKU,Published,Regular price,Sale price,Weight (kg),Images,Categories,Stock\n123,simple,Sample,S-1,1,9.99,7.25,0.5,/products/one.webp,Turkish Coffee,8";
    expect(preview(csv, []).products[0]).toMatchObject({
      id: "123",
      slug: "wp-123",
      name: "Sample",
      sku: "S-1",
      weight: 500,
      price: 725,
      oldPrice: 999,
      category: "turkish-coffee",
      stock: 8,
      published: true,
    });
    expect(preview(csv.replace("/products/", "https://example.test/"), []).errors[0]).toMatch(/local paths/);
  });
  it("resolves partial changes via SKU without creating a second product", () => {
    expect(preview('[{"sku":"A001","price":399}]', [sample])).toEqual({
      products: [{ ...sample, price: 399 }],
      updated: 1,
      errors: [],
    });
  });
  it("flags conflicts both within the upload and in existing products", () => {
    const conflict = { ...sample, id: "b", slug: "sample-two", barcode: "00124", sku: "A002" };
    expect(preview(JSON.stringify([sample, sample]), []).errors[0]).toMatch(/Duplicate/);
    expect(preview('[{"sku":"A001","barcode":"00124"}]', [sample, conflict]).errors[0]).toMatch(
      /Conflicting/,
    );
  });
  it("rejects malformed JSON, invalid money and external image URLs", () => {
    for (const text of [
      "[",
      "[]",
      '[{"id":"a","price":1.5}]',
      '[{"id":"a","stock":-1}]',
      '[{"id":"a","image":"//invalid"}]',
    ]) {
      expect(preview(text, [sample]).errors.length).toBeGreaterThan(0);
    }
  });
});

describe("Admin reporting", () => {
  it("excludes failed payments and handles partial refunds in cents", () => {
    const o = {
      payment: "partially_refunded",
      status: "completed",
      createdAt: "2026-01-20T12:00:00Z",
      country: "NL",
      subtotal: 500,
      discount: 50,
      shipping: 100,
      total: 550,
      tax: 30,
      refunded: 200,
      items: [{ name: "Coffee", id: "one", qty: 3 }],
    } as Order;
    const stats = report([o, { ...o, payment: "failed", status: "cancelled" }]);
    expect(stats).toMatchObject({
      gross: 500,
      net: 350,
      average: 350,
      completed: 1,
      byCountry: { NL: 350 },
      byPeriod: { "2026-01": 350 },
      byProduct: { "Coffee · one": 3 },
    });
  });
});
