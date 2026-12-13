"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ArrowRight, Download, LogOut, Trash2 } from "lucide-react";
import { useCart } from "@/stores/cart";
import { api } from "@/lib/api";
import type { Account, AccountAction, Address } from "@/modules/server/contracts";
import { AddressFields, formatAddress, Loading, Notice, useAccount, useCustomer, useRemote } from "./shared";
import { Auth } from "./Auth";
import type { Key } from "./messages";

export function AccountPage({ next }: { next?: "checkout" | "wholesale" }) {
  const { tr, user, refresh, locale } = useCustomer();
  const account = useAccount();
  const [panel, choose] = useState<"orders" | "profile" | "addresses" | "privacy">("orders");
  async function logout() {
    try {
      await api("/api/logout", {});
      await refresh();
    } catch (e) {
      toast.error((e as Error).message);
    }
  }
  return (
    <div className="cu cu-page">
      <div className="cu-row">
        <h1>{tr("account")}</h1>
        {user && (
          <button className="cu-text" onClick={logout}>
            <LogOut size={16} />
            {tr("logout")}
          </button>
        )}
      </div>
      {!user ? (
        <Auth next={next} />
      ) : (
        <div className="cu-account">
          <nav>
            {(["orders", "profile", "addresses", "privacy"] as const).map((key) => (
              <button key={key} aria-pressed={key === panel} onClick={() => choose(key)}>
                {tr(key)}
              </button>
            ))}
            <Link href={"/" + locale + "/wishlist"}>{tr("wishlist")}</Link>
            <Link href={"/" + locale + "/wholesale"}>{tr("wholesale")}</Link>
          </nav>
          <section>
            <Notice error={account.error} retry={account.reload} />
            {account.busy && <Loading />}
            {account.data && <AccountPanel account={account.data} panel={panel} reload={account.reload} />}
          </section>
        </div>
      )}
    </div>
  );
}

function AccountPanel({ account, panel, reload }: { account: Account; panel: Key; reload: () => void }) {
  const { locale, tr, t, money, refresh, settings, products, name } = useCustomer();
  const { country } = useCart();
  const { user, orders, addresses, newsletter, tickets } = account;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { data: countries } = useRemote<string[]>(panel === "addresses" ? "/api/shipping" : null);
  const subscription = t(
    "Monthly subscription",
    "اشتراك شهري",
    "Monatsabo",
    "Maandabonnement",
    "Abonnement mensuel",
    "Aylık abonelik",
  );
  async function update(body: AccountAction) {
    setBusy(true);
    setError("");
    try {
      await api("/api/account", body);
      if (body.action === "profile" || body.action === "password") await refresh();
      toast.success(tr(body.action === "request" ? "submitted" : "saved"));
      reload();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  function submit<T>(save: (data: T) => AccountAction) {
    return (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      void update(save(Object.fromEntries(new FormData(event.currentTarget)) as T));
    };
  }
  return (
    <fieldset disabled={busy} className="cu-stack">
      <h2>{tr(panel)}</h2>
      {panel === "orders" && (
        <section>
          {!orders.length && <p>{tr("noOrders")}</p>}
          {orders.map((order) => (
            <Link
              className="cu-tile cu-row"
              key={order.id}
              href={"/" + locale + "/orders/" + encodeURIComponent(order.id)}
            >
              <span>
                <bdi>{order.id}</bdi>
                <small>{new Date(order.createdAt).toLocaleDateString(locale)}</small>
              </span>
              <span>
                {tr(order.status as Key)}
                <small>{money(order.total)}</small>
              </span>
              <ArrowRight size={19} className="cu-arrow" />
            </Link>
          ))}
          {tickets.some((ticket) => ticket.orderId) && <h3>{tr("status")}</h3>}
          {tickets
            .filter((ticket) => ticket.orderId)
            .map((ticket) => (
              <div key={ticket.id} className="cu-tile">
                {ticket.orderId} · {tr(ticket.type as Key)} · {tr(ticket.resolved ? "completed" : "pending")}
                <small>{ticket.message}</small>
              </div>
            ))}
        </section>
      )}
      {panel === "profile" && (
        <>
          <form
            onSubmit={submit<{ name: string }>((data) => ({ action: "profile", name: data.name, addresses }))}
          >
            <label>
              {tr("name")}
              <input name="name" defaultValue={user.name} maxLength={200} required />
            </label>
            <label>
              {tr("email")}
              <input value={user.email} readOnly />
            </label>
            <button className="cu-button">{tr("save")}</button>
          </form>
          <form
            onSubmit={submit<{ password: string; newPassword: string }>((fields) => ({
              action: "password",
              ...fields,
            }))}
          >
            <h3>{tr("password")}</h3>
            <label>
              {tr("current")}
              <input type="password" name="password" autoComplete="current-password" required />
            </label>
            <label>
              {tr("next")}
              <input
                type="password"
                name="newPassword"
                autoComplete="new-password"
                minLength={10}
                maxLength={128}
                required
              />
            </label>
            <button className="cu-button">{tr("save")}</button>
          </form>
          {(settings.subscription || account.subscription) && (
            <form
              onSubmit={submit<{ id: string }>((data) => ({
                action: "subscription",
                productId: data.id || null,
              }))}
            >
              <label>
                {subscription}
                <select name="id" defaultValue={account.subscription || ""}>
                  <option value="">—</option>
                  {products
                    .filter((p) => settings.subscription || p.id === account.subscription)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {name(p)}
                      </option>
                    ))}
                </select>
              </label>
              <button className="cu-button">{tr("save")}</button>
            </form>
          )}
        </>
      )}
      {panel === "addresses" && (
        <>
          {addresses.map((address, i) => (
            <div key={i} className="cu-tile cu-row">
              {formatAddress(address, locale)}
              <button
                type="button"
                aria-label={tr("remove")}
                onClick={() =>
                  update({
                    action: "profile",
                    name: user.name,
                    addresses: addresses.filter((_, j) => i !== j),
                  })
                }
              >
                <Trash2 size={17} />
              </button>
            </div>
          ))}
          <form
            onSubmit={submit<Address>((address) => ({
              action: "profile",
              name: user.name,
              addresses: [...addresses, address],
            }))}
          >
            <div className="cu-fields">
              <AddressFields countries={countries ?? [country]} defaultCountry={country} />
            </div>
            <button className="cu-button">{tr("save")}</button>
          </form>
        </>
      )}
      {panel === "privacy" && (
        <section>
          <label className="cu-check">
            <input
              type="checkbox"
              checked={newsletter}
              onChange={(e) => update({ action: "newsletter", enabled: e.target.checked })}
            />
            {t(
              "Receive marketing emails",
              "تلقي رسائل تسويقية",
              "Werbe-E-Mails erhalten",
              "Marketingmails ontvangen",
              "Recevoir des offres par e-mail",
              "Tanıtım e-postaları al",
            )}
          </label>
          <a href="/api/account/export" download className="cu-button cu-secondary">
            <Download size={18} />
            {tr("export")}
          </a>
          {tickets.some((ticket) => ticket.type === "delete" && !ticket.resolved) ? (
            <p>{tr("submitted")}</p>
          ) : (
            <details>
              <summary>{tr("erase")}</summary>
              <form
                onSubmit={submit<{ reason: string }>((data) => ({
                  action: "request",
                  type: "delete",
                  message: data.reason || "Account deletion",
                }))}
              >
                <label>
                  {tr("reason")}
                  <textarea name="reason" maxLength={4000} />
                </label>
                <button className="cu-button">{tr("erase")}</button>
              </form>
            </details>
          )}
        </section>
      )}
      <Notice error={error} />
    </fieldset>
  );
}
