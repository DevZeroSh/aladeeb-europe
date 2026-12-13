import { AccountPage } from "@/components/customer/Account";
export const metadata = {
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  return (
    <AccountPage
      next={next === "checkout" || next === "wholesale" ? next : undefined}
    />
  );
}
