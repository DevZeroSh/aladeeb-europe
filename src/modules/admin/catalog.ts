import Papa from "papaparse";
import { z } from "zod";
import { locales, type Product } from "../../lib/types";

const identifier = z.string().regex(/^[a-z0-9_-]{1,180}$/i);
const path = z
  .string()
  .max(500)
  .regex(/^\/(?!\/)(?!.*\.\.)[\w./-]+$/);
const translations = z.partialRecord(z.enum(locales), z.string());
const schema = z
  .object({
    id: identifier,
    slug: identifier,
    name: z.string().trim().min(1).max(200),
    names: translations.optional(),
    description: z.string().default(""),
    descriptions: translations.optional(),
    category: identifier,
    image: path,
    images: z.array(path).max(40).optional(),
    price: z.number().int().positive(),
    oldPrice: z.number().int().positive().optional(),
    weight: z.number().positive().optional(),
    sku: z.string().optional(),
    barcode: z.string().optional(),
    stock: z.number().int().nonnegative(),
    featured: z.boolean().optional(),
    published: z.boolean().optional(),
    group: z.string().optional(),
    roast: z.string().optional(),
    grind: z.string().optional(),
    ingredients: z.string().optional(),
    nutrition: z.string().optional(),
    allergens: z.string().optional(),
    origin: z.string().optional(),
    storage: z.string().optional(),
    preparation: z.string().optional(),
    seoTitle: z.string().optional(),
    seoDescription: z.string().optional(),
    source: z.string().url().startsWith("https://").max(1024).optional(),
  })
  .strict();
const unique = ["id", "sku", "barcode", "slug"] as const;
const numeric = ["stock", "price", "oldPrice", "weight"];
const flags = ["featured", "published"];
const nested = ["names", "descriptions", "images"];

// Woo exports use decimal currency and kg by default. Never fetch images from a CSV URL.
function wooRow(row: Record<string, unknown>) {
  function cell(key: string) {
    return String(row[key] ?? "").trim();
  }
  function cents(value: string) {
    if (!/^\d+([.,]\d{1,2})?$/.test(value)) throw Error("Expected decimal EUR price");
    return Math.round(Number(value.replace(",", ".")) * 100);
  }
  const type = cell("Type");
  if (type && !["simple", "variation"].includes(type)) throw Error("Expected simple or variation row");
  const images = cell("Images")
    .split(",")
    .map((path) => path.trim())
    .filter(Boolean);
  if (images.some((value) => !path.safeParse(value).success))
    throw Error("Upload images first and provide local paths");
  const regular = cell("Regular price");
  const sale = cell("Sale price");
  const id = cell("ID");
  const weight = cell("Weight (kg)");
  const title = cell("Name");
  const category = cell("Categories")
    .split(",")[0]
    .split(">")
    .pop()
    ?.trim()
    .toLowerCase()
    .replace(/\s+/g, "-");
  return {
    id: id || undefined,
    slug: cell("Slug") || (id ? "wp-" + id : undefined),
    name: title,
    description: cell("Description") || cell("Short description"),
    sku: cell("SKU"),
    barcode: cell("GTIN, UPC, EAN, or ISBN") || cell("Barcode"),
    category,
    price: regular || sale ? cents(sale || regular) : undefined,
    oldPrice: sale && regular ? cents(regular) : undefined,
    stock: cell("Stock"),
    published: cell("Published") ? cell("Published") === "1" : undefined,
    featured: cell("Is featured?") === "1",
    weight: weight ? Math.round(Number(weight.replace(",", ".")) * 1000) : cell("Weight (g)"),
    image: images[0],
    images: images.length ? images : undefined,
    group: cell("Parent").replace(/^id:/, ""),
  };
}

function parseRow(row: Record<string, unknown>) {
  return Object.fromEntries(
    Object.entries(row)
      .filter(([, value]) => value !== "" && value != null)
      .map(([key, original]) => {
        let value = original;
        if (typeof value === "string") {
          if (numeric.includes(key)) value = Number(value);
          else if (flags.includes(key) && /^(true|false|0|1)$/i.test(value))
            value = /^(true|1)$/i.test(value);
          else if (nested.includes(key)) value = JSON.parse(value);
          else if (/^'[=+@\-\t\r]/.test(value)) value = value.slice(1);
        }
        return [key, value];
      }),
  );
}

export type ImportPreview = { products: Product[]; errors: string[]; updated: number };

export function preview(text: string, existing: Product[]): ImportPreview {
  const products: Product[] = [];
  const errors: string[] = [];
  let updated = 0;
  try {
    const input = text.trim();
    if (input.length > 5_000_000) throw Error("Maximum 5 MB");
    let rows: unknown;
    if (/^[[{]/.test(input)) rows = JSON.parse(input);
    else {
      const csv = Papa.parse<Record<string, string>>(input, {
        header: true,
        skipEmptyLines: "greedy",
        transformHeader: (k) => k.trim(),
      });
      if (csv.errors.length)
        throw Error(csv.errors.map((e) => "Line " + ((e.row ?? 0) + 2) + " · " + e.message).join("\n"));
      rows = csv.data;
    }
    if (!Array.isArray(rows) || !rows.length || rows.length > 500) throw Error("Expected 1–500 products");
    const identifiers = new Map<string, string>();
    for (const item of existing) {
      for (const key of unique) if (item[key]) identifiers.set(key + ":" + item[key].toLowerCase(), item.id);
    }
    const batch = new Set<string>();
    rows.forEach((row, index) => {
      try {
        const inputRow = z.record(z.string(), z.unknown()).parse(row);
        const woo = Object.hasOwn(inputRow, "Name") && Object.hasOwn(inputRow, "Regular price");
        const values = parseRow(woo ? wooRow(inputRow) : inputRow);
        const match = unique.flatMap((key) => {
          const value = values[key];
          if (typeof value !== "string" || !value.trim()) return [];
          const id = identifiers.get(key + ":" + value.trim().toLowerCase());
          return id ? [id] : [];
        });
        const id = match[0];
        const previous = existing.find((item) => item.id === id);
        if (previous && woo && !inputRow.Slug) values.slug = previous.slug;
        if (new Set(match).size > 1 || (id && values.id && id !== values.id))
          throw Error("Conflicting id, slug, SKU or barcode");
        const result = schema.safeParse({ ...previous, ...values });
        if (!result.success)
          throw Error(result.error.issues.map((i) => i.path.join(".") + " · " + i.message).join(", "));
        const product = result.data;
        for (const key of unique) {
          const value = product[key];
          if (!value) continue;
          const entry = key + ":" + value.toLowerCase();
          if (batch.has(entry)) throw Error("Duplicate " + entry);
          batch.add(entry);
        }
        products.push(product);
        if (previous) updated++;
      } catch (error) {
        errors.push("#" + (index + 1) + " · " + String(error));
      }
    });
  } catch (error) {
    errors.push(String(error));
  }
  return { products, errors, updated };
}

export function catalogCsv(products: Product[]) {
  const fields = Object.keys(schema.shape);
  return Papa.unparse(
    {
      fields,
      data: products.map((p) =>
        fields.map((key) => {
          const value = p[key as keyof Product];
          return typeof value === "object" ? JSON.stringify(value) : value;
        }),
      ),
    },
    { escapeFormulae: true },
  );
}

export function download(name: string, text: string, mime = "text/csv") {
  const url = URL.createObjectURL(new Blob([text], { type: mime + ";charset=utf-8" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
