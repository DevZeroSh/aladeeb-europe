import { useState } from "react";
import Papa from "papaparse";
import { download } from "@/modules/admin/catalog";
import { operations, resources, type Coupon, type Role, type Shipping } from "@/modules/server/contracts";
import { Dialog, Save, Search, Table, useOps } from "./ui";

export function Campaigns() {
  const { data, t, date, money, can, submit, busy } = useOps();
  const [coupon, edit] = useState<Coupon>();
  const [q, setQ] = useState("");
  const subscribers = data.newsletter.filter((v) => v.email.toLowerCase().includes(q.toLowerCase().trim()));
  return (
    <div className="stack">
      <div className="panel">
        <div className="spread">
          <h2>{t("Coupons", "الكوبونات")}</h2>
          {can("marketing.edit") && (
            <button
              className="primary"
              onClick={() => edit({ code: "", minimum: 0, percent: 10, active: true })}
            >
              {t("Add coupon", "إضافة كوبون")}
            </button>
          )}
        </div>
        <Table
          headers={[
            t("Code", "الرمز"),
            t("Discount", "الخصم"),
            t("Minimum", "الحد الأدنى"),
            t("Expiry", "تاريخ الانتهاء"),
            t("Status", "الحالة"),
            "",
          ]}
          empty={!data.coupons.length}
        >
          {data.coupons.map((c) => (
            <tr key={c.code}>
              <td>{c.code}</td>
              <td>{c.percent}%</td>
              <td>{money(c.minimum)}</td>
              <td>{c.expires || "—"}</td>
              <td>{c.active ? t("Active", "فعال") : t("Disabled", "معطل")}</td>
              <td>
                {can("marketing.edit") && (
                  <div className="row">
                    <button onClick={() => edit(c)}>{t("Edit", "تعديل")}</button>
                    <button
                      className="danger"
                      disabled={busy}
                      onClick={() => {
                        if (confirm(t("Remove coupon?", "حذف الكوبون؟")))
                          void submit({
                            action: "saveCoupons",
                            coupons: data.coupons.filter((v) => v.code !== c.code),
                          });
                      }}
                    >
                      {t("Remove", "حذف")}
                    </button>
                  </div>
                )}
              </td>
            </tr>
          ))}
        </Table>
        {coupon && (
          <Dialog title={t("Coupon", "الكوبون")} close={() => edit(undefined)}>
            <form
              className="stack"
              onSubmit={async (e) => {
                e.preventDefault();
                const form = new FormData(e.currentTarget);
                const updated = {
                  code: String(form.get("code")).trim().toUpperCase(),
                  percent: Number(form.get("percent")),
                  minimum: Math.round(Number(form.get("minimum")) * 100),
                  active: form.has("active"),
                  expires: String(form.get("expires")) || undefined,
                };
                if (
                  await submit({
                    action: "saveCoupons",
                    coupons: [...data.coupons.filter((v) => v.code !== coupon.code), updated],
                  })
                )
                  edit(undefined);
              }}
            >
              <div className="cols">
                <label>
                  {t("Code", "الرمز")}
                  <input name="code" required maxLength={80} defaultValue={coupon.code} />
                </label>
                <label>
                  {t("Discount (%)", "الخصم (%)")}
                  <input
                    name="percent"
                    required
                    type="number"
                    min="1"
                    max="100"
                    defaultValue={coupon.percent}
                  />
                </label>
                <label>
                  {t("Minimum (€)", "الحد الأدنى (€)")}
                  <input
                    name="minimum"
                    required
                    type="number"
                    min="0"
                    step=".01"
                    defaultValue={coupon.minimum / 100}
                  />
                </label>
                <label>
                  {t("Expiry (UTC)", "تاريخ الانتهاء (UTC)")}
                  <input name="expires" type="date" defaultValue={coupon.expires} />
                </label>
                <label className="check">
                  <input name="active" type="checkbox" defaultChecked={coupon.active} />
                  {t("Active", "فعال")}
                </label>
              </div>
              <Save />
            </form>
          </Dialog>
        )}
      </div>
      <div className="panel">
        <h2>{t("Newsletter subscribers", "مشتركو النشرة البريدية")}</h2>
        <div className="toolbar">
          <Search q={q} setQ={setQ} />
          {can("marketing.export") && (
            <button
              disabled={!subscribers.length}
              onClick={() => download("newsletter.csv", Papa.unparse(subscribers, { escapeFormulae: true }))}
            >
              {t("Export CSV", "تصدير CSV")}
            </button>
          )}
        </div>
        <Table
          headers={[t("Email", "البريد الإلكتروني"), t("Language", "اللغة"), t("Date", "التاريخ")]}
          empty={!subscribers.length}
        >
          {subscribers.map((c) => (
            <tr key={c.email}>
              <td>{c.email}</td>
              <td>{c.locale}</td>
              <td>{date(c.date)}</td>
            </tr>
          ))}
        </Table>
      </div>
    </div>
  );
}

export function Delivery() {
  const { data, t, money, can, submit, busy } = useOps();
  const [item, edit] = useState<Shipping>();
  return (
    <div className="panel">
      <div className="spread">
        <h2>{t("Delivery methods", "طرق التوصيل")}</h2>
        {can("settings.edit") && (
          <button
            className="primary"
            onClick={() =>
              edit({
                id: crypto.randomUUID(),
                name: "",
                countries: [],
                cost: 0,
                perKg: 0,
                minimum: 0,
                days: "",
                taxBps: 0,
              })
            }
          >
            {t("Add method", "إضافة طريقة")}
          </button>
        )}
      </div>
      <p className="note">
        {t(
          "Development rates only. Tax is included in the order total. Each started kilogram adds the selected surcharge.",
          "أسعار تجريبية فقط. الضريبة مشمولة في الإجمالي. يضاف الرسم لكل كيلوغرام أو جزء منه.",
        )}
      </p>
      <Table
        headers={[
          t("Method", "طريقة"),
          t("Countries", "الدول"),
          t("Base fee", "الأساس"),
          t("Per kg", "لكل كغ"),
          t("Free from", "مجاني من"),
          t("Minimum", "الحد الأدنى"),
          t("Days", "الأيام"),
          t("Tax", "الضريبة"),
          "",
        ]}
        empty={!data.shipping.length}
      >
        {data.shipping.map((c) => (
          <tr key={c.id}>
            <td>{c.name}</td>
            <td className="wrap">{c.countries.join(", ")}</td>
            <td>{money(c.cost)}</td>
            <td>{money(c.perKg)}</td>
            <td>{c.freeFrom === undefined ? "—" : money(c.freeFrom)}</td>
            <td>{money(c.minimum)}</td>
            <td>{c.days}</td>
            <td>{c.taxBps / 100}%</td>
            <td>
              {can("settings.edit") && (
                <div className="row">
                  <button onClick={() => edit(c)}>{t("Edit", "تعديل")}</button>
                  <button
                    className="danger"
                    disabled={busy}
                    onClick={() => {
                      if (confirm(t("Remove method?", "حذف الطريقة؟")))
                        void submit({
                          action: "saveShipping",
                          shipping: data.shipping.filter((v) => v.id !== c.id),
                        });
                    }}
                  >
                    {t("Remove", "حذف")}
                  </button>
                </div>
              )}
            </td>
          </tr>
        ))}
      </Table>
      {item && (
        <Dialog title={t("Shipping zone", "منطقة الشحن")} close={() => edit(undefined)}>
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              const form = new FormData(e.currentTarget);
              const scale = (name: string) => Math.round(Number(form.get(name)) * 100);
              const row: Shipping = {
                id: item.id,
                name: String(form.get("name")),
                countries: [
                  ...new Set(
                    String(form.get("countries"))
                      .toUpperCase()
                      .split(/[,،\s]+/)
                      .filter(Boolean),
                  ),
                ],
                days: String(form.get("days")),
                cost: scale("cost"),
                perKg: scale("perKg"),
                minimum: scale("minimum"),
                freeFrom: form.get("freeFrom") ? scale("freeFrom") : undefined,
                taxBps: scale("tax"),
              };
              const shipping = data.shipping.some((v) => v.id === row.id)
                ? data.shipping.map((v) => (v.id === row.id ? row : v))
                : [...data.shipping, row];
              if (await submit({ action: "saveShipping", shipping })) edit(undefined);
            }}
          >
            <div className="cols">
              <label>
                {t("Name / carrier", "الاسم أو الناقل")}
                <input name="name" defaultValue={item.name} required />
              </label>
              <label>
                {t("Country codes", "رموز الدول")}
                <input
                  name="countries"
                  placeholder="NL, DE"
                  dir="ltr"
                  defaultValue={item.countries.join(", ")}
                  required
                />
              </label>
              <label>
                {t("Delivery days", "أيام التوصيل")}
                <input name="days" defaultValue={item.days} required />
              </label>
              <label>
                {t("Included tax (%)", "الضريبة المشمولة (%)")}
                <input
                  name="tax"
                  type="number"
                  min="0"
                  max="100"
                  step=".01"
                  defaultValue={item.taxBps / 100}
                  required
                />
              </label>
              <label>
                {t("Base fee (€)", "رسم أساسي (€)")}
                <input name="cost" type="number" min="0" step=".01" defaultValue={item.cost / 100} required />
              </label>
              <label>
                {t("Extra per kg (€)", "لكل كغ إضافي (€)")}
                <input
                  name="perKg"
                  type="number"
                  min="0"
                  step=".01"
                  defaultValue={item.perKg / 100}
                  required
                />
              </label>
              <label>
                {t("Minimum order (€)", "الحد الأدنى للطلب (€)")}
                <input
                  name="minimum"
                  type="number"
                  min="0"
                  step=".01"
                  defaultValue={item.minimum / 100}
                  required
                />
              </label>
              <label>
                {t("Free shipping from (€)", "شحن مجاني من (€)")}
                <input
                  name="freeFrom"
                  type="number"
                  min="0"
                  step=".01"
                  defaultValue={item.freeFrom === undefined ? "" : item.freeFrom / 100}
                />
              </label>
            </div>
            <Save />
          </form>
        </Dialog>
      )}
    </div>
  );
}

export function Access() {
  const { data, t, can, submit } = useOps();
  const [role, edit] = useState<Role>();
  const owner = data.user.role === "super_admin";
  return (
    <div className="panel">
      <div className="spread">
        <h2>{t("Staff roles", "أدوار الموظفين")}</h2>
        {owner && can("roles.create") && (
          <button className="primary" onClick={() => edit({ name: "", permissions: [] })}>
            {t("Create role", "إنشاء دور")}
          </button>
        )}
      </div>
      <p className="subtle">
        {t(
          "Assign roles through Customers. Read access enables navigation to a module. Assign operation permissions separately.",
          "عيّن الأدوار عبر العملاء. تتيح صلاحية القراءة التنقل إلى القسم. تُمنح صلاحيات العمليات بشكل مستقل.",
        )}
      </p>
      <Table empty={!data.roles.length} headers={[t("Role", "الدور"), t("Permissions", "الصلاحيات"), ""]}>
        {data.roles.map((r) => (
          <tr key={r.name}>
            <td>{r.name}</td>
            <td>{r.permissions.length}</td>
            <td>
              <button onClick={() => edit(r)}>
                {owner && r.name !== "super_admin" ? t("Edit", "تعديل") : t("View", "عرض")}
              </button>
            </td>
          </tr>
        ))}
      </Table>
      {role && (
        <Dialog title={t("Permissions", "الصلاحيات")} close={() => edit(undefined)}>
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              const form = new FormData(e.currentTarget);
              if (
                await submit({
                  action: "saveRole",
                  role: {
                    name: String(form.get("name")),
                    permissions: form.getAll("permission").map(String),
                  },
                })
              )
                edit(undefined);
            }}
          >
            <label>
              {t("Role ID", "معرف الدور")}
              <input
                dir="ltr"
                name="name"
                required
                readOnly={!!role.name}
                defaultValue={role.name}
                pattern="[a-zA-Z0-9_\\-]{1,180}"
              />
            </label>
            <Table
              empty={false}
              headers={[
                t("Area", "القسم"),
                t("Read", "قراءة"),
                t("Create", "إنشاء"),
                t("Edit", "تعديل"),
                t("Delete", "حذف"),
                t("Export", "تصدير"),
              ]}
            >
              {resources.map((r) => (
                <tr key={r}>
                  <td>{r}</td>
                  {operations.map((op) => {
                    const key = r + "." + op;
                    return (
                      <td key={op}>
                        <input
                          type="checkbox"
                          name="permission"
                          aria-label={key}
                          disabled={!owner || role.name === "super_admin"}
                          defaultChecked={role.permissions.includes(key)}
                          value={key}
                        />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </Table>
            {owner && role.name !== "super_admin" && <Save />}
          </form>
        </Dialog>
      )}
    </div>
  );
}

export function Integrations() {
  const { data, t, can, date, submit, busy } = useOps();
  const [q, setQ] = useState("");
  const events = data.queue.filter((e) =>
    [e.entity, e.entityId, e.status, e.error].join(" ").toLowerCase().includes(q.toLowerCase().trim()),
  );
  const done = data.queue.filter((v) => ["sent", "completed", "synced", "success"].includes(v.status));
  return (
    <div className="stack">
      <div className="panel">
        <div className="spread">
          <h2>{t("ERP outbox", "صندوق إرسال ERP")}</h2>
          <span className={data.connected ? "pill" : "pill warn"}>
            {data.connected
              ? t("Connected", "متصل")
              : t("Offline · local queue only", "غير متصل · قائمة محلية فقط")}
          </span>
        </div>
        <p>
          {t("Last success", "آخر نجاح")} · {done[0] ? date(done[0].date) : "—"}
        </p>
        <div className="metrics">
          <div className="metric">
            <small>{t("Queued", "في الانتظار")}</small>
            <strong>{data.queue.filter((v) => v.status === "queued").length}</strong>
          </div>
          <div className="metric">
            <small>{t("Failed", "فشل")}</small>
            <strong>{data.queue.filter((v) => v.status === "failed").length}</strong>
          </div>
          <div className="metric">
            <small>{t("Successful", "نجاح")}</small>
            <strong>{done.length}</strong>
          </div>
          <div className="metric">
            <small>{t("Products synced", "منتجات متزامنة")}</small>
            <strong>
              {new Set(done.filter((v) => v.entity === "products").map((v) => v.entityId)).size}
            </strong>
          </div>
          <div className="metric">
            <small>{t("Orders sent", "طلبات مرسلة")}</small>
            <strong>{new Set(done.filter((v) => v.entity === "orders").map((v) => v.entityId)).size}</strong>
          </div>
        </div>
        <div className="toolbar">
          <Search q={q} setQ={setQ} />
          {can("integrations.edit") && (
            <button className="primary" disabled={busy} onClick={() => submit({ action: "sync" })}>
              {t("Queue products and orders", "إدراج المنتجات والطلبات")}
            </button>
          )}
        </div>
        <Table
          empty={!events.length}
          headers={[
            t("Date", "التاريخ"),
            t("Entity", "الكيان"),
            "ID",
            t("Status", "الحالة"),
            t("Attempts", "المحاولات"),
            t("Error", "الخطأ"),
            "",
          ]}
        >
          {events.map((v) => (
            <tr key={v.id}>
              <td>{date(v.date)}</td>
              <td>{v.entity}</td>
              <td>{v.entityId}</td>
              <td>{v.status}</td>
              <td>{v.attempts}</td>
              <td className="wrap">{v.error || "—"}</td>
              <td>
                {can("integrations.edit") && v.status === "failed" && (
                  <button disabled={busy} onClick={() => submit({ action: "sync", id: v.id })}>
                    {t("Retry", "إعادة المحاولة")}
                  </button>
                )}
              </td>
            </tr>
          ))}
        </Table>
      </div>
    </div>
  );
}

export function Audit() {
  const { data, t, date } = useOps();
  const [q, setQ] = useState("");
  const logs = data.audit.filter((e) =>
    [e.actor, e.action, e.detail].join(" ").toLowerCase().includes(q.toLowerCase().trim()),
  );
  return (
    <div className="panel">
      <Search q={q} setQ={setQ} />
      <Table
        empty={!logs.length}
        headers={[
          t("Date", "التاريخ"),
          t("Operator", "المستخدم"),
          t("Action", "العملية"),
          t("Details", "التفاصيل"),
        ]}
      >
        {logs.map((item, i) => (
          <tr key={i}>
            <td>{date(item.date)}</td>
            <td>{item.actor}</td>
            <td>{item.action}</td>
            <td className="wrap">{item.detail}</td>
          </tr>
        ))}
      </Table>
    </div>
  );
}
