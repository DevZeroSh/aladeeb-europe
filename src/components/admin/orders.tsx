import { useState } from "react";
import { download } from "@/modules/admin/catalog";
import { report, transitions } from "@/modules/admin/reports";
import { statuses, type Order, type Status } from "@/modules/server/contracts";
import { Dialog, Save, Search, Table, useOps, type Translate } from "./ui";

function statusLabels(t: Translate) {
  return {
    pending: t("Pending", "معلق"),
    processing: t("Processing", "قيد التجهيز"),
    shipped: t("Shipped", "تم الشحن"),
    completed: t("Completed", "مكتمل"),
    cancelled: t("Cancelled", "ملغي"),
    returned: t("Returned", "مرتجع"),
    paid: t("Paid", "مدفوع"),
    failed: t("Failed", "فشل"),
    refunded: t("Refunded", "مسترد"),
    partially_refunded: t("Partially refunded", "مسترد جزئيًا"),
  };
}

function Chart({
  title,
  values,
  byMonth,
  units,
}: {
  title: string;
  values: Record<string, number>;
  byMonth?: boolean;
  units?: boolean;
}) {
  const { t, money } = useOps();
  const max = Math.max(1, ...Object.values(values));
  const rows = Object.entries(values)
    .sort((a, b) => (byMonth ? b[0].localeCompare(a[0]) : b[1] - a[1]))
    .slice(0, 8);
  return (
    <div className="panel">
      <h2>{title}</h2>
      {!rows.length && (
        <p className="empty">{t("No sales in this period", "لا توجد مبيعات في هذه الفترة")}</p>
      )}
      {rows.map(([name, value]) => (
        <div key={name}>
          <div className="spread">
            <span>{name}</span>
            <strong>{units ? value : money(value)}</strong>
          </div>
          <div className="bar">
            <span style={{ width: (100 * value) / max + "%" }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function Reports() {
  const { data, t, money, can } = useOps();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [country, setCountry] = useState("");
  const [role, setRole] = useState("");
  function between(date: string) {
    return (!from || date.slice(0, 10) >= from) && (!to || date.slice(0, 10) <= to);
  }
  const rows = data.orders.filter(
    (o) => between(o.createdAt) && (!country || o.country === country) && (!role || o.role === role),
  );
  const customers = data.customers.filter(
    (c) =>
      ["wholesale", "distributor", "customer"].includes(c.role) &&
      (!role || c.role === role) &&
      (!country ||
        [...c.addresses, c.business].some((a) => a?.country === country) ||
        data.orders.some((o) => o.userId === c.id && o.country === country)),
  );
  const stats = report(rows);
  const tiles: [string, string | number][] = [];
  if (can("orders.read"))
    tiles.push(
      [t("Gross merchandise", "إجمالي البضائع"), money(stats.gross)],
      [t("Net receipts", "صافي المقبوضات"), money(stats.net)],
      [t("Orders", "الطلبات"), rows.length],
      [t("Average order", "متوسط الطلب"), money(stats.average)],
      [t("Pending & processing", "قيد الانتظار والتجهيز"), stats.pending],
      [t("Completed", "المكتملة"), stats.completed],
      [t("Refunds", "المبالغ المستردة"), money(stats.refunded)],
      [t("Discounts", "الخصومات"), money(stats.discount)],
      [t("Shipping", "الشحن"), money(stats.shipping)],
      [t("Tax charged", "الضريبة المحصّلة"), money(stats.tax)],
    );
  if (can("customers.read"))
    tiles.push(
      [t("Customer accounts", "حسابات العملاء"), customers.length],
      [t("New accounts", "حسابات جديدة"), customers.filter((c) => between(c.createdAt)).length],
    );
  const low = data.products.filter((p) => p.stock <= 5 && p.published !== false);
  if (can("products.read") || can("inventory.read"))
    tiles.push([t("Low stock · now", "مخزون منخفض الآن"), low.length]);
  return (
    <div className="stack">
      <div className="panel">
        <div className="toolbar">
          <label>
            {t("From", "من")}
            <input type="date" max={to} value={from} onChange={(e) => setFrom(e.target.value)} />
          </label>
          <label>
            {t("Through", "حتى")}
            <input type="date" min={from} value={to} onChange={(e) => setTo(e.target.value)} />
          </label>
          <label>
            {t("Country", "الدولة")}
            <select value={country} onChange={(e) => setCountry(e.target.value)}>
              <option value="">{t("All", "الكل")}</option>
              {[...new Set(data.orders.map((o) => o.country))].sort().map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          <label>
            {t("Customer type", "نوع العميل")}
            <select value={role} onChange={(e) => setRole(e.target.value)}>
              <option value="">{t("All", "الكل")}</option>
              {[
                ...new Set([
                  ...data.orders.map((o) => o.role),
                  "customer",
                  "wholesale",
                  "distributor",
                  "guest",
                ]),
              ].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          <button
            onClick={() => {
              setFrom("");
              setTo("");
              setCountry("");
              setRole("");
            }}
          >
            {t("Reset", "مسح")}
          </button>
        </div>
        <small>
          {t(
            "Dates use UTC. Net receipts include shipping and tax, less discounts and refunds. Failed payments count only towards order volume.",
            "التواريخ بالتوقيت العالمي. صافي المقبوضات يشمل الضريبة والشحن ويخصم المرتجعات والخصومات. الدفعات الفاشلة تدخل فقط في عدد الطلبات.",
          )}
        </small>
      </div>
      <div className="metrics">
        {tiles.map(([name, value]) => (
          <div className="metric" key={name}>
            <small>{name}</small>
            <strong>{value}</strong>
          </div>
        ))}
      </div>
      {can("orders.read") && (
        <>
          <div className="cols">
            <Chart title={t("Receipts by month", "المقبوضات بالشهر")} values={stats.byPeriod} byMonth />
            <Chart title={t("Receipts by country", "المقبوضات حسب الدولة")} values={stats.byCountry} />
          </div>
          <Chart title={t("Top sellers · units", "الأكثر مبيعاً بالوحدات")} values={stats.byProduct} units />
        </>
      )}
      {!!low.length && (
        <div className="panel">
          <h2>{t("Low stock", "مخزون منخفض")}</h2>
          {low.map((p) => (
            <div className="spread" key={p.id}>
              <span>{p.name}</span>
              <span className="pill warn">{p.stock}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function OrderDetail({ order: o, close }: { order: Order; close: () => void }) {
  const { t, date, money, can, submit, busy } = useOps();
  const labels = statusLabels(t);
  const [key, setKey] = useState(() => crypto.randomUUID());
  const [status, change] = useState(o.status);
  const remaining = o.total - o.refunded;
  return (
    <Dialog title={o.id} close={close}>
      <div className="stack">
        <div className="spread">
          <span>
            {date(o.createdAt)} · {o.role}
          </span>
          <span className="pill">
            {labels[o.payment]} · {labels[o.status]}
          </span>
        </div>
        <div className="cols">
          <div>
            <h3>{o.name}</h3>
            <p>{o.phone}</p>
            <p>{o.email}</p>
          </div>
          <div>
            <h3>
              {t("Shipping", "الشحن")} · {o.shippingId}
            </h3>
            <p>{Object.values(o.address).join(", ")}</p>
          </div>
          {o.billing && (
            <div>
              <h3>{t("Billing", "الفوترة")}</h3>
              <p>{Object.values(o.billing).join(", ")}</p>
            </div>
          )}
        </div>
        <Table
          empty={!o.items.length}
          headers={[
            t("Item", "المنتج"),
            "SKU",
            t("Units", "الكمية"),
            t("Price", "السعر"),
            t("Total", "الإجمالي"),
          ]}
        >
          {o.items.map((item) => (
            <tr key={item.id}>
              <td className="wrap">{item.name}</td>
              <td>{item.sku || "—"}</td>
              <td>{item.qty}</td>
              <td>{money(item.price)}</td>
              <td>{money(item.price * item.qty)}</td>
            </tr>
          ))}
        </Table>
        <div>
          <p>
            {t("Discount", "الخصم")} {o.coupon} · {money(o.discount)}　{t("Shipping", "الشحن")} ·{" "}
            {money(o.shipping)}　{t("Included tax", "الضريبة المشمولة")} · {money(o.tax)}
          </p>
          <strong>
            {t("Total", "الإجمالي")} · {money(o.total)}　{t("Refunded", "المسترد")} · {money(o.refunded)}
          </strong>
        </div>
        {o.invoice && (
          <div className="spread">
            <span>
              {t("Test invoice", "فاتورة تجريبية")} · {o.invoice}
            </span>
            <div className="row">
              <a
                className="action"
                href={"/api/orders/" + encodeURIComponent(o.id) + "/invoice"}
                target="_blank"
                rel="noopener noreferrer"
              >
                {t("Open invoice", "عرض الفاتورة")}
              </a>
              {can("orders.export") && (
                <button
                  onClick={() =>
                    download(
                      o.invoice + ".txt",
                      [
                        "ALADEEB · TEST INVOICE / NOT FOR TAX USE",
                        o.invoice,
                        o.createdAt,
                        o.name,
                        Object.values(o.billing || o.address).join(", "),
                        ...o.items.map((i) =>
                          [i.name, i.sku, i.qty, money(i.price), money(i.price * i.qty)].join("   "),
                        ),
                        "Subtotal: " + money(o.subtotal),
                        "Discount: " + money(o.discount),
                        "Shipping: " + money(o.shipping),
                        "Included tax: " + money(o.tax),
                        "Total: " + money(o.total),
                        "Refunded: " + money(o.refunded),
                      ].join("\n"),
                      "text/plain",
                    )
                  }
                >
                  {t("Download", "تنزيل")}
                </button>
              )}
            </div>
          </div>
        )}
        {can("orders.edit") && (
          <form
            className="panel"
            onSubmit={async (e) => {
              e.preventDefault();
              const values = new FormData(e.currentTarget);
              if (
                await submit({
                  action: "saveOrder",
                  id: o.id,
                  status,
                  trackingNumber: String(values.get("trackingNumber")),
                  trackingUrl: String(values.get("trackingUrl")),
                  note: String(values.get("note")),
                })
              )
                close();
            }}
          >
            <label>
              {t("Order status", "حالة الطلب")}
              <select value={status} onChange={(e) => change(e.target.value as Status)}>
                {[o.status, ...transitions[o.status]].map((v) => (
                  <option value={v} key={v}>
                    {labels[v]}
                  </option>
                ))}
              </select>
            </label>
            {status !== o.status && ["returned", "cancelled"].includes(status) && (
              <p className="note">
                {t(
                  "This restores stock. Issue a refund separately if needed.",
                  "سيعود المخزون. نفذ الاسترداد بشكل منفصل عند الحاجة.",
                )}
              </p>
            )}
            <div className="cols">
              <label>
                {t("Tracking number", "رقم التتبع")}
                <input name="trackingNumber" defaultValue={o.trackingNumber} />
              </label>
              <label>
                {t("Tracking URL", "رابط التتبع")}
                <input type="url" pattern="https://.+" name="trackingUrl" defaultValue={o.trackingUrl} />
              </label>
            </div>
            <label>
              {t("Internal note", "ملاحظة داخلية")}
              <input name="note" />
            </label>
            <Save />
          </form>
        )}
        {can("orders.edit") && o.payment !== "failed" && remaining > 0 && (
          <form
            className="toolbar"
            onSubmit={async (e) => {
              e.preventDefault();
              const form = e.currentTarget;
              const amount = Math.round(Number(new FormData(form).get("amount")) * 100);
              if (!confirm(t("Confirm test refund", "تأكيد الاسترداد التجريبي") + " · " + money(amount)))
                return;
              if (await submit({ action: "refund", id: o.id, amount, idempotencyKey: key })) {
                setKey(crypto.randomUUID());
                form.reset();
              }
            }}
          >
            <label>
              {t("Refund (€) · max", "استرداد (€) · الحد الأعلى")} {money(remaining)}
              <input required type="number" min=".01" step=".01" max={remaining / 100} name="amount" />
            </label>
            <button className="danger" disabled={busy}>
              {t("Refund mock payment", "استرداد الدفعة التجريبية")}
            </button>
          </form>
        )}
        {o.notes?.map((note, i) => (
          <p key={i} className="note">
            {note}
          </p>
        ))}
        <h3>{t("History", "السجل")}</h3>
        {o.history.map((event, i) => (
          <div className="spread" key={i}>
            <span>{event.event}</span>
            <small>{date(event.date)}</small>
          </div>
        ))}
      </div>
    </Dialog>
  );
}

export function Orders() {
  const { data, t, date, money, can } = useOps();
  const [q, setQ] = useState("");
  const [status, filter] = useState("");
  const [id, open] = useState("");
  const order = data.orders.find((o) => o.id === id);
  const rows = data.orders.filter(
    (o) =>
      (!status || o.status === status) &&
      [o.id, o.name, o.email, o.phone, o.trackingNumber, o.invoice]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase().trim()),
  );
  const labels = statusLabels(t);
  return (
    <div className="panel">
      <div className="toolbar">
        <Search q={q} setQ={setQ} />
        <label>
          {t("Status", "الحالة")}
          <select value={status} onChange={(e) => filter(e.target.value)}>
            <option value="">{t("All", "الكل")}</option>
            {statuses.map((v) => (
              <option value={v} key={v}>
                {labels[v]}
              </option>
            ))}
          </select>
        </label>
        {can("orders.export") && (
          <button onClick={() => download("orders.json", JSON.stringify(rows, null, 2), "application/json")}>
            {t("Export", "تصدير")}
          </button>
        )}
      </div>
      <Table
        headers={[
          t("Order", "الطلب"),
          t("Date", "التاريخ"),
          t("Customer", "العميل"),
          t("Total", "الإجمالي"),
          t("Payment", "الدفع"),
          t("Status", "الحالة"),
        ]}
        empty={!rows.length}
      >
        {rows.map((o) => (
          <tr key={o.id}>
            <td>
              <button onClick={() => open(o.id)}>{o.id}</button>
            </td>
            <td>{date(o.createdAt)}</td>
            <td>
              {o.name} · {o.country}
            </td>
            <td>{money(o.total)}</td>
            <td>{labels[o.payment]}</td>
            <td>
              <span className="pill">{labels[o.status]}</span>
            </td>
          </tr>
        ))}
      </Table>
      {order && <OrderDetail order={order} close={() => open("")} />}
    </div>
  );
}
