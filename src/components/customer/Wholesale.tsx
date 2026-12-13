"use client";

import { type FormEvent, useState } from "react";
import Link from "next/link";
import { Building2, Plus } from "lucide-react";
import { api } from "@/lib/api";
import { useCart } from "@/stores/cart";
import type { Account } from "@/modules/server/contracts";
import {
  AddressFields,
  Loading,
  Notice,
  useAccount,
  useCustomer,
  useRemote,
} from "./shared";
import { Auth } from "./Auth";

export function WholesalePage() {
  const { tr, user, locale, settings } = useCustomer();
  const account = useAccount();
  const active = account.data?.business?.status === "approved";
  return (
    <div className="cu cu-page">
      <div className="cu-badge">
        <Building2 size={23} />
        {tr("wholesale")}
      </div>
      <h1>{tr("intro")}</h1>
      <div className="cu-columns cu-business">
        <section>
          {active ? (
            <PriceList account={account.data!} />
          ) : (
            <p>{tr("pitch")}</p>
          )}
          {settings.email && (
            <a className="cu-text" href={"mailto:" + settings.email}>
              {settings.email}
            </a>
          )}
          {user && (
            <Link className="cu-text" href={"/" + locale + "/account"}>
              {tr("orders")}
            </Link>
          )}
        </section>
        {!user ? (
          <Auth />
        ) : account.data ? (
          <BusinessForm account={account.data} reload={account.reload} />
        ) : account.error ? (
          <Notice error={account.error} retry={account.reload} />
        ) : (
          <Loading />
        )}
      </div>
    </div>
  );
}

function PriceList({ account }: { account: Account }) {
  const { products, name, money, tr, t, locale } = useCustomer();
  const { add, country, items } = useCart();
  return (
    <>
      <h2>{account.business?.company}</h2>
      <p>{tr("approved")}</p>
      {account.prices.map((rule) => {
        const product = products.find((p) => p.id === rule.productId);
        if (!product) return null;
        const units = rule.caseSize || 1;
        const minimum = Math.ceil(rule.minQty / units);
        const remaining =
          product.stock -
          (items.find((line) => line.id === product.id)?.qty || 0);
        const maximum = Math.floor(Math.min(9999, remaining) / units);
        return (
          <form
            key={rule.id}
            className="cu-tile cu-row cu-bulk"
            onSubmit={(e) => {
              e.preventDefault();
              const qty = Number(new FormData(e.currentTarget).get("qty"));
              add(product.id, qty * units);
            }}
          >
            <span>
              {name(product)}
              <small>
                {rule.country || country} · {rule.minQty}+ · {money(rule.price)}
              </small>
              {rule.caseSize && (
                <small>
                  {t(
                    "Full cases",
                    "كراتين كاملة",
                    "Volle Kartons",
                    "Volle dozen",
                    "Cartons complets",
                    "Tam koli",
                  )}{" "}
                  · {units} × {money(rule.price)} = {money(units * rule.price)}
                </small>
              )}
            </span>
            <input
              type="number"
              name="qty"
              aria-label={t(
                "Quantity",
                "الكمية",
                "Menge",
                "Aantal",
                "Quantité",
                "Miktar",
              )}
              defaultValue={minimum}
              min={minimum}
              max={maximum}
              required
            />
            <button
              disabled={
                maximum < minimum ||
                (!!rule.country && rule.country !== country)
              }
              aria-label={tr("add")}
            >
              <Plus size={19} />
            </button>
          </form>
        );
      })}
      <Link className="cu-button" href={"/" + locale + "/shop"}>
        {tr("shop")}
      </Link>
    </>
  );
}
function BusinessForm({
  account,
  reload,
}: {
  account: Account;
  reload: () => void;
}) {
  const { tr } = useCustomer();
  const { user, business } = account;
  const { country } = useCart();
  const countries = useRemote<string[]>("/api/shipping");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const approved = business?.status === "approved";
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);
    setError("");
    try {
      if (approved) {
        await api("/api/account", {
          action: "request",
          type: "quote",
          ...body,
        });
        setSent(true);
      } else {
        await api("/api/wholesale", body);
        reload();
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  if (business?.status === "pending")
    return (
      <aside className="cu-box">
        <h2>{business.company}</h2>
        <p>{tr(business.status)}</p>
      </aside>
    );
  if (sent)
    return (
      <aside className="cu-box" role="status">
        {tr("submitted")}
      </aside>
    );
  return (
    <form className="cu-box" onSubmit={submit}>
      <h2>{tr(approved ? "quote" : "applyTrade")}</h2>
      {business?.status === "rejected" && (
        <p className="cu-error">
          {business.company} · {tr("rejected")}
        </p>
      )}
      {approved ? (
        <label>
          {tr("message")}
          <textarea name="message" required maxLength={4000} />
        </label>
      ) : (
        <div className="cu-fields">
          <label className="cu-wide">
            {tr("company")}
            <input
              name="company"
              required
              autoComplete="organization"
              maxLength={200}
            />
          </label>
          <label className="cu-wide">
            {tr("name")}
            <input
              name="name"
              required
              defaultValue={user.name}
              autoComplete="name"
              maxLength={200}
            />
          </label>
          <label>
            {tr("email")}
            <input
              name="email"
              type="email"
              required
              defaultValue={user.email}
              autoComplete="email"
              maxLength={254}
            />
          </label>
          <label>
            {tr("phone")}
            <input
              name="phone"
              type="tel"
              required
              autoComplete="tel"
              minLength={5}
              maxLength={40}
            />
          </label>
          <AddressFields
            countries={countries.data || [country]}
            defaultCountry={country}
          />
          <label>
            {tr("vat")}
            <input name="vat" required maxLength={200} />
          </label>
          <label>
            {tr("registration")}
            <input name="registration" required maxLength={200} />
          </label>
          <label className="cu-wide">
            {tr("activity")}
            <input name="activity" required maxLength={200} />
          </label>
        </div>
      )}
      <Notice error={error || countries.error} />
      <button className="cu-button" disabled={busy}>
        {tr(approved ? "quote" : "applyTrade")}
      </button>
    </form>
  );
}
