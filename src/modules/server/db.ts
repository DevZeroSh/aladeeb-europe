import { DatabaseSync } from "node:sqlite";
import {
  createHash,
  randomBytes,
  randomUUID,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import { dirname, resolve } from "node:path";
import { mkdirSync } from "node:fs";
import seed from "../../data/products.json";
import type { Line, Product, Settings, User } from "../../lib/types";
import {
  resources,
  operations,
  type AdminData,
  type Customer,
  type Role,
} from "./contracts";

export class Problem extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message);
  }
}
export function check(
  test: unknown,
  message: string,
  status = 400,
): asserts test {
  if (!test) throw new Problem(message, status);
}
export const uuid = randomUUID;
export const now = () => new Date().toISOString();
export function digest(raw: string) {
  return createHash("sha256").update(raw).digest("hex");
}
export function same(a: string, b: string) {
  return timingSafeEqual(Buffer.from(digest(a)), Buffer.from(digest(b)));
}
export function passwordHash(
  password: string,
  salt = randomBytes(16).toString("hex"),
) {
  return (
    salt +
    ":" +
    scryptSync(password, salt, 64, {
      N: 32768,
      maxmem: 64 * 1024 * 1024,
    }).toString("hex")
  );
}
export type Cart = { items: Line[]; wishlist: string[] };
type Session = { userId: string; hash: string; expires: number };
type Auth = { id: string; password: string; cart: Cart; subscription?: string };
type State = Omit<AdminData, "user" | "permissions" | "connected"> & {
  sessions: Session[];
  accounts: Auth[];
  events: { key: string; value: string; date: string }[];
  seeded: boolean;
};
export function actor(state: State, token: string): Customer | undefined {
  const hashed = digest(token);
  const id = state.sessions.find(
    (s) => s.expires > Date.now() && s.hash === hashed,
  )?.userId;
  return state.customers.find((c) => c.id === id && !c.suspended);
}
export function session(state: State, id: string) {
  const token = randomBytes(32).toString("hex");
  state.sessions = state.sessions.filter((s) => s.expires > Date.now());
  state.sessions.push({
    userId: id,
    hash: digest(token),
    expires: Date.now() + 7 * 86400000,
  });
  return token;
}
export function profile({ id, email, name, role }: Customer): User {
  return { id, email, name, role };
}
export function createCustomer(
  state: State,
  name: string,
  email: string,
  password: string,
  role = "customer",
) {
  check(
    !state.customers.some((c) => c.email === email),
    "Email unavailable",
    409,
  );
  const user: Customer = {
    id: uuid(),
    email,
    name,
    role,
    suspended: false,
    addresses: [],
    createdAt: now(),
  };
  state.accounts.push({
    id: user.id,
    password: passwordHash(password),
    cart: { items: [], wishlist: [] },
  });
  state.customers.push(user);
  return user;
}
export function queue(s: State, entity: string, entityId: string) {
  s.queue.unshift({
    id: uuid(),
    entity,
    entityId,
    status: "queued",
    date: now(),
    attempts: 0,
  });
}
export function stock(s: State, item: Product, delta: number, reason: string) {
  check(
    Number.isInteger(delta) && item.stock + delta >= 0,
    "Insufficient stock",
    409,
  );
  item.stock += delta;
  if (delta) {
    s.movements.unshift({ date: now(), productId: item.id, delta, reason });
    queue(s, "inventory", item.id);
  }
}
export function audit(
  s: State,
  user: Customer | undefined,
  action: string,
  detail = "",
) {
  s.audit.unshift({
    date: now(),
    actor: user?.email || "guest",
    action,
    detail,
  });
}

export const allPermissions = resources.flatMap((r) =>
  operations.map((op) => r + "." + op),
);
function role(name: string, ...areas: string[]): Role {
  return {
    name,
    permissions: allPermissions.filter(
      (p) => areas.includes(p.split(".")[0]) || areas.includes(p),
    ),
  };
}
function initial(): State {
  const roles = [
    role("super_admin", ...resources),
    role("admin", ...resources.filter((r) => r !== "roles")),
    role("sales_manager", "orders", "customers", "reports", "products.read"),
    role("marketing_manager", "marketing", "content", "media", "products.read"),
    role("warehouse_manager", "inventory", "products.read", "orders.read"),
    role("accountant", "reports", "orders.read", "orders.export"),
    role("support", "customers.read", "orders.read"),
    role("content_editor", "content", "media", "products.read"),
  ];
  const settings: Settings = {};
  return {
    seeded: false,
    accounts: [],
    sessions: [],
    events: [],
    products: [],
    orders: [],
    customers: [],
    versions: [],
    media: [],
    coupons: [],
    prices: [],
    settings,
    newsletter: [],
    tickets: [],
    movements: [],
    audit: [],
    queue: [],
    roles,
    shipping: [
      {
        id: "standard",
        name: "Standard",
        countries: "NL DE FR BE AT ES IT GB TR LU DK PL SE IE".split(" "),
        cost: 495,
        perKg: 0,
        freeFrom: 5000,
        minimum: 0,
        days: "3–5",
        taxBps: 900,
      },
    ],
  };
}

// One process-independent SQLite write lock encloses validation, pricing, inventory,
// payment events, idempotency records and the order. No awaits inside this boundary.
const handles = new Map<string, DatabaseSync>();
export function database() {
  const path = resolve(process.env.LOCAL_DB_PATH || ".local/store.sqlite");
  const hit = handles.get(path);
  if (hit) return hit;
  mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec(`PRAGMA busy_timeout=5000;
 PRAGMA journal_mode=WAL;
 CREATE TABLE IF NOT EXISTS sandbox(id INTEGER PRIMARY KEY CHECK(id=1), payload TEXT NOT NULL CHECK(json_valid(payload)));
 CREATE TABLE IF NOT EXISTS limits(key TEXT PRIMARY KEY, until INTEGER, hits INTEGER);
 `);
  handles.set(path, db);
  return db;
}
export function rateLimit(key: string, limit: number) {
  const db = database();
  db.prepare("DELETE FROM limits WHERE until < ?").run(Date.now());
  const row = db
    .prepare(
      "INSERT INTO limits VALUES(?,?,1) ON CONFLICT(key) DO UPDATE SET hits=hits+1 RETURNING hits",
    )
    .get(digest(key), Date.now() + 60000);
  check(
    Number(row?.hits) <= limit,
    "Too many requests. Please retry in a minute.",
    429,
  );
}
export function transaction<T>(fn: (state: State) => T, write = true): T {
  const db = database();
  db.exec("BEGIN IMMEDIATE");
  try {
    const row = db.prepare("SELECT payload FROM sandbox WHERE id=1").get();
    const s: State = row ? JSON.parse(String(row.payload)) : initial();
    let dirty = !row;
    if (!s.seeded && seed.length) {
      s.products = structuredClone(seed) as Product[];
      s.seeded = true;
      dirty = true;
    }
    const email = process.env.DEV_ADMIN_EMAIL?.trim().toLowerCase();
    const password = process.env.DEV_ADMIN_PASSWORD;
    if (
      email &&
      password &&
      password.length >= 10 &&
      !s.customers.some((c) => c.role === "super_admin")
    ) {
      createCustomer(s, "Local admin", email, password, "super_admin");
      dirty = true;
    }
    const data = fn(s);
    if (write || dirty)
      db.prepare("INSERT OR REPLACE INTO sandbox VALUES(1,?)").run(
        JSON.stringify(s),
      );
    db.exec("COMMIT");
    return data;
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}
export type { State };
