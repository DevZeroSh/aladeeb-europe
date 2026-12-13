import { notFound } from "next/navigation";
import { InfoPage, type Info } from "@/components/storefront/info";
import { label } from "@/lib/catalog";
import { locales, type Locale } from "@/lib/types";
import { meta } from "@/lib/seo";

type Props = { params: Promise<{ locale: Locale; info: string }> };

const summaries: Record<
  Info,
  [string, string, string, string, string, string]
> = {
  about: [
    "Discover the beginnings of Aladeeb Coffee in the 1970s.",
    "تعرّف على بدايات بن الأديب في سبعينيات القرن الماضي.",
    "Die Anfänge von Aladeeb in den 1970er Jahren.",
    "Het begin van Aladeeb in de jaren zeventig.",
    "Découvrez les débuts d’Aladeeb dans les années 1970.",
    "Aladeeb’in 1970’lerde başlayan hikâyesi.",
  ],
  coffee: [
    "Choose coffee by brewing method and explore the collection.",
    "اختر قهوتك حسب طريقة التحضير وتصفّح الأصناف.",
    "Kaffee nach Zubereitungsart entdecken.",
    "Vind koffie die past bij jouw zetmethode.",
    "Choisissez votre café selon votre mode de préparation.",
    "Hazırlama yöntemine göre kahvenizi seçin.",
  ],
  collections: [
    "Explore Aladeeb sets and offers.",
    "اكتشف باقات الأديب وعروضه.",
    "Sets und Angebote von Aladeeb entdecken.",
    "Bekijk de sets en aanbiedingen van Aladeeb.",
    "Découvrez les assortiments et les offres Aladeeb.",
    "Aladeeb setlerini ve kampanyalarını keşfedin.",
  ],
  contact: [
    "Contact Aladeeb Coffee Europe.",
    "تواصل مع بن الأديب في أوروبا.",
    "Kontakt zu Aladeeb Coffee Europe.",
    "Neem contact op met Aladeeb Coffee Europe.",
    "Contactez Aladeeb Coffee Europe.",
    "Aladeeb Coffee Europe ile iletişime geçin.",
  ],
  shipping: [
    "How to check delivery options in the demo.",
    "طريقة معرفة خيارات الشحن التجريبية.",
    "Versandoptionen der Demo prüfen.",
    "Bezorgopties in de demo bekijken.",
    "Consultez les options de livraison de la démo.",
    "Demodaki kargo seçeneklerini inceleyin.",
  ],
  returns: [
    "Request a return in the demo store.",
    "طريقة طلب استرجاع في المتجر التجريبي.",
    "Rückgaben im Demo-Shop anfragen.",
    "Vraag een retour aan in de demowinkel.",
    "Demandez un retour dans la boutique de démonstration.",
    "Demo mağazada iade talebi oluşturun.",
  ],
  privacy: [
    "Manage your local account data.",
    "أدِر بيانات حسابك المحلي.",
    "Lokale Kontodaten verwalten.",
    "Beheer je lokale accountgegevens.",
    "Gérez les données de votre compte local.",
    "Yerel hesap verilerinizi yönetin.",
  ],
  terms: [
    "Terms for the trial checkout.",
    "شروط تجربة إتمام الطلب.",
    "Hinweise zum Testkauf.",
    "Voorwaarden voor een proefbestelling.",
    "Conditions de la commande test.",
    "Deneme siparişi koşulları.",
  ],
  faq: [
    "Help with coffee selection, checkout and orders.",
    "إجابات عن اختيار القهوة والشراء ومتابعة الطلبات.",
    "Hilfe bei Kaffeeauswahl und Bestellung.",
    "Hulp bij het kiezen en bestellen van koffie.",
    "Conseils pour choisir et commander votre café.",
    "Kahve seçimi ve sipariş hakkında yardım.",
  ],
};
async function route({ params }: Props) {
  const { locale, info } = await params;
  if (!locales.includes(locale) || !Object.hasOwn(summaries, info)) notFound();
  return { locale, info: info as Info };
}
export async function generateMetadata(props: Props) {
  const { locale, info } = await route(props);
  return {
    ...meta(
      locale,
      "/" + info,
      label(locale, info),
      summaries[info][locales.indexOf(locale)],
    ),
    ...(["privacy", "terms", "shipping", "returns", "faq"].includes(info)
      ? { robots: { index: false, follow: true } }
      : {}),
  };
}
export default async function Page(props: Props) {
  const { info } = await route(props);
  return <InfoPage info={info} />;
}
