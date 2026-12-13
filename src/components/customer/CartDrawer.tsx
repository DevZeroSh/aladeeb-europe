"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { ArrowRight, Minus, Plus, Trash2, X } from "lucide-react";
import { useCart } from "@/stores/cart";
import type { Quote } from "@/modules/server/contracts";
import { EmptyBag, Notice, useCustomer, useRemote } from "./shared";

export function CartLines({ quote, editable = true }: { quote?: Quote; editable?: boolean }) {
  const { products, locale, money, name, tr } = useCustomer();
  const { items, setQty, setOpen } = useCart();
  return (
    <ul className="cu-lines">
      {items.map(({ id, qty }) => {
        const p = products.find((p) => p.id === id);
        const q = quote?.items.find((p) => p.id === id);
        const label = p ? name(p) : tr("unavailable");
        const url = "/" + locale + "/product/" + p?.slug;
        return (
          <li key={id}>
            {p && (
              <Link href={url} className="cu-photo" onClick={() => setOpen(false)} tabIndex={-1} aria-hidden>
                <Image src={p.image} fill sizes="96px" alt="" />
              </Link>
            )}
            <div>
              {p ? (
                <Link href={url} onClick={() => setOpen(false)} className="cu-product">
                  {label}
                </Link>
              ) : (
                label
              )}
              {p && (
                <small>
                  {qty} × {money(q?.price ?? p.price)}
                </small>
              )}
              {editable && (
                <div className="cu-adjust">
                  <div className="cu-counter">
                    <button
                      type="button"
                      aria-label={tr("minus")}
                      disabled={qty <= 1}
                      onClick={() => setQty(id, qty - 1)}
                    >
                      <Minus size={15} />
                    </button>
                    <output>{qty}</output>
                    <button
                      type="button"
                      aria-label={tr("plus")}
                      disabled={!p || qty >= Math.min(p.stock, 9999)}
                      onClick={() => setQty(id, qty + 1)}
                    >
                      <Plus size={15} />
                    </button>
                  </div>
                  <button type="button" aria-label={tr("remove") + " " + label} onClick={() => setQty(id, 0)}>
                    <Trash2 size={16} />
                  </button>
                </div>
              )}
            </div>
            {p && <strong>{money((q?.price ?? p.price) * qty)}</strong>}
          </li>
        );
      })}
    </ul>
  );
}

export function CartDrawer() {
  const ref = useRef<HTMLDialogElement>(null);
  const { open, setOpen, items, country } = useCart();
  const { locale, tr, money } = useCustomer();
  const { data: quote, error } = useRemote<Quote>(open && items.length ? "/api/quote" : null, {
    items,
    country,
  });
  const close = () => setOpen(false);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);
  return (
    <dialog
      className="cu cu-drawer"
      ref={ref}
      aria-labelledby="bag-title"
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="cu-drawer-body">
        <div className="cu-row">
          <h2 id="bag-title">
            {tr("cart")} <sup>{items.reduce((n, i) => n + i.qty, 0)}</sup>
          </h2>
          <button type="button" aria-label={tr("close")} onClick={close}>
            <X />
          </button>
        </div>
        {!items.length ? (
          <EmptyBag>
            <Link className="cu-button" onClick={close} href={"/" + locale + "/shop"}>
              {tr("shop")}
            </Link>
          </EmptyBag>
        ) : (
          <>
            <div className="cu-scroll">
              <CartLines quote={quote} />
            </div>
            <div className="cu-drawer-end">
              <div className="cu-row">
                <strong>{tr("subtotal")}</strong>
                <strong aria-live="polite">{quote ? money(quote.subtotal) : "—"}</strong>
              </div>
              <Notice error={error} />
              <p className="cu-muted">{tr("calculated")}</p>
              <Link className="cu-button" onClick={close} href={"/" + locale + "/checkout"}>
                {tr("checkout")}
                <ArrowRight className="cu-arrow" size={18} />
              </Link>
              <Link className="cu-button cu-secondary" onClick={close} href={"/" + locale + "/cart"}>
                {tr("view")}
              </Link>
            </div>
          </>
        )}
      </div>
    </dialog>
  );
}
