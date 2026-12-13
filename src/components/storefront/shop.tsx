"use client";
import { useSearchParams, usePathname } from "next/navigation";
import {
  Grid2X2,
  List,
  Search,
  SlidersHorizontal,
  X,
  ArrowRight,
  ArrowLeft,
} from "lucide-react";
import { useState } from "react";
import Link from "next/link";
import { Crumbs, Grid } from "./products";
import { useShop } from "@/lib/shop";
import { useCart } from "@/stores/cart";
import { matches, label, category } from "@/lib/catalog";
import { Button } from "@/components/ui/button";
export function Catalog({
  wishlist = false,
  sales = {},
}: {
  wishlist?: boolean;
  sales?: Record<string, number>;
}) {
  const { locale, t, settings, products } = useShop();
  const saved = useCart((s) => s.wishlist);
  const params = useSearchParams();
  const path = usePathname();
  const get = (key: string) => params.get(key) || "";
  const [expanded, expand] = useState(false);
  function update(key: string, value: string) {
    const search = new URLSearchParams(window.location.search);
    if (value) search.set(key, value);
    else search.delete(key);
    if (key !== "page") search.delete("page");
    window.history.replaceState(
      null,
      "",
      path + (search.size ? "?" + search : ""),
    );
    if (key === "page") window.scrollTo({ top: 0, behavior: "smooth" });
  }
  const title = wishlist ? label(locale, "wishlist") : label(locale, "shop");
  const query = get("q"),
    cat = get("category"),
    sort = get("sort");
  const matchesAll = products.filter(
    (p) =>
      (!wishlist || saved.includes(p.id)) &&
      (!cat || p.category === cat) &&
      (!query || matches(p, query)) &&
      (!get("stock") || p.stock > 0) &&
      (!get("min") || p.price >= Number(get("min")) * 100) &&
      (!get("max") || p.price <= Number(get("max")) * 100) &&
      (!get("weight") || p.weight === Number(get("weight"))) &&
      (!get("grind") || p.grind === get("grind")) &&
      (!get("roast") || p.roast === get("roast")),
  );
  if (sort === "price") matchesAll.sort((a, b) => a.price - b.price);
  if (sort === "desc") matchesAll.sort((a, b) => b.price - a.price);
  if (sort === "new")
    matchesAll.sort((a, b) =>
      b.id.localeCompare(a.id, undefined, { numeric: true }),
    );
  if (sort === "sold")
    matchesAll.sort((a, b) => (sales[b.id] || 0) - (sales[a.id] || 0));
  const pages = Math.ceil(matchesAll.length / 12);
  const page =
    Math.min(pages, Math.max(1, Math.floor(Number(get("page")) || 1))) || 1;
  const all = t("All", "الكل", "Alle", "Alles", "Tous", "Tümü");
  const choose = (
    key: string,
    text: string,
    options: string[],
    format = (x: string) => x,
  ) => (
    <label>
      {text}
      <select
        className="input"
        value={get(key)}
        onChange={(e) => update(key, e.target.value)}
      >
        <option value="">{all}</option>
        {options.map((x) => (
          <option key={x} value={x}>
            {format(x)}
          </option>
        ))}
      </select>
    </label>
  );
  const unique = (field: "weight" | "category" | "roast" | "grind") =>
    Array.from(
      new Set(products.map((p) => String(p[field] || "")).filter(Boolean)),
    );
  const list = get("view") === "list";
  const filters = t(
    "Filters",
    "الفلاتر",
    "Filter",
    "Filters",
    "Filtres",
    "Filtreler",
  );
  return (
    <div className="frame shop">
      <Crumbs title={title} />
      <h1 className="display">
        {cat ? category(cat, locale, settings) : title}{" "}
        <sup>{matchesAll.length}</sup>
      </h1>
      <div className="toolbar">
        <button
          className="filtertoggle"
          aria-expanded={expanded}
          onClick={() => expand(!expanded)}
        >
          <SlidersHorizontal size={17} />
          {filters}
        </button>
        <div className="searchfield">
          <Search size={18} />
          <input
            aria-label={label(locale, "search")}
            type="search"
            placeholder={label(locale, "search")}
            value={query}
            onChange={(e) => update("q", e.target.value)}
          />
        </div>
        <select
          aria-label="Sort"
          value={sort}
          onChange={(e) => update("sort", e.target.value)}
        >
          <option value="">{label(locale, "featured")}</option>
          <option value="new">
            {t(
              "Newest",
              "الأحدث",
              "Neueste",
              "Nieuwste",
              "Nouveautés",
              "En yeni",
            )}
          </option>
          <option value="price">€ ↑</option>
          <option value="desc">€ ↓</option>
          {Object.keys(sales).length > 0 && (
            <option value="sold">
              {t(
                "Best selling",
                "الأكثر مبيعاً",
                "Bestseller",
                "Bestverkocht",
                "Meilleures ventes",
                "Çok satanlar",
              )}
            </option>
          )}
        </select>
        <button
          aria-label="Grid"
          aria-pressed={!list}
          onClick={() => update("view", "")}
        >
          <Grid2X2 size={19} />
        </button>
        <button
          aria-label="List"
          aria-pressed={list}
          onClick={() => update("view", "list")}
        >
          <List size={21} />
        </button>
      </div>
      <div className={"filterarea " + (expanded ? "expanded" : "")}>
        {choose(
          "category",
          label(locale, "categories"),
          unique("category"),
          (c) => category(c, locale, settings),
        )}
        {choose(
          "weight",
          t("Weight", "الوزن", "Gewicht", "Gewicht", "Poids", "Ağırlık"),
          unique("weight").sort((a, b) => +a - +b),
          (w) => w + " g",
        )}
        {choose(
          "roast",
          t(
            "Roast",
            "التحميص",
            "Röstung",
            "Branding",
            "Torréfaction",
            "Kavurma",
          ),
          unique("roast"),
        )}
        {choose(
          "grind",
          t("Grind", "الطحن", "Mahlgrad", "Maling", "Mouture", "Öğütme"),
          unique("grind"),
        )}
        {["min", "max"].map((k, i) => (
          <label key={k}>
            {i ? t("Max €", "حتى €") : t("Min €", "من €")}
            <input
              type="number"
              min="0"
              step=".01"
              className="input"
              value={get(k)}
              onChange={(e) => update(k, e.target.value)}
            />
          </label>
        ))}
        <label>
          <input
            type="checkbox"
            checked={!!get("stock")}
            onChange={(e) => update("stock", e.target.checked ? "1" : "")}
          />{" "}
          {t(
            "In stock",
            "متوفر",
            "Auf Lager",
            "Op voorraad",
            "En stock",
            "Stokta",
          )}
        </label>
      </div>
      {params.size > 0 && (
        <button
          className="reset"
          onClick={() => window.history.replaceState(null, "", path)}
        >
          <X size={15} />
          {t(
            "Reset",
            "إعادة تعيين",
            "Zurücksetzen",
            "Wissen",
            "Réinitialiser",
            "Sıfırla",
          )}
        </button>
      )}
      {matchesAll.length ? (
        <Grid
          catalog
          list={list}
          products={matchesAll.slice((page - 1) * 12, page * 12)}
        />
      ) : (
        <div className="empty">
          <h2>
            {t(
              "No products here",
              "لا توجد منتجات",
              "Keine Produkte",
              "Geen producten",
              "Aucun produit",
              "Ürün yok",
            )}
          </h2>
          <Button asChild>
            <Link href={"/" + locale + "/shop"}>{label(locale, "shop")}</Link>
          </Button>
        </div>
      )}
      {pages > 1 && (
        <nav className="pagination">
          <button
            disabled={page === 1}
            aria-label="Previous"
            onClick={() => update("page", String(page - 1))}
          >
            <ArrowLeft />
          </button>
          {Array.from({ length: pages }, (_, i) => (
            <button
              key={i}
              aria-current={page === i + 1}
              onClick={() => update("page", String(i + 1))}
            >
              {i + 1}
            </button>
          ))}
          <button
            disabled={page === pages}
            aria-label="Next"
            onClick={() => update("page", String(page + 1))}
          >
            <ArrowRight />
          </button>
        </nav>
      )}
    </div>
  );
}
