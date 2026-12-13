import { useState } from "react";
import type { Business, Customer, Price } from "@/modules/server/contracts";
import {
  Dialog,
  ProductFilter,
  Save,
  Search,
  Table,
  useOps,
  type Translate,
} from "./ui";

function approval(t: Translate) {
  return {
    pending: t("Pending", "قيد الانتظار"),
    approved: t("Approved", "مقبول"),
    rejected: t("Rejected", "مرفوض"),
  };
}
function groups(t: Translate) {
  return {
    customer: t("Retail", "تجزئة"),
    wholesale: t("Wholesale", "جملة"),
    distributor: t("Distributor", "موزّع"),
  };
}

function CustomerDetail({
  account,
  close,
}: {
  account: Customer;
  close: () => void;
}) {
  const { t, data, date, money, submit, can } = useOps();
  const [role, setRole] = useState(account.role);
  const [status, change] = useState(account.business?.status);
  const [suspended, toggle] = useState(!!account.suspended);
  const orders = data.orders.filter((o) => o.userId === account.id);
  const b = account.business;
  const owner = data.user.role === "super_admin";
  const editable =
    can("customers.edit") &&
    account.role !== "super_admin" &&
    (owner || Object.hasOwn(groups(t), account.role));
  return (
    <Dialog title={account.name} close={close}>
      <div className="stack">
        <div className="spread">
          <strong>{account.email}</strong>
          <small>{date(account.createdAt)}</small>
        </div>
        {account.addresses.map((a, i) => (
          <p key={i}>{Object.values(a).join(", ")}</p>
        ))}
        {b && (
          <div className="panel">
            <h3>
              {b.company} · {approval(t)[b.status]}
            </h3>
            <p>
              {b.activity}
              <br />
              {b.name} · {b.email} · {b.phone}
              <br />
              {b.street} · {b.postcode} · {b.city} · {b.country}
            </p>
            <p>
              VAT · {b.vat}
              <br />
              {t("Registration", "رقم التسجيل")} · {b.registration}
            </p>
          </div>
        )}
        {editable && (
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              if (
                await submit({
                  action: "saveCustomer",
                  id: account.id,
                  role,
                  suspended,
                  businessStatus: status,
                })
              )
                close();
            }}
          >
            <div className="cols">
              {b && (
                <label>
                  {t("Business approval", "الموافقة التجارية")}
                  <select
                    value={status}
                    onChange={(e) => {
                      const next = e.target.value as Business["status"];
                      change(next);
                      if (next !== "approved") setRole("customer");
                      else if (role === "customer") setRole("wholesale");
                    }}
                  >
                    {Object.entries(approval(t)).map(([id, label]) => (
                      <option key={id} value={id}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label>
                {t("Account role", "دور الحساب")}
                <select value={role} onChange={(e) => setRole(e.target.value)}>
                  {Object.entries(groups(t)).map(([id, label]) => (
                    <option
                      key={id}
                      value={id}
                      disabled={id !== "customer" && status !== "approved"}
                    >
                      {label}
                    </option>
                  ))}
                  {owner &&
                    data.roles
                      .filter((v) => v.name !== "super_admin")
                      .map((v) => <option key={v.name}>{v.name}</option>)}
                </select>
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={suspended}
                  onChange={(e) => toggle(e.target.checked)}
                />
                {t("Suspend account", "إيقاف الحساب")}
              </label>
            </div>
            <Save />
          </form>
        )}
        {can("orders.read") && (
          <>
            <div className="spread">
              <h3>{t("Orders", "الطلبات")}</h3>
              <strong>
                {money(
                  orders
                    .filter((o) => o.payment !== "failed")
                    .reduce((s, o) => s + o.total - o.refunded, 0),
                )}
              </strong>
            </div>
            <Table
              headers={[
                t("Order", "الطلب"),
                t("Date", "التاريخ"),
                t("Total", "الإجمالي"),
                t("Payment", "الدفع"),
              ]}
              empty={!orders.length}
            >
              {orders.map((o) => (
                <tr key={o.id}>
                  <td>{o.id}</td>
                  <td>{date(o.createdAt)}</td>
                  <td>{money(o.total)}</td>
                  <td>{o.payment}</td>
                </tr>
              ))}
            </Table>
          </>
        )}
      </div>
    </Dialog>
  );
}

export function Customers() {
  const { data, t, can, submit, busy, date } = useOps();
  const [q, setQ] = useState("");
  const [filter, change] = useState("");
  const [selected, edit] = useState<Customer>();
  const [all, show] = useState(false);
  const customers = data.customers.filter(
    (c) =>
      (!filter || c.role === filter || c.business?.status === filter) &&
      [c.name, c.email, c.business?.company, c.business?.vat]
        .join(" ")
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
  const tickets = data.tickets.filter((item) => all || !item.resolved);
  return (
    <div className="stack">
      <div className="panel">
        <div className="toolbar">
          <Search q={q} setQ={setQ} />
          <label>
            {t("Role or approval", "الدور أو الموافقة")}
            <select value={filter} onChange={(e) => change(e.target.value)}>
              <option value="">{t("All", "الكل")}</option>
              {Object.entries({ ...groups(t), ...approval(t) }).map(
                ([id, label]) => (
                  <option value={id} key={id}>
                    {label}
                  </option>
                ),
              )}
            </select>
          </label>
        </div>
        <Table
          headers={[
            t("Account", "الحساب"),
            t("Email", "البريد الإلكتروني"),
            t("Role", "الدور"),
            t("Company", "الشركة"),
            t("Approval", "الموافقة"),
          ]}
          empty={!customers.length}
        >
          {customers.map((c) => (
            <tr key={c.id}>
              <td>
                <button onClick={() => edit(c)}>{c.name}</button>
              </td>
              <td>{c.email}</td>
              <td>
                {c.role}{" "}
                {c.suspended && (
                  <span className="pill warn">{t("Suspended", "موقوف")}</span>
                )}
              </td>
              <td>{c.business?.company || "—"}</td>
              <td>
                {c.business && (
                  <span
                    className={
                      c.business.status === "approved" ? "pill" : "pill warn"
                    }
                  >
                    {approval(t)[c.business.status]}
                  </span>
                )}
              </td>
            </tr>
          ))}
        </Table>
        {selected && (
          <CustomerDetail account={selected} close={() => edit(undefined)} />
        )}
      </div>
      <div className="panel">
        <div className="spread">
          <h2>{t("Customer requests", "طلبات العملاء")}</h2>
          <label className="check">
            <input
              type="checkbox"
              checked={all}
              onChange={(e) => show(e.target.checked)}
            />
            {t("Include resolved", "إظهار الطلبات المغلقة")}
          </label>
        </div>
        {!tickets.length && (
          <p className="empty">{t("No requests", "لا توجد طلبات")}</p>
        )}
        {tickets.map((item) => (
          <div className="panel" key={item.id}>
            <div className="spread">
              <strong>
                {item.type} · {item.name}
              </strong>
              <small>{date(item.createdAt)}</small>
            </div>
            <p>
              {item.email} {item.orderId}
            </p>
            <p style={{ whiteSpace: "pre-line" }}>{item.message}</p>
            {!item.resolved && can("customers.edit") && (
              <div>
                <button
                  disabled={busy}
                  onClick={() => submit({ action: "resolve", id: item.id })}
                >
                  {t("Mark resolved", "تمت المعالجة")}
                </button>
              </div>
            )}
            {item.resolved && <small>{t("Resolved", "مغلق")}</small>}
          </div>
        ))}
      </div>
    </div>
  );
}

export function Prices() {
  const { data, t, can, submit, money, lang, busy } = useOps();
  const [rule, set] = useState<Price>();
  const products = data.products;
  const [q, setQ] = useState("");
  const name = (id: string) => {
    const p = products.find((v) => v.id === id);
    return p?.names?.[lang] || p?.name || id;
  };
  const account = (id?: string) =>
    data.customers.find((c) => c.id === id)?.email || id || t("All", "الكل");
  const rows = data.prices.filter((p) =>
    [p.role, p.country, name(p.productId), account(p.userId)]
      .join(" ")
      .toLowerCase()
      .includes(q.toLowerCase().trim()),
  );
  return (
    <div className="panel">
      <p className="subtle">
        {t(
          "Prices apply to signed-in accounts of the selected role. Customer-specific rules take priority, then country and minimum quantity. Wholesale and distributor accounts require approval.",
          "تطبق الأسعار على الحسابات المسجلة ضمن الدور المختار. الأولوية للعميل ثم الدولة ثم حد الكمية. يلزم اعتماد حسابات الجملة والتوزيع.",
        )}
      </p>
      <div className="toolbar">
        <Search q={q} setQ={setQ} />
        {can("customers.edit") && can("products.read") && (
          <button
            className="primary"
            onClick={() =>
              set({
                id: crypto.randomUUID(),
                role: "wholesale",
                price: 0,
                minQty: 1,
                productId: "",
              })
            }
          >
            {t("Add price", "إضافة سعر")}
          </button>
        )}
      </div>
      <Table
        headers={[
          t("Product", "المنتج"),
          t("Type", "النوع"),
          t("Customer", "العميل"),
          t("Country", "الدولة"),
          t("Minimum", "الحد الأدنى"),
          t("Unit price", "سعر الوحدة"),
          "",
        ]}
        empty={!rows.length}
      >
        {rows.map((p) => (
          <tr key={p.id}>
            <td className="wrap">{name(p.productId)}</td>
            <td>{groups(t)[p.role]}</td>
            <td>{account(p.userId)}</td>
            <td>{p.country || "—"}</td>
            <td>
              {p.minQty}
              {p.caseSize && " · " + t("Case of ", "كرتون من ") + p.caseSize}
            </td>
            <td>{money(p.price)}</td>
            <td>
              {can("customers.edit") && can("products.read") && (
                <div className="row">
                  <button onClick={() => set(p)}>{t("Edit", "تعديل")}</button>
                  <button
                    className="danger"
                    disabled={busy}
                    onClick={() => {
                      if (confirm(t("Remove this rule?", "حذف القاعدة؟")))
                        void submit({
                          action: "savePrices",
                          prices: data.prices.filter((v) => v.id !== p.id),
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
      {rule && (
        <Dialog
          title={t("Pricing rule", "قاعدة التسعير")}
          close={() => set(undefined)}
        >
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              if (
                await submit({
                  action: "savePrices",
                  prices: [
                    ...data.prices.filter((p) => p.id !== rule.id),
                    rule,
                  ],
                })
              )
                set(undefined);
            }}
          >
            <ProductFilter
              value={rule.productId}
              change={(productId) => set({ ...rule, productId })}
            />
            <div className="cols">
              <label>
                {t("Account type", "نوع الحساب")}
                <select
                  value={rule.role}
                  onChange={(e) =>
                    set({
                      ...rule,
                      role: e.target.value as Price["role"],
                      userId: undefined,
                    })
                  }
                >
                  {Object.entries(groups(t)).map(([id, label]) => (
                    <option value={id} key={id}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {t("Customer", "العميل")}
                <select
                  value={rule.userId || ""}
                  onChange={(e) =>
                    set({ ...rule, userId: e.target.value || undefined })
                  }
                >
                  <option value="">{t("All", "الكل")}</option>
                  {data.customers
                    .filter((c) => c.role === rule.role)
                    .map((c) => (
                      <option value={c.id} key={c.id}>
                        {c.email}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                {t("Country code", "رمز الدولة")}
                <input
                  maxLength={2}
                  pattern="[A-Z]{2}"
                  placeholder="NL"
                  value={rule.country || ""}
                  onChange={(e) =>
                    set({
                      ...rule,
                      country: e.target.value.toUpperCase() || undefined,
                    })
                  }
                />
              </label>
              <label>
                {t("Minimum units", "أقل كمية")}
                <input
                  type="number"
                  min={1}
                  required
                  defaultValue={rule.minQty}
                  onChange={(e) =>
                    set({ ...rule, minQty: Number(e.target.value) })
                  }
                />
              </label>
              <label>
                {t(
                  "Units per full case (optional)",
                  "وحدات الكرتون الكامل (اختياري)",
                )}
                <input
                  type="number"
                  min={2}
                  max={9999}
                  defaultValue={rule.caseSize}
                  onChange={(e) =>
                    set({
                      ...rule,
                      caseSize: Number(e.target.value) || undefined,
                    })
                  }
                />
              </label>
              <label>
                {t("Unit price (€)", "سعر الوحدة (€)")}
                <input
                  type="number"
                  step=".01"
                  required
                  min=".01"
                  defaultValue={rule.price / 100}
                  onChange={(e) =>
                    set({
                      ...rule,
                      price: Math.round(Number(e.target.value) * 100),
                    })
                  }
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
