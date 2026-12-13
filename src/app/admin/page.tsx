"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  BarChart3,
  Boxes,
  BriefcaseBusiness,
  CheckCircle2,
  Coffee,
  ExternalLink,
  Images,
  KeyRound,
  LayoutTemplate,
  LogOut,
  Menu,
  Package,
  RefreshCw,
  ScrollText,
  ShoppingBag,
  TicketPercent,
  Truck,
  Users,
  Waypoints,
  X,
} from "lucide-react";
import {
  type AdminData,
  type AdminAction,
  type Media,
} from "@/modules/server/contracts";
import {
  OpsContext,
  type Language,
  type Translate,
} from "@/components/admin/ui";
import { Orders, Reports } from "@/components/admin/orders";
import { Products, Inventory } from "@/components/admin/products";
import { Content, Library } from "@/components/admin/content";
import { Customers, Prices } from "@/components/admin/customers";
import {
  Campaigns,
  Delivery,
  Access,
  Integrations,
  Audit,
} from "@/components/admin/settings";

class AdminError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function request<T>(path: string, body?: object): Promise<T> {
  const form = body instanceof FormData;
  const response = await fetch("/api/" + path, {
    method: body ? "POST" : "GET",
    cache: "no-store",
    headers: body && !form ? { "Content-Type": "application/json" } : undefined,
    body: form ? body : JSON.stringify(body),
  });
  const result = await response.json();
  if (!response.ok)
    throw new AdminError(result.error || response.statusText, response.status);
  return result;
}

function navigation(t: Translate) {
  return [
    {
      id: "reports",
      label: t("Overview", "نظرة عامة"),
      icon: BarChart3,
      view: Reports,
    },
    {
      id: "orders",
      label: t("Orders", "الطلبات"),
      icon: ShoppingBag,
      view: Orders,
    },
    {
      id: "products",
      label: t("Products", "المنتجات"),
      icon: Package,
      view: Products,
    },
    {
      id: "inventory",
      label: t("Inventory", "المخزون"),
      icon: Boxes,
      view: Inventory,
    },
    {
      id: "customers",
      label: t("Customers & requests", "العملاء والطلبات"),
      icon: Users,
      view: Customers,
    },
    {
      id: "prices",
      resource: "customers",
      label: t("Price lists", "قوائم الأسعار"),
      icon: BriefcaseBusiness,
      view: Prices,
    },
    {
      id: "marketing",
      label: t("Marketing", "التسويق"),
      icon: TicketPercent,
      view: Campaigns,
    },
    {
      id: "content",
      label: t("Site builder", "منشئ الموقع"),
      icon: LayoutTemplate,
      view: Content,
    },
    {
      id: "media",
      label: t("Media library", "مكتبة الوسائط"),
      icon: Images,
      view: Library,
    },
    {
      id: "settings",
      label: t("Shipping & tax", "الشحن والضرائب"),
      icon: Truck,
      view: Delivery,
    },
    {
      id: "roles",
      label: t("Access control", "الصلاحيات"),
      icon: KeyRound,
      view: Access,
    },
    {
      id: "integrations",
      label: t("ERP integration", "ربط ERP"),
      icon: Waypoints,
      view: Integrations,
    },
    {
      id: "audit",
      resource: "roles",
      label: t("Audit trail", "سجل التدقيق"),
      icon: ScrollText,
      view: Audit,
    },
  ];
}

export default function Admin() {
  const [data, setData] = useState<AdminData | null>();
  const [lang, setLang] = useState<Language>("en");
  const [hash, setHash] = useState("");
  const [busy, wait] = useState(false);
  const [open, toggle] = useState(false);
  const [error, setError] = useState("");
  const [notice, notify] = useState("");
  const [denied, setDenied] = useState(false);
  const t: Translate = (en, ar) => (lang === "ar" ? ar : en);
  const can = (key: string) => !!data?.permissions.includes(key);
  const menus = navigation(t).filter((item) =>
    can((item.resource || item.id) + ".read"),
  );
  const page = menus.find((i) => i.id === hash) || menus[0];

  useEffect(() => {
    let active = true;
    const change = () => {
      setHash(window.location.hash.slice(1));
      window.scrollTo({ top: 0, behavior: "instant" });
      toggle(false);
      setError("");
      notify("");
    };
    window.addEventListener("hashchange", change);
    request<AdminData>("admin")
      .then((response) => {
        if (active) setData(response);
      })
      .catch((e) => {
        if (!active) return;
        setData(null);
        if (e.status === 403) setDenied(true);
        else if (e.status !== 401) setError(e.message);
      });
    queueMicrotask(() => {
      if (!active) return;
      change();
      const requested = new URLSearchParams(window.location.search).get("lang");
      setLang(
        (requested || localStorage.getItem("admin.lang")) === "ar"
          ? "ar"
          : "en",
      );
    });
    return () => {
      active = false;
      window.removeEventListener("hashchange", change);
    };
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => notify(""), 3500);
    return () => clearTimeout(timer);
  }, [notice]);

  function clear() {
    setError("");
    notify("");
  }
  async function run<T>(action: () => Promise<T>) {
    if (busy) return;
    wait(true);
    clear();
    try {
      return await action();
    } catch (cause) {
      if (cause instanceof AdminError && cause.status === 401) setData(null);
      setError(
        cause instanceof Error
          ? cause.message
          : t("Request failed", "فشل الطلب"),
      );
    } finally {
      wait(false);
    }
  }

  async function load() {
    try {
      setData(await request<AdminData>("admin"));
      setDenied(false);
    } catch (e) {
      if (e instanceof AdminError && e.status === 403) {
        setData(null);
        setDenied(true);
      } else throw e;
    }
  }
  async function submit(body: AdminAction) {
    return !!(await run(async () => {
      await request("admin", body);
      await load();
      notify(t("Changes saved", "تم حفظ التغييرات"));
      return true;
    }));
  }
  async function upload(form: FormData) {
    return run(async () => {
      const file = await request<Media>("admin/media", form);
      await load();
      notify(t("Image uploaded", "تم رفع الصورة"));
      return file;
    });
  }
  function logout() {
    void run(async () => {
      await request("logout", {});
      setData(null);
      setDenied(false);
      toggle(false);
    });
  }
  const locale = lang === "ar" ? "ar-EG" : "en-IE";
  const currency = new Intl.NumberFormat(locale, {
    currency: "EUR",
    style: "currency",
  });
  const dates = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  });
  const language = (
    <button
      type="button"
      onClick={() => {
        const next = lang === "ar" ? "en" : "ar";
        localStorage.setItem("admin.lang", next);
        setLang(next);
      }}
    >
      {t("العربية", "English")}
    </button>
  );
  const sandbox = (
    <span className="pill warn">
      {t("Local sandbox", "بيئة محلية تجريبية")}
    </span>
  );
  const identity = (
    <div className="row identity">
      <Coffee size={31} />
      <div>
        <b>Aladeeb</b>
        <br />
        <small>{t("Store administration", "إدارة المتجر")}</small>
      </div>
    </div>
  );
  const store = (
    <Link href={"/" + lang}>
      <ExternalLink size={17} /> {t("View store", "زيارة المتجر")}
    </Link>
  );
  const exit = (
    <button type="button" disabled={busy} onClick={logout}>
      <LogOut size={17} />
      {t("Sign out", "تسجيل الخروج")}
    </button>
  );

  return (
    <div
      className="ops"
      lang={lang}
      dir={lang === "ar" ? "rtl" : "ltr"}
      aria-busy={busy}
    >
      {!data || !page ? (
        <main className="auth">
          <div className="panel">
            <div className="spread">
              {identity}
              {language}
            </div>
            <div>{sandbox}</div>
            {data === undefined ? (
              <p role="status">
                {t("Checking session…", "جارٍ التحقق من الجلسة…")}
              </p>
            ) : denied || data ? (
              <>
                <p>
                  {t(
                    "This account has no administration access.",
                    "هذا الحساب لا يملك صلاحيات الإدارة.",
                  )}
                </p>
                {exit}
              </>
            ) : (
              <form
                className="stack"
                onSubmit={(e) => {
                  e.preventDefault();
                  const body = Object.fromEntries(
                    new FormData(e.currentTarget),
                  );
                  void run(async () => {
                    await request("login", body);
                    await load();
                  });
                }}
              >
                <h1>{t("Staff sign in", "دخول الموظفين")}</h1>
                <label>
                  {t("Email", "البريد الإلكتروني")}
                  <input
                    type="email"
                    required
                    name="email"
                    autoComplete="username"
                  />
                </label>
                <label>
                  {t("Password", "كلمة المرور")}
                  <input
                    type="password"
                    required
                    name="password"
                    autoComplete="current-password"
                  />
                </label>
                <button className="primary" disabled={busy}>
                  {t("Sign in", "تسجيل الدخول")}
                </button>
              </form>
            )}
            {error && (
              <p className="note bad" role="alert">
                {error}
              </p>
            )}
            {store}
          </div>
        </main>
      ) : (
        <OpsContext.Provider
          value={{
            data,
            lang,
            t,
            can,
            busy,
            error,
            clear,
            submit,
            upload,
            money: (value) => currency.format(value / 100),
            date: (value) => dates.format(new Date(value)),
          }}
        >
          {open && (
            <button
              className="mobile shade"
              aria-label={t("Close menu", "إغلاق القائمة")}
              onClick={() => toggle(false)}
            />
          )}
          <aside className={"sidebar" + (open ? " open" : "")}>
            {identity}
            <nav aria-label={t("Administration", "الإدارة")}>
              {menus.map((item) => (
                <a
                  key={item.id}
                  href={"#" + item.id}
                  onClick={() => toggle(false)}
                  aria-current={page.id === item.id ? "page" : undefined}
                >
                  <item.icon size={18} />
                  {item.label}
                </a>
              ))}
            </nav>
            <div className="tail">
              {store}
              {exit}
            </div>
          </aside>
          <div className="workspace">
            <header className="top spread">
              <div className="row">
                <button
                  className="icon mobile"
                  aria-label={t("Menu", "القائمة")}
                  aria-expanded={open}
                  onClick={() => toggle(true)}
                >
                  <Menu size={20} />
                </button>
                {sandbox}
              </div>
              <div className="row">
                <div className="operator">
                  <strong>{data.user.name}</strong> · {data.user.role}
                </div>
                {language}
                <button
                  className="icon"
                  disabled={busy}
                  aria-label={t("Refresh", "تحديث")}
                  onClick={() => void run(load)}
                >
                  <RefreshCw size={16} />
                </button>
              </div>
            </header>
            <main className="content">
              <h1>{page.label}</h1>
              <page.view />
            </main>
          </div>
          {(error || notice) && (
            <div
              className={"toast row" + (error ? " bad" : "")}
              role={error ? "alert" : "status"}
            >
              {!error && <CheckCircle2 size={18} />} {error || notice}
              <button
                className="flat"
                onClick={clear}
                aria-label={t("Dismiss", "إخفاء")}
              >
                <X size={16} />
              </button>
            </div>
          )}
        </OpsContext.Provider>
      )}
    </div>
  );
}
