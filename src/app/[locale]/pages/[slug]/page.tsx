import { Sections } from "@/components/storefront/home";
import { storefront } from "@/modules/server";
import { notFound } from "next/navigation";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ preview?: string }>;
}) {
  const { slug } = await params;
  const { settings } = await storefront((await searchParams).preview === "1");
  if (!Array.isArray(settings.pages?.[slug])) notFound();
  return <Sections page={slug} />;
}
