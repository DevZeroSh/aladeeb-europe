"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Plus, X } from "lucide-react";
import { useCart } from "@/stores/cart";
import type { Quote } from "@/modules/server/contracts";
import { CartLines } from "./CartDrawer";
import { CountryOptions, EmptyBag, Loading, Notice, Totals, useCustomer, useRemote } from "./shared";

const couponKey = "aladeeb-coupon";
function listen(onChange: () => void) {
  window.addEventListener(couponKey, onChange);
  return () => window.removeEventListener(couponKey, onChange);
}
export function setCoupon(value: string) {
  if (value) sessionStorage.setItem(couponKey, value);
  else sessionStorage.removeItem(couponKey);
  window.dispatchEvent(new Event(couponKey));
}
export function useBasket() {
  const { items, country, setCountry } = useCart();
  const { tr, t, money } = useCustomer();
  const [shippingId, setMethod] = useState("");
  const coupon = useSyncExternalStore(
    listen,
    () => sessionStorage.getItem(couponKey) || "",
    () => "",
  );
  const countries = useRemote<string[]>("/api/shipping");
  const body = { items, country, coupon: coupon || undefined, shippingId: shippingId || undefined };
  const result = useRemote<Quote>(items.length ? "/api/quote" : null, body);
  const quote = result.data;
  const minimum =
    quote && quote.subtotal < quote.minimum
      ? t(
          "Minimum order",
          "الحد الأدنى للطلب",
          "Mindestbestellwert",
          "Minimale bestelling",
          "Commande minimum",
          "Minimum sipariş",
        ) +
        " " +
        money(quote.minimum)
      : "";
  const error = result.error || countries.error || minimum;
  const select = (code: string) => {
    setMethod("");
    setCountry(code);
  };
  const totals = (
    <>
      <div className="cu-code">
        {coupon ? (
          <button className="cu-text" type="button" onClick={() => setCoupon("")}>
            {coupon} <X aria-label={tr("remove")} size={16} />
          </button>
        ) : (
          <CouponField />
        )}
      </div>
      {result.busy && <Loading />}
      {quote && <Totals quote={quote} />}
      <Notice
        error={error}
        retry={countries.error ? countries.reload : result.error ? result.reload : undefined}
      />
    </>
  );
  return { items, quote, country, countries: countries.data || [], error, coupon, totals, setMethod, select };
}
function CouponField() {
  const { tr } = useCustomer();
  const [code, setCode] = useState("");
  function apply() {
    if (code.trim()) setCoupon(code.trim());
  }
  return (
    <>
      <input
        aria-label={tr("coupon")}
        autoComplete="off"
        maxLength={50}
        placeholder={tr("coupon")}
        value={code}
        onChange={(e) => setCode(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            apply();
          }
        }}
      />
      <button className="cu-text" type="button" disabled={!code.trim()} onClick={apply}>
        {tr("apply")}
      </button>
    </>
  );
}
export function EmptyCart() {
  const { tr, locale } = useCustomer();
  return (
    <div className="cu cu-page">
      <EmptyBag>
        <Link href={"/" + locale + "/shop"} className="cu-button">
          {tr("shop")}
        </Link>
      </EmptyBag>
    </div>
  );
}
export function CartPage() {
  const { tr, products, locale, money, name } = useCustomer();
  const { add } = useCart();
  const { items, quote, country, select, countries, totals, error } = useBasket();
  if (!items.length) return <EmptyCart />;
  const suggestions = products.filter((p) => p.stock > 0 && !items.some((i) => i.id === p.id)).slice(0, 3);
  return (
    <div className="cu cu-page">
      <h1>{tr("cart")}</h1>
      <div className="cu-columns">
        <section>
          <CartLines quote={quote} />
          <Link className="cu-text" href={"/" + locale + "/shop"}>
            {tr("continue")}
          </Link>
        </section>
        <aside className="cu-box">
          <h2>{tr("summary")}</h2>
          <label>
            {tr("destination")}
            <select value={country} onChange={(e) => select(e.target.value)}>
              {!countries.includes(country) && (
                <option value={country} disabled>
                  {country}
                </option>
              )}
              <CountryOptions countries={countries} />
            </select>
          </label>
          {totals}
          {quote && !error && (
            <Link className="cu-button" href={"/" + locale + "/checkout"}>
              {tr("checkout")}
              <ArrowRight className="cu-arrow" size={18} />
            </Link>
          )}
        </aside>
      </div>
      {suggestions.length > 0 && (
        <section className="cu-suggest">
          <h2>{tr("suggested")}</h2>
          <ul>
            {suggestions.map((p) => (
              <li key={p.id}>
                <Link href={"/" + locale + "/product/" + p.slug}>
                  <span className="cu-photo">
                    <Image src={p.image} fill sizes="96px" alt="" />
                  </span>
                  <span>
                    {name(p)}
                    <small>{money(p.price)}</small>
                  </span>
                </Link>
                <button type="button" aria-label={tr("add") + " " + name(p)} onClick={() => add(p.id)}>
                  <Plus size={18} />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
