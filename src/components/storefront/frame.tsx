"use client";
import { useState, useEffect, useRef, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import {
  ChevronDown,
  Search,
  UserRound,
  Heart,
  ShoppingBag,
  Globe2,
  Truck,
  X,
  Menu,
  ArrowRight,
  ChevronRight,
  Coffee,
} from "lucide-react";
import { useShop } from "@/lib/shop";
import { useCart } from "@/stores/cart";
import {
  categories,
  category,
  label,
  local,
  localPath,
  matches,
  type Key,
} from "@/lib/catalog";
import { locales } from "@/lib/types";
import { api } from "@/lib/api";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
const languages = [
  "English",
  "العربية",
  "Deutsch",
  "Nederlands",
  "Français",
  "Türkçe",
];
export function Logo() {
  const { settings, locale } = useShop();
  return (
    <Link className="wordmark" href={"/" + locale}>
      <Image
        unoptimized
        width={110}
        height={62}
        loading="eager"
        src={settings.logo || "/brand/mark.webp"}
        alt="Aladeeb Coffee"
      />
    </Link>
  );
}
export function Modal({
  children,
  close,
  title,
  large = false,
}: {
  children: ReactNode;
  close: () => void;
  title: string;
  large?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className={"modal " + (large ? "wide" : "")}
      onCancel={close}
      onClick={(e) => {
        if (e.currentTarget === e.target) close();
      }}
    >
      <div className="modal-body">
        <button aria-label="Close" className="dismiss" onClick={close}>
          <X />
        </button>
        {children}
      </div>
    </dialog>
  );
}
function LocalePicker() {
  const path = usePathname();
  const { locale, t } = useShop();
  const { country, setCountry } = useCart();
  const [regions, set] = useState<string[]>([]);
  useEffect(() => {
    api<string[]>("/api/shipping")
      .then(set)
      .catch((e) => toast.error(e.message));
  }, []);
  const names = new Intl.DisplayNames([locale], { type: "region" });
  return (
    <>
      <h2>{t("Language", "اللغة", "Sprache", "Taal", "Langue", "Dil")}</h2>
      <div className="my-6 grid grid-cols-2 gap-3">
        {locales.map((lang, i) => (
          <a
            className={
              "p-3 border " +
              (locale === lang ? "bg-stone-100" : "border-stone-200")
            }
            key={lang}
            lang={lang}
            href={path.replace(/^\/[a-z]{2}/, "/" + lang)}
            onClick={(e) => {
              e.preventDefault();
              window.location.assign(
                e.currentTarget.href + location.search + location.hash,
              );
            }}
          >
            {languages[i]}
          </a>
        ))}
      </div>
      <label>
        {t(
          "Delivery country",
          "بلد التوصيل",
          "Lieferland",
          "Land van levering",
          "Pays de livraison",
          "Teslimat ülkesi",
        )}
        <select
          className="input mt-2"
          value={country}
          onChange={(e) => setCountry(e.target.value)}
        >
          {regions.map((c) => (
            <option key={c} value={c}>
              {names.of(c)} · EUR
            </option>
          ))}
        </select>
      </label>
    </>
  );
}
function SearchBox({ close }: { close: () => void }) {
  const { locale, t, products, name, money } = useShop();
  const router = useRouter();
  const [query, set] = useState("");
  const results = (
    query
      ? products.filter((p) => matches(p, query))
      : products.filter((p) => p.featured)
  ).slice(0, 5);
  return (
    <>
      <h2>{label(locale, "search")}</h2>
      <form
        className="flex border-b my-6"
        onSubmit={(e) => {
          e.preventDefault();
          router.push("/" + locale + "/shop?q=" + encodeURIComponent(query));
          close();
        }}
      >
        <input
          type="search"
          autoFocus
          value={query}
          onChange={(e) => set(e.target.value)}
          placeholder={t(
            "Name, SKU or barcode",
            "الاسم أو الرمز أو الباركود",
            "Name, SKU oder Barcode",
            "Naam, SKU of barcode",
            "Nom, référence ou code-barres",
            "Ad, SKU veya barkod",
          )}
          className="w-full py-4"
        />
        <button aria-label={label(locale, "search")}>
          <Search />
        </button>
      </form>
      {!results.length && (
        <p>
          {t(
            "No matches",
            "لا توجد نتائج",
            "Keine Treffer",
            "Geen resultaten",
            "Aucun résultat",
            "Sonuç yok",
          )}
        </p>
      )}
      {results.map((p) => (
        <Link
          key={p.id}
          onClick={close}
          className="flex items-center gap-3 py-2 text-sm hover:underline"
          href={"/" + locale + "/product/" + p.slug}
        >
          <Image
            src={p.image}
            width={55}
            height={55}
            className="object-cover size-14"
            alt=""
          />
          <span>
            {name(p)} {p.weight && p.weight + " g"}
          </span>
          <b className="ms-auto">{money(p.price)}</b>
        </Link>
      ))}
    </>
  );
}
export function Header() {
  const { locale, settings, t, products } = useShop();
  const { items, wishlist, setOpen } = useCart();
  const path = usePathname();
  const [layer, set] = useState("");
  const close = () => set("");
  const menu = settings.menu?.length
    ? settings.menu.map((i) => ({
        name: local(i.label, locale) || i.href,
        href: i.href,
      }))
    : (
        [
          "home",
          "shop",
          "coffee",
          "collections",
          "about",
          "wholesale",
          "contact",
        ] as const
      ).map((k) => ({
        name: label(locale, k),
        href: k === "home" ? "/" : "/" + k,
      }));
  const count = items.reduce((s, i) => s + i.qty, 0);
  const nav = menu.map(({ name, href }, i) => (
    <div key={i} className="navitem">
      <Link
        onClick={close}
        href={localPath(locale, href)}
        aria-current={path === localPath(locale, href) ? "page" : undefined}
      >
        {name}
      </Link>
      {href === "/shop" && (
        <button
          aria-label={label(locale, "categories")}
          aria-expanded={layer === "mega"}
          onClick={() => set(layer === "mega" ? "" : "mega")}
        >
          <ChevronDown size={14} />
        </button>
      )}
    </div>
  ));
  const links = Array.from(
    new Set([...Object.keys(categories), ...products.map((p) => p.category)]),
  ).filter((c) => products.some((p) => p.category === c));
  const mega = links.map((c) => (
    <Link key={c} onClick={close} href={"/" + locale + "/shop?category=" + c}>
      {category(c, locale, settings)}
      <ChevronRight size={15} />
    </Link>
  ));
  return (
    <>
      <a href="#content" className="sr-only focus:not-sr-only">
        Skip to content
      </a>
      <div className="announcement">
        <Truck size={16} />
        <Link href={"/" + locale + "/shipping"}>
          {local(settings.announcement, locale) ||
            t(
              "Explore delivery options across Europe",
              "اكتشف خيارات التوصيل في أوروبا",
              "Versandoptionen in Europa",
              "Bezorgopties in Europa",
              "Livraison en Europe",
              "Avrupa teslimat seçenekleri",
            )}
        </Link>
      </div>
      <header
        className="mast"
        onKeyDown={(e) => {
          if (e.key === "Escape") close();
        }}
        onMouseLeave={() => {
          if (layer === "mega") close();
        }}
      >
        <div className="mastrow frame">
          <button
            className="hamburger"
            aria-label="Menu"
            onClick={() => set("menu")}
          >
            <Menu />
          </button>
          <Logo />
          <nav className="mainlinks">{nav}</nav>
          <div className="tools">
            <button
              aria-label={"Language · " + locale.toUpperCase()}
              onClick={() => set("language")}
              className="language"
            >
              <Globe2 size={18} />
              {locale.toUpperCase()}
              <ChevronDown size={13} />
            </button>
            <button
              aria-label={label(locale, "search")}
              onClick={() => set("search")}
            >
              <Search />
            </button>
            <Link
              className="desk"
              aria-label={label(locale, "account")}
              href={"/" + locale + "/account"}
            >
              <UserRound />
            </Link>
            <Link
              className="desk relative"
              aria-label={label(locale, "wishlist")}
              href={"/" + locale + "/wishlist"}
            >
              <Heart />
              {wishlist.length > 0 && <i />}
            </Link>
            <button
              className="bag"
              aria-label={label(locale, "cart") + " " + count}
              onClick={() => setOpen(true)}
            >
              <ShoppingBag />
              <span>{count}</span>
            </button>
          </div>
        </div>
        {layer === "mega" && (
          <div className="mega">
            <div className="frame">
              <h2>{label(locale, "categories")}</h2>
              <div>{mega}</div>
            </div>
          </div>
        )}
      </header>
      {layer && layer !== "mega" && (
        <Modal title={layer} close={close}>
          {layer === "language" ? (
            <LocalePicker />
          ) : layer === "search" ? (
            <SearchBox close={close} />
          ) : (
            <div className="mobilenav">
              <Logo />
              {nav}
              <Link href={"/" + locale + "/account"} onClick={close}>
                {label(locale, "account")}
              </Link>
              <Link href={"/" + locale + "/wishlist"} onClick={close}>
                {label(locale, "wishlist")}
              </Link>
              <button onClick={() => set("language")}>
                <Globe2 size={17} /> {languages[locales.indexOf(locale)]}
              </button>
            </div>
          )}
        </Modal>
      )}
    </>
  );
}
export function Footer() {
  const { locale, settings, t } = useShop();
  const [cookies, show] = useState(false);
  function links(keys: Key[]) {
    return keys.map((k) => (
      <Link key={k} href={"/" + locale + "/" + k}>
        {label(locale, k)}
      </Link>
    ));
  }
  return (
    <footer className="foot">
      <div className="frame">
        <div className="footgrid">
          <div>
            <Logo />
            <p>
              {settings.address || "Schipperswal 20 A, 6041 TC Roermond, NL"}
            </p>
            <a href={"mailto:" + (settings.email || "info@expert-int.com.nl")}>
              {settings.email || "info@expert-int.com.nl"}
            </a>
            <a href={"tel:" + (settings.phone || "+31624863959")}>
              {settings.phone || "+31 6 24863959"}
            </a>
          </div>
          <div>
            <h3>{label(locale, "shop")}</h3>
            {links(["shop", "coffee", "collections", "wholesale"])}
          </div>
          <div>
            <h3>{label(locale, "contact")}</h3>
            {links(["about", "contact", "faq", "shipping", "returns"])}
          </div>
          <div>
            <h3>{label(locale, "account")}</h3>
            {links(["account", "wishlist", "privacy", "terms"])}
            <button onClick={() => show(true)}>
              {label(locale, "cookies")}
            </button>
          </div>
        </div>
        <div className="social">
          <span>
            <Coffee size={16} /> Aladeeb Coffee Europe ·{" "}
            {t(
              "Local demo · Test payments only",
              "نسخة محلية · دفع تجريبي فقط",
              "Lokale Demo · Testzahlung",
              "Lokale demo · Testbetaling",
              "Démo locale · Paiement test",
              "Yerel demo · Test ödemesi",
            )}
          </span>
          <a
            rel="noopener noreferrer"
            href="https://www.instagram.com/aladeebcoffeetr/"
          >
            Instagram <ArrowRight size={13} />
          </a>
          <a href="https://www.facebook.com/AladeebCoffeeTR">Facebook</a>
          <a href="https://www.youtube.com/@AladeebCompany">YouTube</a>
        </div>
      </div>
      {cookies && (
        <Modal title="Cookies" close={() => show(false)}>
          <h2>{label(locale, "cookies")}</h2>
          <p className="my-5">
            {t(
              "Only essential session and basket storage is used. No advertising or analytics cookies are active.",
              "نستخدم التخزين الضروري فقط للجلسة والسلة. لا توجد ملفات إعلانات أو تحليلات.",
              "Nur notwendige Speicher für Sitzung und Warenkorb.",
              "Alleen noodzakelijke opslag voor sessie en mandje.",
              "Stockage nécessaire à la session et au panier uniquement.",
              "Yalnızca oturum ve sepet için gerekli depolama.",
            )}
          </p>
          <Button
            onClick={() => {
              localStorage.setItem("cookies", "necessary");
              show(false);
            }}
          >
            {t(
              "Essential only",
              "الضرورية فقط",
              "Nur notwendige",
              "Alleen nodig",
              "Nécessaires",
              "Yalnızca gerekli",
            )}
          </Button>
        </Modal>
      )}
    </footer>
  );
}
