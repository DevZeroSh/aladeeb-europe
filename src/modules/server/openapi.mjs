import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import ts from "typescript";

const schemas = {};
const ref = (name) => ({ $ref: "#/components/schemas/" + name });
const arr = (items) => ({ type: "array", items });
const obj = (properties, required = Object.keys(properties)) => ({
  type: "object",
  properties,
  required,
});
const str = { type: "string" },
  num = { type: "integer" },
  bool = { type: "boolean" };
const dates = { type: "string", format: "date-time" };
const text = (node, source) => node.getText(source);
function convert(n, s) {
  const type = text(n, s);
  if (type === "Locale") return ref("Locale");
  if (ts.isTypeReferenceNode(n)) {
    const key = text(n.typeName, s);
    if (key === "Omit") return obj({}, []);
    if (key === "Record")
      return {
        type: "object",
        additionalProperties: convert(n.typeArguments[1], s),
      };
    if (key === "Partial") return convert(n.typeArguments[0], s);
    return ref(key);
  }
  if (ts.isArrayTypeNode(n)) return arr(convert(n.elementType, s));
  if (ts.isUnionTypeNode(n))
    return { anyOf: n.types.map((t) => convert(t, s)) };
  if (ts.isIntersectionTypeNode(n))
    return { allOf: n.types.map((t) => convert(t, s)) };
  if (ts.isParenthesizedTypeNode(n)) return convert(n.type, s);
  if (ts.isTypeLiteralNode(n)) {
    const props = Object.fromEntries(
      n.members.map((m) => [text(m.name, s), convert(m.type, s)]),
    );
    return obj(
      props,
      n.members.filter((m) => !m.questionToken).map((m) => text(m.name, s)),
    );
  }
  if (ts.isLiteralTypeNode(n)) {
    if (type === "null") return { type: "null" };
    return { const: n.literal.text };
  }
  return { type: type === "number" ? "integer" : type };
}
for (const path of ["src/lib/types.ts", "src/modules/server/contracts.ts"]) {
  const source = ts.createSourceFile(
    path,
    readFileSync(path, "utf8"),
    ts.ScriptTarget.Latest,
    true,
  );
  for (const node of source.statements) {
    if (ts.isTypeAliasDeclaration(node))
      schemas[node.name.text] = convert(node.type, source);
    if (ts.isVariableStatement(node))
      for (const decl of node.declarationList.declarations) {
        const key = decl.name.text;
        const list = decl.initializer.expression;
        if (list?.elements)
          schemas[key === "statuses" ? "Status" : "Locale"] = {
            type: "string",
            enum: list.elements.map((x) => x.text),
          };
      }
  }
}
schemas.Order.allOf[0] = ref("Checkout");
schemas.Cart = obj({ items: arr(ref("Line")), wishlist: arr(str) });
schemas.Ok = obj({ ok: { const: true } });
schemas.Error = obj({ error: str });
schemas.Hook = {
  oneOf: [
    obj({
      id: str,
      event: { const: "inventory.set" },
      productId: str,
      expected: num,
      stock: num,
    }),
    obj(
      { id: str, event: { const: "ack" }, outboxId: str, ok: bool, error: str },
      ["id", "event", "outboxId", "ok"],
    ),
  ],
};
schemas.OrderExport = { ...schemas.Order };
schemas.Inventory = obj({ id: str, sku: str, stock: num }, ["id", "stock"]);
schemas.Payment = obj({
  id: str,
  payment: str,
  total: num,
  refunded: num,
  events: arr(obj({ date: dates, event: str })),
});
const paths = {};
const parameter = (
  name,
  location = "query",
  schema = str,
  required = false,
) => ({ name, in: location, schema, required });
const signatures = [
  parameter("X-Timestamp", "header", str, true),
  parameter("X-Signature", "header", str, true),
];
const staff = [{ session: [] }];
const bearer = [{ erp: [] }];
const guest = [...staff, { tracking: [] }];
function endpoint(
  path,
  summary,
  output,
  input,
  security = [],
  parameters = [],
  format = "application/json",
  content = "application/json",
) {
  const entry = (paths["/api/" + path] ??= {});
  const operation = {
    summary,
    security,
    parameters,
    responses: {
      200: {
        description: "Success",
        content: { [format]: { schema: output } },
      },
      default: {
        description: "Request failed",
        content: { "application/json": { schema: ref("Error") } },
      },
    },
  };
  if (input)
    operation.requestBody = {
      required: true,
      content: { [content]: { schema: input } },
    };
  entry[input ? "post" : "get"] = operation;
}
endpoint(
  "storefront",
  "Published catalog and optional staff preview",
  ref("Storefront"),
  null,
  [],
  [parameter("preview")],
);
endpoint("shipping", "Configured shipping country codes", arr(str));
endpoint(
  "register",
  "Create account and issue session",
  ref("User"),
  obj({ name: str, email: str, password: str }),
);
endpoint(
  "login",
  "Issue session",
  ref("User"),
  obj({ email: str, password: str }),
);
endpoint("logout", "Revoke session", { type: "null" }, obj({}));
endpoint(
  "contact",
  "Submit contact request",
  ref("Ok"),
  obj({ name: str, email: str, message: str }),
);
endpoint(
  "newsletter",
  "Store explicit marketing consent",
  ref("Ok"),
  obj({ email: str, consent: { const: true }, locale: str }),
);
endpoint(
  "quote",
  "Calculate eligible pricing, delivery and included tax",
  ref("Quote"),
  obj({ items: arr(ref("Line")), country: str, shippingId: str, coupon: str }, [
    "items",
    "country",
  ]),
);
endpoint(
  "checkout",
  "Place an idempotent mock order",
  ref("Order"),
  ref("Checkout"),
);
endpoint("account", "Read own account", ref("Account"), null, staff);
endpoint(
  "account",
  "Update own account or submit request",
  ref("Ok"),
  ref("AccountAction"),
  staff,
);
endpoint(
  "account/export",
  "Download account and saved cart",
  { allOf: [ref("Account"), obj({ cart: ref("Cart") })] },
  null,
  staff,
);
endpoint("cart", "Read persisted shopping state", ref("Cart"), null, staff);
endpoint(
  "cart",
  "Replace persisted shopping state",
  ref("Cart"),
  ref("Cart"),
  staff,
);
endpoint(
  "wholesale",
  "Submit a trade application",
  ref("Ok"),
  ref("BusinessForm"),
  staff,
);
endpoint("orders/{id}", "Access private order", ref("Order"), null, guest, [
  parameter("id", "path", str, true),
]);
endpoint(
  "orders/{id}/invoice",
  "Read printable development invoice",
  str,
  null,
  guest,
  [parameter("id", "path", str, true)],
  "text/html",
);
endpoint("admin", "Read permitted staff data", ref("AdminData"), null, staff);
endpoint(
  "admin",
  "Execute protected staff operation",
  ref("Ok"),
  ref("AdminAction"),
  staff,
);
endpoint(
  "admin/media",
  "Re-encode an image",
  ref("Media"),
  obj(
    {
      file: { type: "string", format: "binary" },
      alt: str,
      folder: str,
      width: num,
    },
    ["file"],
  ),
  staff,
  [],
  "application/json",
  "multipart/form-data",
);
endpoint(
  "media/{id}",
  "Read a public WebP image",
  { type: "string", format: "binary" },
  null,
  [],
  [parameter("id", "path", str, true)],
  "image/webp",
);
endpoint(
  "payments/webhook",
  "Apply signed mock refund event",
  ref("Ok"),
  obj({ event: { const: "mock.refund" }, orderId: str, id: str, amount: num }),
  [],
  signatures,
);
const data = {
  products: ref("Product"),
  categories: obj({ id: str, labels: ref("Translated") }, ["id"]),
  inventory: ref("Inventory"),
  prices: {
    anyOf: [
      ref("Price"),
      obj({ id: str, role: { const: "retail" }, price: num, productId: str }),
    ],
  },
  customers: ref("Customer"),
  orders: ref("OrderExport"),
  payments: ref("Payment"),
  returns: ref("Ticket"),
  outbox: ref("Integration"),
  invoices: obj({
    id: str,
    invoice: str,
    items: schemas.Quote.properties.items,
    tax: num,
    total: num,
  }),
  shipments: obj({ id: str, trackingNumber: str, trackingUrl: str }, [
    "id",
    "trackingNumber",
  ]),
};
schemas.OrderExport.allOf = [
  {
    ...schemas.Checkout,
    required: schemas.Checkout.required.filter((k) => k !== "idempotencyKey"),
  },
  ...schemas.Order.allOf.slice(1),
];
for (const [name, schema] of Object.entries(data)) {
  endpoint(
    "v1/" + name,
    "Page through " + name,
    obj({ page: num, size: num, total: num, items: arr(schema) }),
    null,
    bearer,
    [parameter("page", "query", { type: "integer", minimum: 1, default: 1 })],
  );
}
endpoint(
  "v1/webhooks",
  "Acknowledge delivery or reconcile inventory",
  ref("Ok"),
  ref("Hook"),
  bearer,
  signatures,
);
const spec = {
  openapi: "3.1.0",
  info: { title: "Aladeeb Europe local commerce API", version: "1.0.0" },
  servers: [{ url: "/" }],
  paths,
  components: {
    schemas,
    securitySchemes: {
      session: { type: "apiKey", in: "cookie", name: "aladeeb_session" },
      erp: { type: "http", scheme: "bearer" },
      tracking: { type: "apiKey", in: "query", name: "token" },
    },
  },
};
const out = JSON.stringify(spec, null, 2);
for (const [, name] of out.matchAll(/#\/components\/schemas\/(\w+)/g))
  if (!schemas[name]) throw Error(name);
mkdirSync("docs", { recursive: true });
writeFileSync("docs/openapi.json", out + "\n");
