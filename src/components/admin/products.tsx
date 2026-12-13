import Image from "next/image";
import { useState } from "react";
import { FileDown, FileUp, Plus } from "lucide-react";
import { locales, type Product } from "@/lib/types";
import { catalogCsv, download, preview, type ImportPreview } from "@/modules/admin/catalog";
import { AssetField, Dialog, ProductFilter, Save, Search, Table, useOps } from "./ui";

function EditProduct({ initial, close }: { initial?: Product; close: () => void }) {
  const { t, submit, data, can } = useOps();
  const [p, set] = useState<Product>(
    initial || {
      id: crypto.randomUUID(),
      name: "",
      description: "",
      slug: "",
      category: "",
      price: 0,
      image: "",
      stock: 0,
      published: false,
    },
  );
  const fields = {
    name: t("Name", "الاسم"),
    slug: t("URL slug", "معرّف الرابط"),
    category: t("Category ID", "معرف الفئة"),
    sku: "SKU",
    barcode: t("Barcode", "الباركود"),
    group: t("Variant group", "مجموعة الخيارات"),
    roast: t("Roast", "التحميص"),
    grind: t("Grind", "الطحن"),
    origin: t("Origin", "المنشأ"),
    ingredients: t("Ingredients", "المكونات"),
    allergens: t("Allergens", "مسببات الحساسية"),
    nutrition: t("Nutrition", "القيم الغذائية"),
    storage: t("Storage", "التخزين"),
    preparation: t("Preparation", "التحضير"),
    seoTitle: t("SEO title", "عنوان SEO"),
    seoDescription: t("SEO description", "وصف SEO"),
    source: t("Original URL", "الرابط الأصلي"),
  };
  const categories = [
    ...new Set([...data.products.map((v) => v.category), ...Object.keys(data.settings.categories || {})]),
  ];
  return (
    <Dialog title={initial ? t("Edit product", "تعديل منتج") : t("Add product", "إضافة منتج")} close={close}>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          if (await submit({ action: "saveProduct", product: p })) close();
        }}
      >
        <div className="row">
          <label className="check">
            <input
              type="checkbox"
              disabled={!!initial && initial.published !== false && !can("products.delete")}
              checked={p.published !== false}
              onChange={(e) => set({ ...p, published: e.target.checked })}
            />
            {t("Published", "منشور")}
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={!!p.featured}
              onChange={(e) => set({ ...p, featured: e.target.checked })}
            />
            {t("Featured", "مميز")}
          </label>
        </div>
        <div className="cols">
          {(Object.keys(fields) as (keyof typeof fields)[]).slice(0, 6).map((key) => (
            <label key={key}>
              {fields[key]}
              <input
                value={p[key] || ""}
                list={key === "category" ? "product-categories" : undefined}
                pattern={key === "category" || key === "slug" ? "[a-zA-Z0-9_\\-]{1,180}" : undefined}
                onChange={(e) => set({ ...p, [key]: e.target.value || undefined })}
                required={["name", "category", "slug"].includes(key)}
              />
            </label>
          ))}
          <datalist id="product-categories">
            {categories.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </div>
        <p className="subtle">
          {t(
            "Use the same variant group for different sizes or grinds. Each variant has its own SKU, price and stock.",
            "استخدم نفس مجموعة الخيارات للأوزان أو درجات الطحن المختلفة. لكل خيار رمز وسعر ومخزون مستقل.",
          )}
        </p>
        <label>
          {t("Description", "الوصف")}
          <textarea value={p.description} onChange={(e) => set({ ...p, description: e.target.value })} />
        </label>
        <div className="cols">
          <label>
            {t("Price (€)", "السعر (€)")}
            <input
              required
              type="number"
              step=".01"
              min=".01"
              defaultValue={p.price / 100}
              onChange={(e) => set({ ...p, price: Math.round(Number(e.target.value) * 100) })}
            />
          </label>
          <label>
            {t("Compare at (€)", "السعر السابق (€)")}
            <input
              type="number"
              min={(p.price + 1) / 100}
              step=".01"
              defaultValue={p.oldPrice ? p.oldPrice / 100 : ""}
              onChange={(e) =>
                set({ ...p, oldPrice: e.target.value ? Math.round(Number(e.target.value) * 100) : undefined })
              }
            />
          </label>
          <label>
            {t("Weight (g)", "الوزن (غ)")}
            <input
              type="number"
              min="1"
              defaultValue={p.weight}
              onChange={(e) => set({ ...p, weight: Number(e.target.value) || undefined })}
            />
          </label>
          <label>
            {t("Available units", "المخزون المتاح")}
            <input
              type="number"
              min="0"
              required
              disabled={!!initial || !can("inventory.edit")}
              defaultValue={p.stock}
              onChange={(e) => set({ ...p, stock: Number(e.target.value) })}
            />
          </label>
        </div>
        <AssetField
          label={t("Main image", "الصورة الرئيسية")}
          required
          value={p.image}
          change={(image) => set({ ...p, image })}
        />
        <label>
          {t("Gallery · one local path per line", "المعرض · مسار محلي في كل سطر")}
          <textarea
            dir="ltr"
            defaultValue={p.images?.join("\n")}
            onChange={(e) =>
              set({
                ...p,
                images: e.target.value
                  .split("\n")
                  .map((x) => x.trim())
                  .filter(Boolean),
              })
            }
          />
        </label>
        <details>
          <summary>{t("Details & SEO", "التفاصيل ومحركات البحث")}</summary>
          <div className="cols">
            {(Object.keys(fields) as (keyof typeof fields)[]).slice(6).map((key) => (
              <label key={key}>
                {fields[key]}
                <input
                  value={p[key] || ""}
                  onChange={(e) => set({ ...p, [key]: e.target.value || undefined })}
                />
              </label>
            ))}
          </div>
        </details>
        <details>
          <summary>{t("Translations", "الترجمات")}</summary>
          <div className="stack">
            {locales.map((lang) => (
              <div className="cols" key={lang}>
                <label>
                  {fields.name} · {lang.toUpperCase()}
                  <input
                    dir={lang === "ar" ? "rtl" : "ltr"}
                    value={p.names?.[lang] || ""}
                    onChange={(e) => set({ ...p, names: { ...p.names, [lang]: e.target.value } })}
                  />
                </label>
                <label>
                  {t("Description", "الوصف")} · {lang.toUpperCase()}
                  <textarea
                    dir={lang === "ar" ? "rtl" : "ltr"}
                    value={p.descriptions?.[lang] || ""}
                    onChange={(e) =>
                      set({ ...p, descriptions: { ...p.descriptions, [lang]: e.target.value } })
                    }
                  />
                </label>
              </div>
            ))}
          </div>
        </details>
        <Save />
      </form>
    </Dialog>
  );
}

function Import({ close }: { close: () => void }) {
  const { t, data, money, submit, busy } = useOps();
  const [report, set] = useState<ImportPreview>();
  return (
    <Dialog title={t("Import CSV / JSON", "استيراد CSV / JSON")} close={close}>
      <div className="stack">
        <p>
          {t(
            "Use the export format. Prices in cents, weights in grams, local image paths. Match existing items by id, SKU, barcode or slug. Empty cells keep previous values.",
            "استخدم تنسيق التصدير، الأسعار بالسنت والأوزان بالغرام والصور بمسار محلي. تتم مطابقة السجلات بالمعرّف أو SKU أو الباركود أو الرابط. تحفظ الخلايا الفارغة القيم السابقة.",
          )}
        </p>
        <p className="subtle">
          {t(
            "English WooCommerce CSV also accepts simple and variation rows with decimal EUR prices, kg or g weights, category IDs, local images and explicit stock.",
            "يدعم ملف WooCommerce الإنجليزي المنتجات البسيطة والخيارات باليورو العشري والأوزان بالكيلوغرام أو الغرام ومعرّفات الفئات والصور المحلية والمخزون الصريح.",
          )}
        </p>
        <button onClick={() => download("template.csv", catalogCsv([]))}>
          {t("Download template", "تحميل النموذج")}
        </button>
        <input
          type="file"
          accept=".csv,.json"
          aria-label={t("Data file", "ملف البيانات")}
          onChange={async (e) => {
            const file = e.target.files?.[0];
            set(undefined);
            if (!file) return;
            if (file.size > 5_000_000) return set({ updated: 0, products: [], errors: ["Maximum 5 MB"] });
            set(preview(await file.text(), data.products));
          }}
        />
        {report && (
          <>
            <div className="row">
              <strong>
                {report.products.length - report.updated} {t("new", "جديد")}
              </strong>
              <strong>
                {report.updated} {t("updates", "تحديث")}
              </strong>
              <strong>
                {report.errors.length} {t("errors", "أخطاء")}
              </strong>
            </div>
            {report.errors.length > 0 && (
              <>
                <pre role="alert">{report.errors.join("\n")}</pre>
                <button onClick={() => download("errors.txt", report.errors.join("\n"), "text/plain")}>
                  {t("Download errors", "تنزيل الأخطاء")}
                </button>
              </>
            )}
            <Table
              empty={!report.products.length}
              headers={["ID", t("Name", "الاسم"), t("Price", "السعر"), t("Stock", "المخزون")]}
            >
              {report.products.map((p) => (
                <tr key={p.id}>
                  <td>{p.id}</td>
                  <td className="wrap">{p.name}</td>
                  <td>{money(p.price)}</td>
                  <td>{p.stock}</td>
                </tr>
              ))}
            </Table>
            <button
              className="primary"
              disabled={busy || report.errors.length > 0 || !report.products.length}
              onClick={async () => {
                if (await submit({ action: "saveProducts", products: report.products, setStock: true }))
                  close();
              }}
            >
              {t("Confirm import", "تأكيد الاستيراد")}
            </button>
          </>
        )}
      </div>
    </Dialog>
  );
}

export function Products() {
  const { data, can, t, money, submit, busy, lang } = useOps();
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [editing, edit] = useState<Product | null | "new" | "import">(null);
  const [selection, select] = useState<string[]>([]);
  const rows = data.products.filter(
    (p) =>
      (!category || p.category === category) &&
      [p.id, p.name, p.barcode, p.sku, ...Object.values(p.names || {})]
        .join(" ")
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
  const marked = rows.filter((p) => selection.includes(p.id));
  async function bulk(patch: Partial<Product>) {
    if (await submit({ action: "saveProducts", products: marked.map((p) => ({ ...p, ...patch })) }))
      select([]);
  }
  return (
    <div className="panel">
      <div className="spread">
        <div className="row">
          {can("products.export") && (
            <>
              <button onClick={() => download("products.csv", catalogCsv(rows))}>
                <FileDown size={16} />
                CSV
              </button>
              <button
                onClick={() => download("products.json", JSON.stringify(rows, null, 2), "application/json")}
              >
                <FileDown size={16} />
                JSON
              </button>
            </>
          )}
          {(can("products.create") || can("products.edit")) && (
            <button onClick={() => edit("import")}>
              <FileUp size={16} />
              {t("Import", "استيراد")}
            </button>
          )}
        </div>
        {can("products.create") && (
          <button className="primary" onClick={() => edit("new")}>
            <Plus size={16} />
            {t("Add product", "إضافة منتج")}
          </button>
        )}
      </div>
      <div className="toolbar">
        <Search q={q} setQ={setQ} />
        <label>
          {t("Category", "الفئة")}
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">{t("All", "الكل")}</option>
            {[...new Set(data.products.map((p) => p.category))].map((c) => (
              <option value={c} key={c}>
                {data.settings.categories?.[c]?.[lang] || c}
              </option>
            ))}
          </select>
        </label>
      </div>
      {!!marked.length && can("products.edit") && (
        <div className="row">
          <strong>
            {marked.length} {t("selected", "محدد")}
          </strong>
          <button disabled={busy} onClick={() => bulk({ published: true })}>
            {t("Publish", "نشر")}
          </button>
          {can("products.delete") && (
            <button disabled={busy} onClick={() => bulk({ published: false })}>
              {t("Archive", "أرشفة")}
            </button>
          )}
          <button disabled={busy} onClick={() => bulk({ featured: true })}>
            {t("Feature", "تمييز")}
          </button>
          <button disabled={busy} onClick={() => bulk({ featured: false })}>
            {t("Unfeature", "إزالة التمييز")}
          </button>
        </div>
      )}
      <div className="spread">
        <strong>
          {rows.length} {t("products", "منتجات")}
        </strong>
        {can("products.edit") && (
          <label className="check">
            <input
              type="checkbox"
              checked={!!rows.length && marked.length === rows.length}
              onChange={(e) => select(e.target.checked ? rows.map((p) => p.id) : [])}
            />
            {t("Select all", "تحديد الكل")}
          </label>
        )}
      </div>
      <Table
        empty={!rows.length}
        headers={[
          t("Product", "المنتج"),
          "SKU",
          t("Category", "الفئة"),
          t("Price", "السعر"),
          t("Stock", "المخزون"),
          t("Status", "الحالة"),
          "",
        ]}
      >
        {rows.map((p) => (
          <tr key={p.id}>
            <td className="wrap">
              <div className="row">
                {can("products.edit") && (
                  <input
                    type="checkbox"
                    aria-label={p.name}
                    checked={selection.includes(p.id)}
                    onChange={(e) =>
                      select(e.target.checked ? [...selection, p.id] : selection.filter((i) => i !== p.id))
                    }
                  />
                )}
                <Image src={p.image} width={45} height={45} alt="" />
                <strong>{p.names?.[lang] || p.name}</strong>
              </div>
            </td>
            <td>{p.sku || "—"}</td>
            <td>{data.settings.categories?.[p.category]?.[lang] || p.category}</td>
            <td>{money(p.price)}</td>
            <td>{p.stock}</td>
            <td>
              <span className={p.published === false ? "pill warn" : "pill"}>
                {p.published === false ? t("Archived", "مؤرشف") : t("Published", "منشور")}
              </span>
            </td>
            <td>{can("products.edit") && <button onClick={() => edit(p)}>{t("Edit", "تعديل")}</button>}</td>
          </tr>
        ))}
      </Table>
      {editing === "import" ? (
        <Import close={() => edit(null)} />
      ) : (
        editing && <EditProduct initial={editing === "new" ? undefined : editing} close={() => edit(null)} />
      )}
    </div>
  );
}

export function Inventory() {
  const { data, t, date, submit, can, lang } = useOps();
  const [id, change] = useState("");
  const [low, toggle] = useState(false);
  const products = data.products.filter((p) => (!id || p.id === id) && (!low || p.stock <= 5));
  const logs = data.movements.filter((m) => !id || m.productId === id);
  return (
    <div className="stack">
      <div className="panel">
        <div className="toolbar">
          <ProductFilter optional value={id} change={change} />
          <label className="check">
            <input type="checkbox" checked={low} onChange={(e) => toggle(e.target.checked)} />
            {t("Low stock (≤ 5)", "مخزون منخفض (≤ ٥)")}
          </label>
        </div>
        <Table
          headers={[t("Product", "المنتج"), "SKU", t("Available", "متوفر"), t("Adjustment", "تسوية")]}
          empty={!products.length}
        >
          {products.map((p) => (
            <tr key={p.id}>
              <td className="wrap">{p.names?.[lang] || p.name}</td>
              <td>{p.sku || "—"}</td>
              <td>
                <span className={p.stock <= 5 ? "pill warn" : "pill"}>{p.stock}</span>
              </td>
              <td>
                {can("inventory.edit") && (
                  <form
                    className="row"
                    key={p.stock}
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const form = e.currentTarget,
                        values = new FormData(form);
                      if (
                        await submit({
                          action: "stock",
                          id: p.id,
                          expectedStock: p.stock,
                          stock: Number(values.get("units")),
                          reason: String(values.get("reason")),
                        })
                      )
                        form.reset();
                    }}
                  >
                    <input
                      name="units"
                      style={{ width: 85 }}
                      aria-label={t("New quantity", "الكمية الجديدة")}
                      type="number"
                      required
                      min="0"
                      defaultValue={p.stock}
                    />
                    <input
                      name="reason"
                      style={{ width: 160 }}
                      aria-label={t("Reason", "السبب")}
                      required
                      placeholder={t("Reason", "السبب")}
                    />
                    <Save>{t("Update", "تعديل")}</Save>
                  </form>
                )}
              </td>
            </tr>
          ))}
        </Table>
      </div>
      <div className="panel">
        <h2>{t("Stock movements", "حركات المخزون")}</h2>
        <Table
          headers={[
            t("Date", "التاريخ"),
            t("Product", "المنتج"),
            t("Change", "التغيير"),
            t("Reason", "السبب"),
          ]}
          empty={!logs.length}
        >
          {logs.map((m, i) => (
            <tr key={i}>
              <td>{date(m.date)}</td>
              <td className="wrap">{data.products.find((p) => p.id === m.productId)?.name || m.productId}</td>
              <td>{m.delta}</td>
              <td>{m.reason}</td>
            </tr>
          ))}
        </Table>
      </div>
    </div>
  );
}
