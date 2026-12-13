"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { CircleCheck, CircleX, Download, Link2, Package, ReceiptText } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { useCart } from "@/stores/cart";
import type { AccountAction, Order, Quote } from "@/modules/server/contracts";
import { formatAddress, Loading, Notice, Totals, useCustomer, useRemote } from "./shared";
import { trackingPath } from "./validation";
import type { Key } from "./messages";

export function OrderPage({ id, token }: { id: string; token?: string }) {
  const result = useRemote<Order>("/api/orders/" + trackingPath(id, token));
  if (!result.data)
    return (
      <div className="cu cu-page">
        {result.error ? <Notice error={result.error} retry={result.reload} /> : <Loading />}
      </div>
    );
  return <OrderView order={result.data} token={token} />;
}
function OrderView({ order, token }: { order: Order; token?: string }) {
  const { tr, t, locale, money, user, products } = useCustomer();
  const { items, add } = useCart();
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const failed = order.payment === "failed";
  const lines: Quote["items"] = order.items;
  const invoice =
    "/api/orders/" +
    encodeURIComponent(order.id) +
    "/invoice" +
    (token ? "?token=" + encodeURIComponent(token) : "");
  const isOwner = !!user && order.userId === user.id;
  function reorder() {
    const valid = lines.every((line) => {
      const product = products.find((p) => p.id === line.id);
      return (
        product && Math.min(9999, product.stock) >= line.qty + (items.find((i) => i.id === line.id)?.qty || 0)
      );
    });
    if (!valid) {
      toast.error(tr("unavailable"));
      return;
    }
    lines.forEach((line) => add(line.id, line.qty));
  }
  async function request(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const body: AccountAction = {
      action: "request",
      type: form.get("type") === "return" ? "return" : "refund",
      orderId: order.id,
      message: String(form.get("reason")),
    };
    setBusy(true);
    setError("");
    try {
      await api("/api/account", body);
      setSent(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="cu cu-page">
      <div className="cu-badge">
        {failed ? <CircleX size={42} /> : <CircleCheck size={42} />}
        <span>{tr("mock")}</span>
      </div>
      <h1>{failed ? tr("failed") : token && order.status === "processing" ? tr("success") : tr("track")}</h1>
      <div className="cu-columns">
        <div className="cu-stack">
          <section>
            <div className="cu-row">
              <h2>{tr("number")}</h2>
              <strong dir="ltr">{order.id}</strong>
            </div>
            <p>{new Date(order.createdAt).toLocaleString(locale)}</p>
            <div className="cu-tile">
              <div className="cu-row">
                <span>{tr("status")}</span>
                <strong>{tr(order.status as Key)}</strong>
              </div>
              <div className="cu-row">
                <span>{tr("payment")}</span>
                <strong>{tr(order.payment === "partially_refunded" ? "partial" : order.payment)}</strong>
              </div>
              {order.refunded > 0 && (
                <div className="cu-row">
                  <span>{tr("refunded")}</span>
                  <strong>{money(order.refunded)}</strong>
                </div>
              )}
            </div>
            {order.trackingNumber && (
              <p>
                {tr("track")} · <bdi>{order.trackingNumber}</bdi>
              </p>
            )}
            {order.trackingUrl && /^https:\/\//i.test(order.trackingUrl) && (
              <a href={order.trackingUrl} target="_blank" rel="noopener noreferrer" className="cu-text">
                <Package size={18} />
                {tr("track")}
              </a>
            )}
            {token && (
              <button
                type="button"
                className="cu-text"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(window.location.href);
                    toast.success(tr("saved"));
                  } catch {
                    toast.error(tr("retry"));
                  }
                }}
              >
                <Link2 size={16} />
                {tr("copy")}
              </button>
            )}
            {failed && (
              <Link href={"/" + locale + "/checkout"} className="cu-button">
                {tr("retry")}
              </Link>
            )}
          </section>
          <section>
            <h2>{tr("address")}</h2>
            <p>{order.name}</p>
            <p>{formatAddress(order.address, locale)}</p>
            {order.billing && (
              <>
                <h3>{tr("billing")}</h3>
                <p>{formatAddress(order.billing, locale)}</p>
              </>
            )}
            <small>{order.methods.find((m) => m.id === order.shippingId)?.name}</small>
          </section>
          {isOwner && !failed && order.status !== "cancelled" && order.payment !== "refunded" && (
            <section>
              {sent ? (
                <p>{tr("submitted")}</p>
              ) : (
                <details>
                  <summary>
                    {t(
                      "Returns & refunds",
                      "الإرجاع والاسترداد",
                      "Rückgabe und Erstattung",
                      "Retouren en terugbetalingen",
                      "Retours et remboursements",
                      "İade ve geri ödeme",
                    )}
                  </summary>
                  <form onSubmit={request}>
                    <label className="cu-check">
                      <input type="radio" defaultChecked name="type" value="return" />
                      {tr("return")}
                    </label>
                    <label className="cu-check">
                      <input type="radio" name="type" value="refund" />
                      {tr("refund")}
                    </label>
                    <label>
                      {tr("reason")}
                      <textarea name="reason" maxLength={4000} required />
                    </label>
                    <Notice error={error} />
                    <button disabled={busy} className="cu-button">
                      {tr("apply")}
                    </button>
                  </form>
                </details>
              )}
            </section>
          )}
          <Link className="cu-text" href={"/" + locale + "/shop"}>
            {tr("continue")}
          </Link>
        </div>
        <aside className="cu-box">
          <h2>{tr("summary")}</h2>
          <ul>
            {lines.map((line) => (
              <li className="cu-row cu-order-line" key={line.id}>
                <span>
                  {line.qty} × {line.name}
                </span>
                <strong>{money(line.price * line.qty)}</strong>
              </li>
            ))}
          </ul>
          <Totals quote={order} />
          {order.invoice && (
            <>
              <a href={invoice} className="cu-button" target="_blank" rel="noreferrer">
                <ReceiptText size={17} />
                {tr("invoice")}
              </a>
              <a href={invoice} className="cu-text" download={order.invoice + ".html"}>
                <Download size={17} />
                {tr("download")} · HTML
              </a>
            </>
          )}
          {!failed && (
            <button type="button" className="cu-button cu-secondary" onClick={reorder}>
              {tr("reorder")}
            </button>
          )}
        </aside>
      </div>
    </div>
  );
}
