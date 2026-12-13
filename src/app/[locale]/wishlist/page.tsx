import { Catalog } from "@/components/storefront/shop";
export const metadata = { robots: { index: false, follow: false } };
export default function Wishlist() {
  return <Catalog wishlist />;
}
