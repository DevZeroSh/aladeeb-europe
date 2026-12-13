"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { Heart, Eye, Plus, Minus, ZoomIn, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { useCart } from "@/stores/cart";
import { useShop } from "@/lib/shop";
import type { Product } from "@/lib/types";
import { label, category, local } from "@/lib/catalog";
import { Button } from "@/components/ui/button";
import { Modal } from "./frame";
export function Crumbs({
  title,
  product,
}: {
  title: string;
  product?: boolean;
}) {
  const { locale } = useShop();
  return (
    <nav className="crumb">
      <Link href={"/" + locale}>{label(locale, "home")}</Link>
      <ChevronRight />
      {product && (
        <>
          <Link href={"/" + locale + "/shop"}>{label(locale, "shop")}</Link>
          <ChevronRight />
        </>
      )}
      <span>{title}</span>
    </nav>
  );
}
function Favorite({ p }: { p: Product }) {
  const { locale, t } = useShop();
  const { wishlist, toggle } = useCart();
  const saved = wishlist.includes(p.id);
  return (
    <button
      className="like"
      aria-label={label(locale, "wishlist")}
      aria-pressed={saved}
      onClick={() => {
        toggle(p.id);
        toast(
          saved
            ? t(
                "Removed from wishlist",
                "أزيل من المفضلة",
                "Entfernt",
                "Verwijderd",
                "Retiré",
                "Kaldırıldı",
              )
            : label(locale, "wishlist") + " ✓",
        );
      }}
    >
      <Heart size={19} fill={saved ? "currentColor" : "none"} />
    </button>
  );
}
function Price({ p }: { p: Product }) {
  const { money } = useShop();
  return (
    <div className="price">
      {money(p.price)}
      {!!p.oldPrice && p.oldPrice > p.price && <s>{money(p.oldPrice)}</s>}
    </div>
  );
}
function usePurchase(p: Product) {
  const { items, add, setOpen } = useCart();
  const { locale } = useShop();
  const router = useRouter();
  const available = Math.max(
    0,
    p.stock - (items.find((i) => i.id === p.id)?.qty || 0),
  );
  function purchase(qty: number, buy = false) {
    if (qty > available) return;
    add(p.id, qty);
    if (buy) {
      setOpen(false);
      router.push("/" + locale + "/checkout");
    }
  }
  return { available, purchase };
}
function Card({
  p,
  quick,
  catalog,
  eager,
}: {
  p: Product;
  quick: () => void;
  catalog: boolean;
  eager: boolean;
}) {
  const Title = catalog ? "h2" : "h3";
  const { locale, name, t, settings } = useShop();
  const { available, purchase } = usePurchase(p);
  const href = "/" + locale + "/product/" + p.slug;
  return (
    <article className="product-card">
      <div className="p-photo">
        <Link href={href}>
          <Image
            src={p.image}
            loading={eager ? "eager" : "lazy"}
            fetchPriority={eager ? "high" : "auto"}
            fill
            sizes="(max-width:700px) 46vw,(max-width:1100px) 31vw,23vw"
            alt={name(p)}
          />
        </Link>
        <Favorite p={p} />
        {!!p.oldPrice && p.oldPrice > p.price && (
          <span className="discount">
            −{Math.round(100 - (p.price * 100) / p.oldPrice)}%
          </span>
        )}
        <button
          className="quick"
          aria-label={t(
            "Quick view",
            "عرض سريع",
            "Schnellansicht",
            "Snel bekijken",
            "Aperçu",
            "Hızlı bakış",
          )}
          onClick={quick}
        >
          <Eye size={18} />
        </button>
      </div>
      <div className="card-description">
        <small>
          {category(p.category, locale, settings)}
          {p.weight ? " · " + p.weight + " g" : ""}
        </small>
        <Title>
          <Link href={href}>{name(p)}</Link>
        </Title>
        <div className="flex justify-between items-center gap-1">
          <Price p={p} />
          <button
            disabled={!available}
            className="add"
            aria-label={label(locale, "add")}
            onClick={() => purchase(1)}
          >
            {available ? <Plus size={19} /> : label(locale, "sold")}
          </button>
        </div>
      </div>
    </article>
  );
}
export function Grid({
  products,
  list = false,
  catalog = false,
}: {
  products: Product[];
  list?: boolean;
  catalog?: boolean;
}) {
  const [quick, set] = useState<Product>();
  const { name } = useShop();
  return (
    <div className={"product-grid" + (list ? " listview" : "")}>
      {products.map((p, index) => (
        <Card
          catalog={catalog}
          eager={catalog && index < 2}
          key={p.id}
          p={p}
          quick={() => set(p)}
        />
      ))}
      {quick && (
        <Modal title={name(quick)} large close={() => set(undefined)}>
          <Detail p={quick} close={() => set(undefined)} />
        </Modal>
      )}
    </div>
  );
}
function Detail({ p, close }: { p: Product; close?: () => void }) {
  const { locale, products, t, settings, name } = useShop();
  const { purchase, available } = usePurchase(p);
  const [qty, set] = useState(1);
  const [zoom, show] = useState(false);
  const [active, pick] = useState(p.image);
  const images = [...new Set([p.image, ...(p.images || [])])];
  const variants = products
    .filter((i) => p.group && i.group === p.group)
    .sort((a, b) => (a.weight || 0) - (b.weight || 0));
  const info = [
    [
      t("Roast", "التحميص", "Röstung", "Branding", "Torréfaction", "Kavurma"),
      p.roast,
    ],
    [t("Grind", "الطحن", "Mahlgrad", "Maling", "Mouture", "Öğütme"), p.grind],
    ["SKU", p.sku],
    ["EAN", p.barcode],
    [
      t(
        "Ingredients",
        "المكونات",
        "Zutaten",
        "Ingrediënten",
        "Ingrédients",
        "İçindekiler",
      ),
      p.ingredients,
    ],
    [
      t(
        "Allergens",
        "مسببات الحساسية",
        "Allergene",
        "Allergenen",
        "Allergènes",
        "Alerjen",
      ),
      p.allergens,
    ],
    [
      t(
        "Nutrition",
        "القيم الغذائية",
        "Nährwerte",
        "Voeding",
        "Nutrition",
        "Besin",
      ),
      p.nutrition,
    ],
    [
      t("Origin", "المنشأ", "Herkunft", "Herkomst", "Origine", "Menşei"),
      p.origin,
    ],
    [
      t(
        "Preparation",
        "التحضير",
        "Zubereitung",
        "Bereiding",
        "Préparation",
        "Hazırlama",
      ),
      p.preparation,
    ],
    [
      t(
        "Storage",
        "التخزين",
        "Lagerung",
        "Bewaring",
        "Conservation",
        "Saklama",
      ),
      p.storage,
    ],
  ];
  return (
    <div className="detail">
      <div>
        <button
          className="photo-stage"
          onClick={() => show(true)}
          aria-label="Zoom"
        >
          <Image
            src={active}
            fill
            loading="eager"
            fetchPriority="high"
            sizes="(max-width:750px) 90vw,45vw"
            alt={name(p)}
          />
          <ZoomIn />
        </button>
        {images.length > 1 && (
          <div className="thumbs">
            {images.map((src, i) => (
              <button
                key={src}
                aria-pressed={active === src}
                onClick={() => pick(src)}
              >
                <Image
                  src={src}
                  alt={name(p) + " " + (i + 1)}
                  width={75}
                  height={75}
                />
              </button>
            ))}
          </div>
        )}
        {zoom && (
          <Modal title={name(p)} close={() => show(false)} large>
            <div className="zoom">
              <Image
                src={active}
                width={1100}
                height={1100}
                alt={name(p)}
                unoptimized
              />
            </div>
          </Modal>
        )}
      </div>
      <div className="details">
        <Link
          href={"/" + locale + "/shop?category=" + p.category}
          className="kicker"
          onClick={close}
        >
          {category(p.category, locale, settings)}
        </Link>
        <h1>{name(p)}</h1>
        <Price p={p} />
        <p>{local(p.descriptions, locale) || p.description}</p>
        {variants.length > 1 ? (
          <div className="variants">
            {variants.map((i) => (
              <Link
                key={i.id}
                href={"/" + locale + "/product/" + i.slug}
                onClick={close}
                aria-current={i.id === p.id}
              >
                {i.weight ? i.weight + " g" : name(i)}
              </Link>
            ))}
          </div>
        ) : p.weight ? (
          <b>{p.weight} g</b>
        ) : null}
        <div className="stock">
          {p.stock
            ? t(
                "In stock",
                "متوفر",
                "Auf Lager",
                "Op voorraad",
                "En stock",
                "Stokta",
              )
            : label(locale, "sold")}
        </div>
        <div className="buyrow">
          <div className="counter">
            <button
              disabled={qty <= 1}
              aria-label="−"
              onClick={() => set(qty - 1)}
            >
              <Minus size={16} />
            </button>
            {qty}
            <button
              aria-label="+"
              disabled={qty >= available}
              onClick={() => set(qty + 1)}
            >
              <Plus size={16} />
            </button>
          </div>
          <Button
            disabled={qty > available}
            onClick={() => {
              close?.();
              purchase(qty);
            }}
          >
            {label(locale, "add")}
          </Button>
          <Favorite p={p} />
        </div>
        <Button
          className="w-full mt-3"
          variant="outline"
          disabled={qty > available}
          onClick={() => {
            close?.();
            purchase(qty, true);
          }}
        >
          {label(locale, "buy")}
        </Button>
        {!available && p.stock > 0 && (
          <p>
            {t(
              "Maximum quantity in cart",
              "وصلت للحد المتاح في السلة",
              "Maximalmenge im Warenkorb",
              "Maximum in winkelwagen",
              "Quantité maximale dans le panier",
              "Sepet limiti",
            )}
          </p>
        )}
        {close ? (
          <Link
            className="more mt-5"
            onClick={close}
            href={"/" + locale + "/product/" + p.slug}
          >
            {label(locale, "all")} →
          </Link>
        ) : (
          <dl>
            {info.map(([key, value]) =>
              value ? (
                <div key={key}>
                  <dt>{key}</dt>
                  <dd>{value}</dd>
                </div>
              ) : null,
            )}
          </dl>
        )}
      </div>
    </div>
  );
}
export function ProductView({ slug }: { slug: string }) {
  const { products, name, t } = useShop();
  const p = products.find((i) => i.slug === slug);
  if (!p) return null;
  const similar = products.filter(
    (i) => i.id !== p.id && i.category === p.category,
  );
  return (
    <div className="frame pb-20">
      <Crumbs title={name(p)} product />
      <Detail key={p.id} p={p} />
      {similar.length > 0 && (
        <>
          <h2 className="display mt-20 mb-8">
            {t(
              "You may also like",
              "منتجات مشابهة",
              "Ähnliche Produkte",
              "Vergelijkbare producten",
              "Produits similaires",
              "Benzer ürünler",
            )}
          </h2>
          <Grid products={similar.slice(0, 4)} />
        </>
      )}
    </div>
  );
}
