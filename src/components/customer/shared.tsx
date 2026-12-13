"use client";

import { useEffect, useState, type ReactNode } from "react";
import { LoaderCircle, ShoppingBag } from "lucide-react";
import { api } from "@/lib/api";
import { useShop } from "@/lib/shop";
import type { Account, Address, Quote } from "@/modules/server/contracts";
import type { Locale } from "@/lib/types";
import { translate, type Key } from "./messages";
import "./customer.css";

export function useCustomer() {
  const shop = useShop();
  return { ...shop, tr: translate(shop.locale) };
}

export function useRemote<T>(path: string | null, body?: unknown) {
  const { user } = useShop();
  const [sequence, reload] = useState(0);
  const payload = JSON.stringify(body);
  const key = JSON.stringify([path, payload, sequence, user?.id, user?.role]);
  const [result, setResult] = useState<{ key: string; data?: T; error?: string }>();
  useEffect(() => {
    if (!path) return;
    let active = true;
    const timer = setTimeout(
      () => {
        api<T>(path, payload ? JSON.parse(payload) : undefined).then(
          (data) => {
            if (active) setResult({ key, data });
          },
          (e: Error) => {
            if (active) setResult({ key, error: e.message });
          },
        );
      },
      payload ? 100 : 0,
    );
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [path, payload, key]);
  const current = result?.key === key ? result : undefined;
  return {
    data: current?.data,
    error: current?.error,
    busy: !!path && !current,
    reload: () => reload((n) => n + 1),
  };
}

export function useAccount() {
  const { user } = useShop();
  return useRemote<Account>(user ? "/api/account" : null);
}

export function Loading() {
  return (
    <div className="cu-loading" role="status" aria-busy="true">
      <LoaderCircle className="animate-spin" />
    </div>
  );
}

export function Notice({ error, retry }: { error?: string; retry?: () => void }) {
  const { tr } = useCustomer();
  return error ? (
    <div className="cu-error" role="alert">
      {tr(error as Key)}{" "}
      {retry && (
        <button type="button" className="cu-text" onClick={retry}>
          {tr("retry")}
        </button>
      )}
    </div>
  ) : null;
}

export function CountryOptions({ countries }: { countries: string[] }) {
  const { locale } = useShop();
  const display = new Intl.DisplayNames([locale], { type: "region" });
  return (
    <>
      {countries.map((code) => (
        <option key={code} value={code}>
          {display.of(code)}
        </option>
      ))}
    </>
  );
}

export function AddressFields({
  countries,
  defaultCountry,
}: {
  countries: string[];
  defaultCountry: string;
}) {
  const { tr } = useCustomer();
  return (
    <>
      <label className="cu-wide">
        {tr("street")}
        <input autoComplete="address-line1" name="street" required maxLength={120} />
      </label>
      <label>
        {tr("postcode")}
        <input autoComplete="postal-code" name="postcode" required maxLength={20} />
      </label>
      <label>
        {tr("city")}
        <input autoComplete="address-level2" name="city" required maxLength={80} />
      </label>
      <label className="cu-wide">
        {tr("country")}
        <select autoComplete="country" name="country" defaultValue={defaultCountry} required>
          <CountryOptions countries={countries} />
        </select>
      </label>
    </>
  );
}

export function formatAddress(a: Address, locale: Locale) {
  return [
    a.street,
    a.postcode + " " + a.city,
    new Intl.DisplayNames([locale], { type: "region" }).of(a.country),
  ].join(", ");
}

export function Totals({
  quote,
}: {
  quote: Pick<Quote, "shipping" | "subtotal" | "discount" | "tax" | "total">;
}) {
  const { tr, money } = useCustomer();
  return (
    <dl className="cu-totals">
      <div>
        <dt>{tr("subtotal")}</dt>
        <dd>{money(quote.subtotal)}</dd>
      </div>
      {quote.discount > 0 && (
        <div>
          <dt>{tr("discount")}</dt>
          <dd>−{money(quote.discount)}</dd>
        </div>
      )}
      <div>
        <dt>{tr("shipping")}</dt>
        <dd>{money(quote.shipping)}</dd>
      </div>
      <div className="cu-total">
        <dt>{tr("total")}</dt>
        <dd>{money(quote.total)}</dd>
      </div>
      <div className="cu-muted">
        <dt>{tr("tax")}</dt>
        <dd>{money(quote.tax)}</dd>
      </div>
    </dl>
  );
}

export function EmptyBag({ children }: { children: ReactNode }) {
  const { tr } = useCustomer();
  return (
    <div className="cu-empty">
      <ShoppingBag strokeWidth={1} size={44} />
      <h2>{tr("empty")}</h2>
      {children}
    </div>
  );
}
