import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  actor,
  check,
  rateLimit,
  same,
  transaction,
  Problem,
  type State,
} from "../../../modules/server/db";
import { cookieName } from "../../../modules/server";
import {
  catalog,
  checkout,
  id,
  items,
  publicOrder,
  quote,
  refund,
  verified,
} from "../../../modules/server/commerce";
import {
  account,
  auth,
  contact,
  invoice,
  login,
  logout,
  subscribe,
  update,
  wholesale,
} from "../../../modules/server/account";
import { admin, adminData, permissions } from "../../../modules/server/admin";
import { apiKey, exportEntities, webhook } from "../../../modules/server/erp";
import { upload, readFile, removeFile } from "../../../modules/server/media";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ path: string[] }> };
function json(body: unknown, token?: string) {
  const response = NextResponse.json(body, {
    headers: { "Cache-Control": "private, no-store" },
  });
  if (token !== undefined)
    response.cookies.set(cookieName, token, {
      maxAge: token ? 604800 : 0,
      secure: process.env.SECURE_COOKIES === "true",
      httpOnly: true,
      sameSite: "lax",
      path: "/",
    });
  return response;
}
function connectedRead(
  s: State,
  req: NextRequest,
  path: string,
  token: string,
) {
  const u = actor(s, token);
  switch (path) {
    case "storefront":
      return json(
        catalog(
          s,
          u,
          !!(
            req.nextUrl.searchParams.get("preview") === "1" &&
            u &&
            permissions(s, u).includes("content.read")
          ),
        ),
      );
    case "shipping":
      return json([...new Set(s.shipping.flatMap((m) => m.countries))]);
  }
  if (path.startsWith("media/")) {
    const key = path.slice(6);
    check(
      s.media.some((f) => f.id === key),
      "Missing file",
      404,
    );
    return new NextResponse(new Uint8Array(readFile(key)), {
      headers: {
        "Content-Type": "image/webp",
        "Cache-Control": "public, max-age=86400",
      },
    });
  }
  if (path.startsWith("orders/")) {
    const [, oid, doc] = path.split("/");
    const o = s.orders.find((o) => o.id === oid);
    const access = req.nextUrl.searchParams.get("token");
    check(
      o &&
        ((u &&
          (o.userId === u.id || permissions(s, u).includes("orders.read"))) ||
          (access && o.token && same(access, o.token))),
      "Order unavailable",
      404,
    );
    if (doc === "invoice")
      return new NextResponse(invoice(o), {
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "private, no-store",
          "Content-Security-Policy":
            "default-src 'none'; frame-ancestors 'none'",
          "Referrer-Policy": "no-referrer",
        },
      });
    return json(publicOrder(o));
  }
  if (path.startsWith("v1/")) {
    apiKey(req.headers);
    return json(
      exportEntities(s, path.slice(3), req.nextUrl.searchParams.get("page")),
    );
  }
  check(u, "Sign in required", 401);
  switch (path) {
    case "admin":
      return json(adminData(s, u));
    case "account":
      return json(account(s, u));
    case "account/export": {
      const res = json({ ...account(s, u), cart: auth(s, u).cart });
      res.headers.set(
        "Content-Disposition",
        'attachment; filename="my-data.json"',
      );
      return res;
    }
    case "cart":
      return json(auth(s, u).cart);
    default:
      throw new Problem("Unknown endpoint", 404);
  }
}
function connectedWrite(
  s: State,
  req: NextRequest,
  path: string,
  token: string,
  raw: string,
) {
  if (path === "v1/webhooks") {
    apiKey(req.headers);
    return json(webhook(s, raw, req.headers));
  }
  if (path === "payments/webhook") {
    const event = z
      .object({
        id,
        orderId: id,
        event: z.literal("mock.refund"),
        amount: z.number().int().min(1),
      })
      .parse(verified(raw, req.headers, process.env.MOCK_WEBHOOK_SECRET));
    const order = s.orders.find((o) => o.id === event.orderId);
    check(order, "Order unavailable", 404);
    refund(s, order, event.amount, "hook:" + event.id);
    return json({ ok: true });
  }
  const body: unknown = JSON.parse(raw || "{}");
  const u = actor(s, token);
  switch (path) {
    case "login":
    case "register": {
      const result = login(s, body, path === "register");
      logout(s, token);
      return json(result.data, result.token);
    }
    case "logout":
      logout(s, token);
      return json(null, "");
    case "contact":
      contact(s, body);
      return json({ ok: true });
    case "newsletter":
      subscribe(s, body);
      return json({ ok: true });
    case "quote":
      return json(quote(s, body, u));
    case "checkout": {
      const previousCount = s.orders.length;
      const result = checkout(s, body, u);
      if (u && result.payment === "paid" && s.orders.length > previousCount)
        auth(s, u).cart.items = [];
      return json(result);
    }
  }
  check(u, "Sign in required", 401);
  switch (path) {
    case "admin": {
      check(permissions(s, u).length, "Staff only", 403);
      const result = admin(s, u, body);
      if (result.deleted) removeFile(result.deleted.id);
      return json({ ok: true });
    }
    case "cart": {
      const cart = z
        .object({ items, wishlist: z.array(id).max(1000) })
        .parse(body);
      auth(s, u).cart = cart;
      return json(cart);
    }
    case "wholesale":
      wholesale(s, u, body);
      return json({ ok: true });
    case "account":
      update(s, u, body, token);
      return json({ ok: true });
    default:
      throw new Problem("Unknown endpoint", 404);
  }
}

async function limitedJson(req: NextRequest, limit: number) {
  const reader = req.body?.getReader();
  if (!reader) return "";
  const decoder = new TextDecoder();
  let raw = "";
  let bytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) return raw + decoder.decode();
    bytes += value.byteLength;
    if (bytes > limit) {
      await reader.cancel();
      throw new Problem("Payload too large", 413);
    }
    raw += decoder.decode(value, { stream: true });
  }
}

async function handle(req: NextRequest, context: Context) {
  try {
    const path = (await context.params).path.join("/");
    const token = req.cookies.get(cookieName)?.value || "";
    if (req.method === "GET")
      return transaction((s) => connectedRead(s, req, path, token), false);
    const origin = req.headers.get("origin");
    check(
      req.headers.get("sec-fetch-site") !== "cross-site" &&
        (!origin ||
          (URL.canParse(origin) &&
            /^https?:\/\//.test(origin) &&
            new URL(origin).host === req.headers.get("host"))),
      "Origin denied",
      403,
    );
    const authPath = ["register", "login", "contact", "newsletter"].includes(
      path,
    );
    const peer =
      process.env.TRUST_PROXY === "true"
        ? req.headers.get("x-real-ip") || "local"
        : "local";
    rateLimit(peer + ":" + path, authPath ? 30 : 300);
    if (path === "admin/media") return json(await upload(req, token));
    const size = path === "admin" ? 5_500_000 : 100_000;
    check(
      Number(req.headers.get("content-length") || 0) <= size,
      "Payload too large",
      413,
    );
    check(
      req.headers.get("content-type")?.split(";")[0] === "application/json",
      "JSON required",
      415,
    );
    const raw = await limitedJson(req, size);
    return transaction(
      (s) => connectedWrite(s, req, path, token, raw),
      path !== "quote",
    );
  } catch (e) {
    if (e instanceof Problem)
      return NextResponse.json({ error: e.message }, { status: e.status });
    if (e instanceof z.ZodError) {
      const issue = e.issues[0];
      return NextResponse.json(
        { error: issue.path.join(".") + " · " + issue.message },
        { status: 400 },
      );
    }
    if (e instanceof SyntaxError)
      return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
    console.error(
      "Sandbox request failed",
      e instanceof Error ? e.name : "unknown error",
    );
    return NextResponse.json({ error: "Request failed" }, { status: 500 });
  }
}
export const GET = handle;
export const POST = handle;
