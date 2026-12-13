import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Line } from "@/lib/types";
type Cart = {
  owner?: string;
  items: Line[];
  wishlist: string[];
  open: boolean;
  country: string;
  setCountry: (country: string) => void;
  setOpen: (open: boolean) => void;
  add: (id: string, qty?: number) => void;
  setQty: (id: string, qty: number) => void;
  toggle: (id: string) => void;
  clear: () => void;
};
export const useCart = create<Cart>()(
  persist(
    (set) => ({
      items: [],
      wishlist: [],
      open: false,
      country: "NL",
      setCountry: (country) => set({ country }),
      setOpen: (open) => set({ open }),
      add: (id, qty = 1) =>
        set((s) => ({
          open: true,
          items: [
            ...s.items.filter((i) => i.id !== id),
            {
              id,
              qty: Math.min(
                9999,
                (s.items.find((i) => i.id === id)?.qty || 0) + qty,
              ),
            },
          ],
        })),
      setQty: (id, qty) =>
        set((s) => ({
          items: s.items
            .map((i) => (i.id === id ? { id, qty } : i))
            .filter((i) => i.qty > 0),
        })),
      toggle: (id) =>
        set((s) => ({
          wishlist: s.wishlist.includes(id)
            ? s.wishlist.filter((i) => i !== id)
            : [...s.wishlist, id],
        })),
      clear: () => set({ items: [], open: false }),
    }),
    {
      name: "aladeeb-basket",
      skipHydration: true,
      partialize: ({ items, wishlist, country, owner }) => ({
        items,
        wishlist,
        country,
        owner,
      }),
    },
  ),
);
