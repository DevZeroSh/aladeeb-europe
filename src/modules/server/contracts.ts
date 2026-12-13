import type { Product, Line, User, Settings } from "../../lib/types";

export type Address = {
  street: string;
  city: string;
  postcode: string;
  country: string;
};
export type Checkout = {
  items: Line[];
  country: string;
  coupon?: string;
  shippingId: string;
  name: string;
  email: string;
  phone: string;
  address: Address;
  billing?: Address;
  terms: boolean;
  idempotencyKey: string;
  locale: string;
  simulateFailure?: boolean;
  expectedTotal: number;
};
export type Shipping = {
  id: string;
  name: string;
  countries: string[];
  cost: number;
  perKg: number;
  freeFrom?: number;
  minimum: number;
  days: string;
  taxBps: number;
};
export type Quote = {
  subtotal: number;
  tax: number;
  shipping: number;
  discount: number;
  total: number;
  items: (Line & {
    name: string;
    price: number;
    image: string;
    sku?: string;
  })[];
  methods: Shipping[];
  shippingId: string;
  minimum: number;
  weight: number;
};
export const statuses = [
  "pending",
  "processing",
  "shipped",
  "completed",
  "cancelled",
  "returned",
] as const;
export type Status = (typeof statuses)[number];
export type Order = Omit<Checkout, "items"> &
  Quote & {
    id: string;
    createdAt: string;
    userId?: string;
    role: string;
    token?: string;
    status: Status;
    payment: "paid" | "failed" | "refunded" | "partially_refunded";
    refunded: number;
    history: { date: string; event: string }[];
    trackingNumber?: string;
    trackingUrl?: string;
    invoice?: string;
    notes?: string[];
  };
export type BusinessForm = Address & {
  company: string;
  name: string;
  email: string;
  phone: string;
  vat: string;
  registration: string;
  activity: string;
};
export type Business = BusinessForm & {
  userId: string;
  status: "pending" | "approved" | "rejected";
};
export type Ticket = {
  type: "refund" | "return" | "quote" | "delete" | "contact";
  name: string;
  email: string;
  message: string;
  orderId?: string;
  id: string;
  createdAt: string;
  resolved?: boolean;
  userId?: string;
};
export type Account = {
  user: User;
  addresses: Address[];
  orders: Order[];
  business?: Business;
  newsletter: boolean;
  tickets: Ticket[];
  subscription?: string;
  prices: Price[];
};
export type AccountAction =
  | { action: "profile"; name: string; addresses: Address[] }
  | { action: "password"; password: string; newPassword: string }
  | {
      action: "request";
      type: "refund" | "return" | "quote" | "delete";
      orderId?: string;
      message: string;
    }
  | { action: "newsletter"; enabled: boolean }
  | { action: "subscription"; productId: string | null };

export type Coupon = {
  code: string;
  percent: number;
  minimum: number;
  active: boolean;
  expires?: string;
};
export type Price = {
  id: string;
  productId: string;
  price: number;
  role: "wholesale" | "distributor" | "customer";
  userId?: string;
  country?: string;
  minQty: number;
  caseSize?: number;
};
export type Customer = User & {
  suspended: boolean;
  createdAt: string;
  business?: Business;
  addresses: Address[];
};
export type Media = { id: string; url: string; folder: string; alt: string };
export const resources = [
  "products",
  "orders",
  "customers",
  "inventory",
  "marketing",
  "settings",
  "roles",
  "integrations",
  "content",
  "media",
  "reports",
] as const;
export const operations = [
  "read",
  "create",
  "edit",
  "delete",
  "export",
] as const;
export type Role = { name: string; permissions: string[] }; // e.g. products.edit
export type Audit = {
  date: string;
  actor: string;
  action: string;
  detail: string;
};
export type Integration = {
  id: string;
  date: string;
  entity: string;
  entityId: string;
  status: string;
  attempts: number;
  error?: string;
};
export type AdminData = {
  user: User;
  permissions: string[];
  roles: Role[];
  orders: Order[];
  customers: Customer[];
  products: Product[];
  settings: Settings;
  draft?: Settings;
  versions: { date: string; settings: Settings }[];
  media: Media[];
  coupons: Coupon[];
  prices: Price[];
  shipping: Shipping[];
  newsletter: { email: string; date: string; locale: string }[];
  tickets: Ticket[];
  movements: {
    date: string;
    productId: string;
    delta: number;
    reason: string;
  }[];
  audit: Audit[];
  queue: Integration[];
  connected: boolean;
};
export type AdminAction =
  | { action: "saveProduct"; product: Product }
  | { action: "saveProducts"; products: Product[]; setStock?: boolean }
  | {
      action: "stock";
      id: string;
      stock: number;
      expectedStock?: number;
      reason: string;
    }
  | { action: "saveSettings"; settings: Settings; draft?: boolean }
  | { action: "saveRole"; role: Role }
  | { action: "saveShipping"; shipping: Shipping[] }
  | { action: "savePrices"; prices: Price[] }
  | { action: "saveCoupons"; coupons: Coupon[] }
  | {
      action: "saveCustomer";
      id: string;
      role: string;
      suspended: boolean;
      businessStatus?: Business["status"];
    }
  | {
      action: "saveOrder";
      id: string;
      status: Status;
      trackingNumber?: string;
      trackingUrl?: string;
      note?: string;
    }
  | { action: "refund"; id: string; amount: number; idempotencyKey: string }
  | { action: "resolve"; id: string }
  | { action: "deleteMedia"; id: string }
  | { action: "sync"; id?: string };
