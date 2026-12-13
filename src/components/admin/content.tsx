import { useState } from "react";
import Image from "next/image";
import { ArrowDown, ArrowUp, Eye, EyeOff, GripVertical, Trash2 } from "lucide-react";
import { locales, type Locale, type Section, type Settings, type Translated } from "@/lib/types";
import { AssetField, Save, Search, useOps } from "./ui";

const defaults = [
  "hero",
  "categories",
  "featured",
  "story",
  "process",
  "collections",
  "finder",
  "wholesale",
  "newsletter",
].map((type) => ({ id: type, type }));
const colors = ["#241810", "#38251B", "#F7F3EB", "#E6D8C5", "#B9975B", "#FFFFFF"];
const validKey = (key: string) => /^[a-z0-9_-]{1,180}$/.test(key) && !(key in Object.prototype);

function translated(source: Translated | undefined, lang: Locale, text: string) {
  return { ...source, [lang]: text || undefined };
}

export function Content() {
  const { data, t, lang: ui, submit, can, busy, date } = useOps();
  const [s, set] = useState<Settings>(data.draft || data.settings);
  const [lang, change] = useState<Locale>(ui);
  const [page, go] = useState("");
  const [slug, write] = useState("");
  const [type, addType] = useState("text");
  const [category, setCategory] = useState("");
  const [newCategory, setNewCategory] = useState("");
  const sections: Section[] = page ? s.pages?.[page] || [] : s.sections || defaults;
  const editable = can("content.edit");
  const dirty = JSON.stringify(s) !== JSON.stringify(data.draft || data.settings);
  const options: Record<string, string> = {
    hero: t("Hero", "الواجهة الرئيسية"),
    categories: t("Categories", "الفئات"),
    featured: t("Featured products", "منتجات مميزة"),
    story: t("Our story", "قصتنا"),
    process: t("Bean to cup", "من الحبة إلى الفنجان"),
    collections: t("Collections", "المجموعات"),
    finder: t("Coffee finder", "اختيار القهوة"),
    wholesale: t("Wholesale", "الجملة"),
    newsletter: t("Newsletter", "النشرة البريدية"),
    banner: t("Banner", "لافتة"),
    text: t("Text", "نص"),
  };
  const categories = [
    ...new Set([...data.products.map((p) => p.category), ...Object.keys(s.categories || {})]),
  ];
  const dir = lang === "ar" ? "rtl" : "ltr";
  const menu = s.menu || [];
  const preview = "/" + lang + (page ? "/pages/" + page : "") + "?preview=1";
  function replace(rows: Section[]) {
    set(page ? { ...s, pages: { ...s.pages, [page]: rows } } : { ...s, sections: rows });
  }
  function update(i: number, patch: Partial<Section>) {
    replace(sections.map((v, n) => (i === n ? { ...v, ...patch } : v)));
  }
  function move(from: number, to: number) {
    if (from === to || from < 0 || from >= sections.length || to < 0 || to >= sections.length) return;
    const next = sections.slice();
    next.splice(to, 0, ...next.splice(from, 1));
    replace(next);
  }
  function restore(settings: Settings) {
    if (dirty && !confirm(t("Replace unsaved edits?", "استبدال التعديلات غير المحفوظة؟"))) return;
    set(settings);
    go("");
    setCategory("");
  }
  return (
    <div className="stack">
      <div className="panel">
        <div className="spread">
          <div className="row">
            <h2>{t("Site builder", "منشئ الموقع")}</h2>
            <span className={dirty ? "pill warn" : "pill"}>
              {dirty ? t("Unsaved", "غير محفوظ") : data.draft ? t("Draft", "مسودة") : t("Published", "منشور")}
            </span>
          </div>
          <div className="row">
            {editable && (
              <button
                disabled={busy}
                onClick={() => submit({ action: "saveSettings", settings: s, draft: true })}
              >
                {t("Save draft", "حفظ المسودة")}
              </button>
            )}
            {!dirty && (
              <a className="action" href={preview} target="_blank" rel="noopener noreferrer">
                {t("Preview", "معاينة")}
              </a>
            )}
            {editable && (
              <button
                disabled={busy}
                className="primary"
                onClick={() => {
                  if (
                    confirm(t("Publish these local storefront changes?", "نشر التعديلات على المتجر المحلي؟"))
                  )
                    void submit({ action: "saveSettings", settings: s });
                }}
              >
                {t("Publish locally", "نشر محلي")}
              </button>
            )}
          </div>
        </div>
        <p className="subtle">
          {t(
            "Save a draft before previewing. Publication applies to all pages and languages. Empty translations use the store fallback.",
            "احفظ المسودة للمعاينة. النشر يشمل كل الصفحات واللغات. الترجمة الفارغة تستخدم النص البديل للمتجر.",
          )}
        </p>
        <div className="cols">
          <label>
            {t("Content language", "لغة المحتوى")}
            <select value={lang} onChange={(e) => change(e.target.value as Locale)}>
              {locales.map((v) => (
                <option value={v} key={v}>
                  {v.toUpperCase()}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t("Page", "الصفحة")}
            <select value={page} onChange={(e) => go(e.target.value)}>
              <option value="">{t("Home", "الرئيسية")}</option>
              {Object.keys(s.pages || {}).map((v) => (
                <option key={v} value={v}>
                  /pages/{v}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
      <fieldset disabled={!editable} className="stack">
        <div className="panel">
          <details>
            <summary>{t("Store identity & announcements", "الهوية وشريط الإعلانات")}</summary>
            <div className="stack">
              <label>
                {t("Announcement", "الإعلان")} · {lang}
                <input
                  dir={dir}
                  value={s.announcement?.[lang] || ""}
                  onChange={(e) =>
                    set({ ...s, announcement: translated(s.announcement, lang, e.target.value) })
                  }
                />
              </label>
              <AssetField
                label={t("Logo", "الشعار")}
                value={s.logo}
                change={(logo) => set({ ...s, logo: logo || undefined })}
              />
              <div className="cols three">
                <label>
                  {t("Email", "البريد الإلكتروني")}
                  <input
                    type="email"
                    value={s.email || ""}
                    onChange={(e) => set({ ...s, email: e.target.value || undefined })}
                  />
                </label>
                <label>
                  {t("Phone", "الهاتف")}
                  <input
                    type="tel"
                    value={s.phone || ""}
                    onChange={(e) => set({ ...s, phone: e.target.value || undefined })}
                  />
                </label>
                <label>
                  {t("Address", "العنوان")}
                  <input
                    value={s.address || ""}
                    onChange={(e) => set({ ...s, address: e.target.value || undefined })}
                  />
                </label>
              </div>
              <label className="check">
                <input
                  type="checkbox"
                  checked={!!s.subscription}
                  onChange={(e) => set({ ...s, subscription: e.target.checked })}
                />
                {t("Enable monthly subscriptions", "تفعيل الاشتراكات الشهرية")}
              </label>
            </div>
          </details>
          <details>
            <summary>{t("Navigation links", "روابط التنقل")}</summary>
            <div className="stack">
              <p className="subtle">
                {t(
                  "Use internal paths without language prefix, such as /shop.",
                  "استخدم مسارات داخلية دون بادئة اللغة مثل /shop.",
                )}
              </p>
              {menu.map((item, i) => (
                <div className="toolbar" key={i}>
                  <label>
                    {t("Title", "العنوان")} · {lang}
                    <input
                      dir={dir}
                      value={item.label[lang] || ""}
                      onChange={(e) =>
                        set({
                          ...s,
                          menu: menu.map((v, n) =>
                            i === n ? { ...v, label: translated(v.label, lang, e.target.value) } : v,
                          ),
                        })
                      }
                    />
                  </label>
                  <label>
                    {t("Path", "المسار")}
                    <input
                      dir="ltr"
                      value={item.href}
                      onChange={(e) =>
                        set({
                          ...s,
                          menu: menu.map((v, n) => (i === n ? { ...v, href: e.target.value } : v)),
                        })
                      }
                    />
                  </label>
                  <button
                    disabled={!i}
                    className="icon"
                    aria-label={t("Move up", "لأعلى")}
                    onClick={() => {
                      const next = menu.slice();
                      next.splice(i - 1, 0, ...next.splice(i, 1));
                      set({ ...s, menu: next });
                    }}
                  >
                    <ArrowUp size={16} />
                  </button>
                  <button
                    className="danger"
                    onClick={() => set({ ...s, menu: menu.filter((_, n) => i !== n) })}
                  >
                    {t("Remove", "حذف")}
                  </button>
                </div>
              ))}
              <button onClick={() => set({ ...s, menu: [...menu, { label: {}, href: "/" }] })}>
                {t("Add link", "إضافة رابط")}
              </button>
            </div>
          </details>
          <details>
            <summary>{t("Categories & translations", "التصنيفات والترجمات")}</summary>
            <div className="stack">
              <div className="toolbar">
                <label>
                  {t("New category ID", "معرف الفئة الجديدة")}
                  <input dir="ltr" value={newCategory} onChange={(e) => setNewCategory(e.target.value)} />
                </label>
                <button
                  disabled={!validKey(newCategory) || categories.includes(newCategory)}
                  onClick={() => {
                    set({ ...s, categories: { ...s.categories, [newCategory]: {} } });
                    setCategory(newCategory);
                    setNewCategory("");
                  }}
                >
                  {t("Add category", "إضافة فئة")}
                </button>
              </div>
              <div className="cols">
                <label>
                  {t("Category", "الفئة")}
                  <select value={category} onChange={(e) => setCategory(e.target.value)}>
                    <option value="">—</option>
                    {categories.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </label>
                {category && (
                  <label>
                    {t("Category label", "اسم الفئة")} · {lang}
                    <input
                      dir={dir}
                      value={s.categories?.[category]?.[lang] || ""}
                      onChange={(e) =>
                        set({
                          ...s,
                          categories: {
                            ...s.categories,
                            [category]: translated(s.categories?.[category], lang, e.target.value),
                          },
                        })
                      }
                    />
                  </label>
                )}
              </div>
            </div>
          </details>
          <details>
            <summary>{t("Custom pages", "صفحات مخصصة")}</summary>
            <div className="toolbar">
              <label>
                {t("New page slug", "رابط الصفحة الجديدة")}
                <input dir="ltr" value={slug} onChange={(e) => write(e.target.value)} />
              </label>
              <button
                disabled={!validKey(slug) || !!s.pages?.[slug]}
                onClick={() => {
                  set({ ...s, pages: { ...s.pages, [slug]: [{ type: "text", id: crypto.randomUUID() }] } });
                  go(slug);
                  write("");
                }}
              >
                {t("Create page", "إنشاء صفحة")}
              </button>
              {page && (
                <button
                  className="danger"
                  onClick={() => {
                    if (!confirm(t("Remove this page?", "حذف الصفحة؟"))) return;
                    const pages = { ...s.pages };
                    delete pages[page];
                    set({ ...s, pages });
                    go("");
                  }}
                >
                  {t("Delete", "حذف")} · {page}
                </button>
              )}
            </div>
          </details>
          <details>
            <summary>{t("Version history", "سجل النسخ")}</summary>
            <div className="stack">
              <button onClick={() => restore(data.settings)}>
                {t("Load current published version", "تحميل النسخة المنشورة")}
              </button>
              {data.versions.map((v, i) => (
                <div className="spread" key={i}>
                  <span>{date(v.date)}</span>
                  <button onClick={() => restore(v.settings)}>
                    {t("Restore to editor", "استعادة إلى المحرر")}
                  </button>
                </div>
              ))}
            </div>
          </details>
        </div>
        <div className="panel">
          <div className="toolbar">
            <label>
              {t("Section type", "نوع القسم")}
              <select value={type} onChange={(e) => addType(e.target.value)}>
                {Object.entries(options).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <button
              className="primary"
              disabled={sections.length >= 60}
              onClick={() => replace([...sections, { id: crypto.randomUUID(), type }])}
            >
              {t("Add section", "إضافة قسم")}
            </button>
          </div>
          {sections.map((item, i) => (
            <div
              className="panel"
              key={item.id}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                move(
                  sections.findIndex((v) => v.id === e.dataTransfer.getData("application/section")),
                  i,
                );
              }}
            >
              <div className="spread">
                <div className="row">
                  <span
                    draggable
                    style={{ cursor: "grab" }}
                    onDragStart={(e) => e.dataTransfer.setData("application/section", item.id)}
                  >
                    <GripVertical size={20} />
                  </span>
                  <h3>
                    {i + 1}. {options[item.type] || item.type}
                  </h3>
                  {item.hidden && <span className="pill warn">{t("Hidden", "مخفي")}</span>}
                </div>
                <div className="row">
                  <button
                    className="icon"
                    disabled={i === 0}
                    aria-label={t("Move up", "لأعلى")}
                    onClick={() => move(i, i - 1)}
                  >
                    <ArrowUp size={16} />
                  </button>
                  <button
                    className="icon"
                    disabled={i === sections.length - 1}
                    aria-label={t("Move down", "لأسفل")}
                    onClick={() => move(i, i + 1)}
                  >
                    <ArrowDown size={16} />
                  </button>
                  <button
                    className="icon"
                    aria-label={item.hidden ? t("Show", "إظهار") : t("Hide", "إخفاء")}
                    onClick={() => update(i, { hidden: !item.hidden })}
                  >
                    {item.hidden ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                  <button
                    className="danger icon"
                    aria-label={t("Delete section", "حذف القسم")}
                    onClick={() => replace(sections.filter((v) => v !== item))}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
              <details>
                <summary>
                  {t("Edit section", "تعديل القسم")} · {lang}
                </summary>
                <div className="stack">
                  <label>
                    {t("Title", "العنوان")}
                    <input
                      dir={dir}
                      value={item.title?.[lang] || ""}
                      onChange={(e) => update(i, { title: translated(item.title, lang, e.target.value) })}
                    />
                  </label>
                  <label>
                    {t("Text", "النص")}
                    <textarea
                      dir={dir}
                      value={item.subtitle?.[lang] || ""}
                      onChange={(e) =>
                        update(i, { subtitle: translated(item.subtitle, lang, e.target.value) })
                      }
                    />
                  </label>
                  <div className="cols">
                    <label>
                      {t("Button", "نص الزر")}
                      <input
                        dir={dir}
                        value={item.button?.[lang] || ""}
                        onChange={(e) => update(i, { button: translated(item.button, lang, e.target.value) })}
                      />
                    </label>
                    <label>
                      {t("Internal path", "مسار داخلي")}
                      <input
                        dir="ltr"
                        placeholder="/shop"
                        value={item.href || ""}
                        onChange={(e) => update(i, { href: e.target.value || undefined })}
                      />
                    </label>
                    <AssetField
                      label={t("Image", "الصورة")}
                      value={item.image}
                      change={(image) => update(i, { image: image || undefined })}
                    />
                    <label>
                      {t("Background", "الخلفية")}
                      <select
                        value={item.color || ""}
                        onChange={(e) => update(i, { color: e.target.value || undefined })}
                      >
                        <option value="">{t("Default", "افتراضي")}</option>
                        {colors.map((v) => (
                          <option
                            value={v}
                            key={v}
                            style={{ background: v, color: colors.indexOf(v) < 2 ? "white" : "black" }}
                          >
                            {v}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  {item.type === "featured" && (
                    <details>
                      <summary>{t("Select products", "اختيار المنتجات")}</summary>
                      {data.products.map((p) => (
                        <label key={p.id} className="check">
                          <input
                            type="checkbox"
                            checked={item.products?.includes(p.id) || false}
                            onChange={(e) =>
                              update(i, {
                                products: e.target.checked
                                  ? [...(item.products || []), p.id]
                                  : item.products?.filter((id) => p.id !== id),
                              })
                            }
                          />
                          {p.names?.[lang] || p.name}
                        </label>
                      ))}
                    </details>
                  )}
                </div>
              </details>
            </div>
          ))}
        </div>
        {editable && (
          <button
            className="primary"
            disabled={busy}
            onClick={() => submit({ action: "saveSettings", settings: s, draft: true })}
          >
            {t("Save draft", "حفظ المسودة")}
          </button>
        )}
      </fieldset>
    </div>
  );
}

export function Library() {
  const { data, t, can, busy, submit, upload } = useOps();
  const [q, setQ] = useState("");
  const files = data.media.filter((m) =>
    [m.alt, m.folder, m.url].join(" ").toLowerCase().includes(q.toLowerCase().trim()),
  );
  return (
    <div className="stack">
      {can("media.create") && (
        <form
          className="panel"
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            if (await upload(new FormData(form))) form.reset();
          }}
        >
          <h2>{t("Upload an image", "رفع صورة")}</h2>
          <div className="toolbar">
            <label className="wide">
              {t("Image", "الصورة")}
              <input type="file" required name="file" accept="image/png,image/jpeg,image/webp,image/avif" />
            </label>
            <label>
              {t("Folder", "المجلد")}
              <input required name="folder" defaultValue="store" />
            </label>
            <label>
              {t("Alt text", "النص البديل")}
              <input name="alt" maxLength={300} required />
            </label>
            <label>
              {t("Max side (px)", "أقصى بُعد (بكسل)")}
              <input name="width" type="number" min={80} max={3000} defaultValue={2000} required />
            </label>
            <Save>{t("Upload", "رفع")}</Save>
          </div>
        </form>
      )}
      <div className="panel">
        <Search q={q} setQ={setQ} />
        {!files.length && <p className="empty">{t("No files found", "لا يوجد ملفات")}</p>}
        <div className="gallery">
          {files.map((m) => (
            <div className="panel" key={m.id}>
              <Image
                src={m.url}
                width={300}
                height={200}
                style={{ height: 170, objectFit: "contain" }}
                alt={m.alt}
              />
              <strong>
                {m.folder} · {m.alt}
              </strong>
              <input
                readOnly
                onFocus={(e) => e.target.select()}
                aria-label={t("Image path", "مسار الصورة")}
                dir="ltr"
                value={m.url}
              />
              {can("media.delete") && (
                <button
                  className="danger"
                  disabled={busy}
                  onClick={() => {
                    if (confirm(t("Delete this file?", "حذف الملف؟")))
                      void submit({ action: "deleteMedia", id: m.id });
                  }}
                >
                  {t("Delete", "حذف")}
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
