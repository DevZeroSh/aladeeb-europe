import { CheckoutPage } from "@/components/customer/Checkout";
export const metadata = {
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};
export default function Page() {
  return <CheckoutPage />;
}
