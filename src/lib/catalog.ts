import {
  locales,
  type Locale,
  type Product,
  type Settings,
  type Translated,
} from "./types";
export const categories: Record<string, string[]> = {
  "turkish-coffee": [
    "Turkish Coffee",
    "القهوة التركية",
    "Türkischer Kaffee",
    "Turkse koffie",
    "Café turc",
    "Türk kahvesi",
  ],
  "arabic-bitter-coffee": [
    "Arabic Bitter Coffee",
    "القهوة العربية المُرّة",
    "Arabischer Bitterkaffee",
    "Arabische bittere koffie",
    "Café arabe amer",
    "Arap mırra kahvesi",
  ],
  "instant-coffee": [
    "Instant Coffee",
    "القهوة سريعة التحضير",
    "Löslicher Kaffee",
    "Oploskoffie",
    "Café soluble",
    "Hazır kahve",
  ],
  "3-in-1-coffee": [
    "3 in 1 Coffee",
    "قهوة ٣ في ١",
    "3 in 1 Kaffee",
    "3 in 1 koffie",
    "Café 3 en 1",
    "3’ü 1 arada",
  ],
  "hot-drinks": [
    "Hot Beverages",
    "المشروبات الساخنة",
    "Heißgetränke",
    "Warme dranken",
    "Boissons chaudes",
    "Sıcak içecekler",
  ],
  "food-products": [
    "Food Products",
    "منتجات غذائية",
    "Lebensmittel",
    "Levensmiddelen",
    "Épicerie",
    "Gıda ürünleri",
  ],
  "coffee-creamer": [
    "Coffee Creamer",
    "مبيّض القهوة",
    "Kaffeeweißer",
    "Koffiecreamer",
    "Crème à café",
    "Kahve kreması",
  ],
  offer: [
    "Special Offers",
    "عروض خاصة",
    "Angebote",
    "Aanbiedingen",
    "Offres spéciales",
    "Kampanyalar",
  ],
};
export const labels = {
  home: ["Home", "الرئيسية", "Startseite", "Home", "Accueil", "Ana sayfa"],
  shop: ["Shop", "المتجر", "Shop", "Winkel", "Boutique", "Mağaza"],
  coffee: [
    "Our Coffee",
    "قهوتنا",
    "Unser Kaffee",
    "Onze koffie",
    "Nos cafés",
    "Kahvemiz",
  ],
  collections: [
    "Collections",
    "المجموعات",
    "Kollektionen",
    "Collecties",
    "Collections",
    "Koleksiyonlar",
  ],
  about: [
    "About Us",
    "من نحن",
    "Über uns",
    "Over ons",
    "À propos",
    "Hakkımızda",
  ],
  wholesale: [
    "Wholesale",
    "الجملة",
    "Großhandel",
    "Groothandel",
    "Gros",
    "Toptan",
  ],
  contact: [
    "Contact",
    "تواصل معنا",
    "Kontakt",
    "Contact",
    "Contact",
    "İletişim",
  ],
  wishlist: [
    "Wishlist",
    "المفضلة",
    "Wunschliste",
    "Verlanglijst",
    "Favoris",
    "Favoriler",
  ],
  cart: ["Cart", "السلة", "Warenkorb", "Winkelwagen", "Panier", "Sepet"],
  account: ["Account", "حسابي", "Konto", "Account", "Compte", "Hesabım"],
  checkout: ["Checkout", "الدفع", "Kasse", "Afrekenen", "Paiement", "Ödeme"],
  terms: [
    "Terms & Conditions",
    "الشروط والأحكام",
    "AGB",
    "Voorwaarden",
    "Conditions",
    "Koşullar",
  ],
  shipping: [
    "Shipping",
    "الشحن",
    "Versand",
    "Verzending",
    "Livraison",
    "Kargo",
  ],
  returns: [
    "Returns",
    "الاسترجاع",
    "Rückgaben",
    "Retourneren",
    "Retours",
    "İade",
  ],
  faq: ["FAQ", "أسئلة شائعة", "FAQ", "FAQ", "FAQ", "SSS"],
  privacy: [
    "Privacy Policy",
    "سياسة الخصوصية",
    "Datenschutz",
    "Privacybeleid",
    "Confidentialité",
    "Gizlilik",
  ],
  cookies: [
    "Cookie settings",
    "إعدادات ملفات الارتباط",
    "Cookie-Einstellungen",
    "Cookie-instellingen",
    "Cookies",
    "Çerez ayarları",
  ],
  search: ["Search", "بحث", "Suche", "Zoeken", "Rechercher", "Ara"],
  all: [
    "View all",
    "عرض الكل",
    "Alle ansehen",
    "Alles bekijken",
    "Tout voir",
    "Tümünü gör",
  ],
  add: [
    "Add to cart",
    "أضف للسلة",
    "In den Warenkorb",
    "In winkelwagen",
    "Ajouter au panier",
    "Sepete ekle",
  ],
  sold: [
    "Out of stock",
    "نفد المخزون",
    "Nicht verfügbar",
    "Uitverkocht",
    "Épuisé",
    "Tükendi",
  ],
  buy: [
    "Buy now",
    "اشترِ الآن",
    "Jetzt kaufen",
    "Koop nu",
    "Acheter",
    "Hemen al",
  ],
  now: [
    "Shop Now",
    "تسوّق الآن",
    "Jetzt kaufen",
    "Shop nu",
    "Acheter",
    "Şimdi al",
  ],
  categories: [
    "Shop by Category",
    "تسوّق حسب الفئة",
    "Nach Kategorie",
    "Per categorie",
    "Par catégorie",
    "Kategoriler",
  ],
  featured: [
    "Featured Products",
    "منتجات مختارة",
    "Unsere Auswahl",
    "Uitgelicht",
    "Notre sélection",
    "Seçtiklerimiz",
  ],
  story: [
    "Our Story",
    "حكايتنا",
    "Unsere Geschichte",
    "Ons verhaal",
    "Notre histoire",
    "Hikâyemiz",
  ],
  finder: [
    "Find your coffee",
    "اكتشف قهوتك",
    "Kaffee finden",
    "Vind je koffie",
    "Trouvez votre café",
    "Kahveni bul",
  ],
  newsletter: [
    "The Aladeeb Newsletter",
    "نشرة الأديب البريدية",
    "Aladeeb Newsletter",
    "Aladeeb nieuwsbrief",
    "La newsletter Aladeeb",
    "Aladeeb bülteni",
  ],
  process: [
    "From Bean to Cup",
    "من الحبّة إلى الفنجان",
    "Von der Bohne zur Tasse",
    "Van boon tot kopje",
    "Du grain à la tasse",
    "Çekirdekten fincana",
  ],
};
export type Key = keyof typeof labels;
export function label(locale: Locale, key: Key) {
  return labels[key][locales.indexOf(locale)];
}
export function local(value: Translated | undefined, locale: Locale) {
  return value?.[locale] || value?.en;
}
export function category(id: string, locale: Locale, settings: Settings = {}) {
  return (
    local(settings.categories?.[id], locale) ||
    categories[id]?.[locales.indexOf(locale)] ||
    id.replaceAll("-", " ")
  );
}
export function localPath(locale: Locale, href: string) {
  return href.startsWith("#")
    ? href
    : "/" + locale + (href === "/" ? "" : href);
}
const normalize = (value: string) =>
  value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
function near(a: string, b: string, edits = a.length >= 8 ? 2 : 1): boolean {
  if (!edits) return a === b;
  if (Math.abs(a.length - b.length) > edits) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return (
    (i === a.length && i === b.length) ||
    near(a.slice(i + 1), b.slice(i + 1), edits - 1) ||
    (a.length !== b.length &&
      near(
        a.slice(i + Number(a.length > b.length)),
        b.slice(i + Number(a.length < b.length)),
        edits - 1,
      )) ||
    (a[i] === b[i + 1] &&
      b[i] === a[i + 1] &&
      near(a.slice(i + 2), b.slice(i + 2), edits - 1))
  );
}
export function matches(p: Product, query: string) {
  const phrase = normalize(query);
  if ([p.sku, p.barcode].some((code) => code && normalize(code) === phrase))
    return true;
  const text = normalize(
    [
      p.name,
      ...Object.values(p.names || {}),
      p.slug,
      p.roast,
      p.grind,
      p.category,
      ...(categories[p.category] || []),
      p.description,
      ...Object.values(p.descriptions || {}),
    ].join(" "),
  );
  return phrase
    .split(" ")
    .every(
      (q) =>
        text.includes(q) ||
        (q.length >= 4 &&
          !/\p{N}/u.test(q) &&
          text.split(" ").some((w) => near(q, w))),
    );
}
