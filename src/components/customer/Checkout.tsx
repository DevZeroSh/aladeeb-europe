"use client";

import Link from "next/link";
import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { useForm, type FieldPath } from "react-hook-form";
import { LockKeyhole, WalletCards } from "lucide-react";
import { api } from "@/lib/api";
import { useCart } from "@/stores/cart";
import type { Checkout, Order } from "@/modules/server/contracts";
import { CartLines } from "./CartDrawer";
import { EmptyCart, setCoupon, useBasket } from "./Basket";
import { CountryOptions, formatAddress, Loading, Notice, useAccount, useCustomer } from "./shared";
import { details, type Details, trackingPath } from "./validation";

export function CheckoutPage() {
  const { tr, t, user, locale, refresh, money } = useCustomer();
  const { clear } = useCart();
  const { items, quote, coupon, country, countries, error, totals, select, setMethod } = useBasket();
  const account = useAccount();
  const router = useRouter();
  const [separate, setSeparate] = useState(false);
  const [warning, setWarning] = useState("");
  const [complete, setComplete] = useState(false);
  const pending = useRef<{ body: string; key: string } | null>(null);
  const {
    handleSubmit,
    register,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Details>({
    shouldUnregister: true,
    defaultValues: { name: user?.name, email: user?.email },
  });
  async function submit(form: Details) {
    if (!quote || error) return;
    setWarning("");
    const parsed = details.safeParse({
      ...form,
      address: { ...form.address, country },
      billing: separate ? form.billing : undefined,
    });
    if (!parsed.success) {
      parsed.error.issues.forEach((item, i) =>
        setError(item.path.join(".") as FieldPath<Details>, { type: "validate" }, { shouldFocus: i === 0 }),
      );
      setWarning(tr("invalid"));
      return;
    }
    const input: Omit<Checkout, "idempotencyKey"> = {
      ...parsed.data,
      items,
      country,
      shippingId: quote.shippingId,
      coupon: coupon || undefined,
      expectedTotal: quote.total,
      locale,
    };
    const body = JSON.stringify(input);
    if (!pending.current || pending.current.body !== body)
      pending.current = { body, key: crypto.randomUUID() };
    try {
      const result = await api<Order>("/api/checkout", { ...input, idempotencyKey: pending.current.key });
      setComplete(true);
      if (result.payment === "paid") {
        clear();
        setCoupon("");
      }
      router.replace("/" + locale + "/orders/" + trackingPath(result.id, result.token));
      void refresh();
    } catch (e) {
      setWarning((e as Error).message);
    }
  }
  function addressFields(type: "address" | "billing") {
    const ship = type === "address";
    const group = ship ? "shipping " : "billing ";
    return (
      <div className="cu-fields">
        <label className="cu-wide">
          {tr("street")}
          <input
            autoComplete={group + "address-line1"}
            required
            aria-invalid={!!errors[type]?.street}
            {...register((type + ".street") as FieldPath<Details>)}
          />
        </label>
        <label>
          {tr("postcode")}
          <input
            autoComplete={group + "postal-code"}
            required
            aria-invalid={!!errors[type]?.postcode}
            {...register((type + ".postcode") as FieldPath<Details>)}
          />
        </label>
        <label>
          {tr("city")}
          <input
            autoComplete={group + "address-level2"}
            required
            aria-invalid={!!errors[type]?.city}
            {...register((type + ".city") as FieldPath<Details>)}
          />
        </label>
        <label className="cu-wide">
          {tr("country")}
          {ship ? (
            <select
              name="address.country"
              autoComplete={group + "country"}
              required
              value={country}
              onChange={(e) => select(e.target.value)}
            >
              {!countries.includes(country) && (
                <option disabled value={country}>
                  {country}
                </option>
              )}
              <CountryOptions countries={countries} />
            </select>
          ) : (
            <select
              autoComplete={group + "country"}
              defaultValue={country}
              {...register("billing.country")}
              required
            >
              <CountryOptions countries={countries} />
            </select>
          )}
        </label>
      </div>
    );
  }
  if (complete) return <Loading />;
  if (!items.length) return <EmptyCart />;
  return (
    <div className="cu cu-page">
      <h1>{tr("checkout")}</h1>
      {!user && (
        <p className="cu-intro">
          {tr("guest")}{" "}
          <Link className="cu-text" href={"/" + locale + "/account?next=checkout"}>
            {tr("login")}
          </Link>
        </p>
      )}
      <form className="cu-columns" onSubmit={(event) => handleSubmit(submit)(event)}>
        <fieldset className="cu-stack" disabled={isSubmitting}>
          <section>
            <h2>{tr("contact")}</h2>
            <div className="cu-fields">
              <label className="cu-wide">
                {tr("name")}
                <input
                  autoComplete="name"
                  required
                  maxLength={200}
                  aria-invalid={!!errors.name}
                  {...register("name")}
                />
              </label>
              <label>
                {tr("email")}
                <input
                  type="email"
                  autoComplete="email"
                  required
                  maxLength={254}
                  aria-invalid={!!errors.email}
                  {...register("email")}
                />
              </label>
              <label>
                {tr("phone")}
                <input
                  autoComplete="tel"
                  type="tel"
                  minLength={5}
                  maxLength={40}
                  required
                  aria-invalid={!!errors.phone}
                  {...register("phone")}
                />
              </label>
            </div>
          </section>
          <section>
            <h2>{tr("address")}</h2>
            {account.data?.addresses.map((address, i) => (
              <button
                key={i}
                className="cu-tile"
                type="button"
                onClick={() => {
                  setValue("address", address);
                  select(address.country);
                }}
              >
                {formatAddress(address, locale)}
              </button>
            ))}
            {addressFields("address")}
            <label className="cu-check">
              <input type="checkbox" checked={separate} onChange={(e) => setSeparate(e.target.checked)} />
              {tr("different")}
            </label>
          </section>
          {separate && (
            <section>
              <h2>{tr("billing")}</h2>
              {addressFields("billing")}
            </section>
          )}
          <section>
            <h2>{tr("shipping")}</h2>
            {quote?.methods.map((method) => (
              <label key={method.id} className="cu-tile cu-check">
                <input
                  type="radio"
                  name="delivery"
                  checked={quote.shippingId === method.id}
                  onChange={() => setMethod(method.id)}
                />
                <span>
                  {method.name}
                  <small>{method.days}</small>
                </span>
                {quote.shippingId === method.id && <strong>{money(quote.shipping)}</strong>}
              </label>
            ))}
            {!quote && !error && <Loading />}
          </section>
          <section>
            <h2>{tr("payment")}</h2>
            <div className="cu-tile cu-check">
              <WalletCards size={25} />
              {tr("mock")}
            </div>
            <label className="cu-check">
              <input type="checkbox" {...register("simulateFailure")} />
              {t(
                "Simulate payment failure",
                "محاكاة فشل الدفع",
                "Fehler simulieren",
                "Mislukte betaling simuleren",
                "Simuler un échec",
                "Başarısız ödeme simülasyonu",
              )}
            </label>
          </section>
        </fieldset>
        <aside className="cu-box">
          <div className="cu-row">
            <h2>{tr("summary")}</h2>
            <Link className="cu-text" href={"/" + locale + "/cart"}>
              {tr("view")}
            </Link>
          </div>
          <CartLines quote={quote} editable={false} />
          {totals}
          <label className="cu-check">
            <input type="checkbox" required {...register("terms")} />
            <span>
              {tr("accept")}{" "}
              <Link className="cu-text" target="_blank" href={"/" + locale + "/terms"}>
                {tr("terms")}
              </Link>
            </span>
          </label>
          <Notice error={warning} />
          <button disabled={!quote || !!error || isSubmitting} type="submit" className="cu-button">
            <LockKeyhole size={18} />
            {tr("order")}
          </button>
        </aside>
      </form>
    </div>
  );
}
