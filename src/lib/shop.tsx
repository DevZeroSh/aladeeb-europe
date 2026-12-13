"use client";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { NextIntlClientProvider, useFormatter } from "next-intl";
import { Toaster, toast } from "sonner";
import { api } from "./api";
import { useCart } from "@/stores/cart";
import {
  locales,
  type Locale,
  type Storefront,
  type Product,
  type Line,
} from "./types";
const Context = createContext<
  (Storefront & { locale: Locale; refresh: () => Promise<void> }) | null
>(null);
export function useShop() {
  const store = useContext(Context)!;
  const fmt = useFormatter();
  const locale = store.locale;
  return {
    ...store,
    t: (
      en: string,
      ar: string,
      de?: string,
      nl?: string,
      fr?: string,
      tr?: string,
    ) => [en, ar, de, nl, fr, tr][locales.indexOf(locale)] || en,
    money: (cents: number) =>
      fmt.number(cents / 100, { style: "currency", currency: "EUR" }),
    name: (p: Product) => p.names?.[locale] || p.name,
  };
}
type Saved = { items: Line[]; wishlist: string[] };
export function ShopProvider({
  initial,
  locale,
  children,
}: {
  initial: Storefront;
  locale: Locale;
  children: React.ReactNode;
}) {
  const [state, update] = useState(initial);
  const refresh = useCallback(
    async () => update(await api<Storefront>("/api/storefront")),
    [],
  );
  const userId = state.user?.id;
  useEffect(() => {
    let active = true,
      off: (() => void) | undefined;
    async function sync() {
      await useCart.persist.rehydrate();
      if (!active) return;
      const local = useCart.getState();
      if (local.owner && local.owner !== userId)
        useCart.setState({ owner: undefined, items: [], wishlist: [] });
      if (!userId) return;
      const remote = await api<Saved>("/api/cart");
      if (!active) return;
      const guest = useCart.getState();
      if (!guest.owner) {
        for (const line of guest.items) {
          const prior = remote.items.find((i) => i.id === line.id);
          if (prior) prior.qty = Math.min(9999, prior.qty + line.qty);
          else remote.items.push(line);
        }
        remote.wishlist = Array.from(
          new Set([...remote.wishlist, ...guest.wishlist]),
        );
      }
      useCart.setState({ ...remote, owner: userId });
      let pending = Promise.resolve();
      const save = ({ items, wishlist }: Saved) => {
        pending = pending
          .then(async () => {
            if (active) await api("/api/cart", { items, wishlist });
          })
          .catch(() => {
            toast.error("Cart sync failed");
          });
      };
      if (!guest.owner) save(remote);
      off = useCart.subscribe((s, p) => {
        if (p.items !== s.items || p.wishlist !== s.wishlist) save(s);
      });
    }
    sync().catch(() => toast.error("Cart sync failed"));
    return () => {
      active = false;
      off?.();
    };
  }, [userId]);
  return (
    <NextIntlClientProvider
      locale={locale}
      messages={{}}
      timeZone="Europe/Amsterdam"
    >
      <Context.Provider value={{ ...state, locale, refresh }}>
        {children}
        <Toaster
          position="bottom-center"
          dir={locale === "ar" ? "rtl" : "ltr"}
        />
      </Context.Provider>
    </NextIntlClientProvider>
  );
}
