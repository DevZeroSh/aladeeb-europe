"use server";
import { headers } from "next/headers";
import { subscribe } from "@/modules/server/account";
import { rateLimit, transaction } from "@/modules/server/db";
export async function newsletter(data: FormData, locale: string) {
  const values = await headers();
  const peer =
    process.env.TRUST_PROXY === "true"
      ? values.get("x-real-ip") || "local"
      : "local";
  try {
    rateLimit(peer + ":newsletter", 30);
    transaction((state) =>
      subscribe(state, {
        email: data.get("email"),
        consent: data.has("consent"),
        locale,
      }),
    );
    return true;
  } catch {
    return false;
  }
}
