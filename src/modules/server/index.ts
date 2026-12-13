import { cookies } from "next/headers";
import { actor, transaction } from "./db";
import { catalog } from "./commerce";
import { permissions } from "./admin";
export const cookieName = "aladeeb_session";
export async function storefront(preview = false) {
  const token = (await cookies()).get(cookieName)?.value || "";
  return transaction((s) => {
    const user = actor(s, token);
    const allowed = !!(
      preview &&
      user &&
      permissions(s, user).includes("content.read")
    );
    return catalog(s, user, allowed);
  }, false);
}
