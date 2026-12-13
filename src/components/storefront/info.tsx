"use client";
import { useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  MapPin,
  Mail,
  Phone,
  Plus,
} from "lucide-react";
import { useShop } from "@/lib/shop";
import { label, type Key } from "@/lib/catalog";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Sections } from "./home";
import { Crumbs, Grid } from "./products";
import "./info.css";

const policies = ["faq", "shipping", "returns", "privacy", "terms"] as const;
type Policy = (typeof policies)[number];
export type Info = Policy | "contact" | "coffee" | "collections" | "about";

function More({ to }: { to: Key }) {
  const { locale } = useShop();
  return (
    <Link className="more" href={"/" + locale + "/" + to}>
      {label(locale, to)}
      <ArrowRight size={17} />
    </Link>
  );
}

function Contact() {
  const { settings, t, user } = useShop();
  const [state, setState] = useState<"idle" | "busy" | "error" | "done">(
    "idle",
  );
  const email = settings.email || "info@expert-int.com.nl";
  const phone = settings.phone || "+31 6 24863959";
  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (state === "busy") return;
    const body = Object.fromEntries(new FormData(e.currentTarget));
    setState("busy");
    try {
      await api("/api/contact", body);
      setState("done");
    } catch {
      setState("error");
    }
  }
  return (
    <div className="info-split">
      <div>
        <Image
          className="info-roast"
          src="/images/5.webp"
          alt=""
          width={506}
          height={506}
          priority
        />
        <address>
          <a href={"mailto:" + email}>
            <Mail />
            <bdi>{email}</bdi>
          </a>
          <a href={"tel:" + phone.replace(/[^+\d]/g, "")}>
            <Phone />
            <bdi dir="ltr">{phone}</bdi>
          </a>
          <p>
            <MapPin />
            <bdi>
              {settings.address || "Schipperswal 20 A, 6041 TC Roermond, NL"}
            </bdi>
          </p>
        </address>
        <More to="wholesale" />
      </div>
      {state === "done" ? (
        <div className="info-receipt" role="status">
          <CheckCircle2 size={32} />
          <p>
            {t(
              "Your message is saved in the local admin inbox. No email was sent.",
              "حُفظت رسالتك في صندوق الإدارة المحلي. لم نرسل بريدًا إلكترونيًا.",
              "Ihre Nachricht ist lokal gespeichert. Es wurde keine E-Mail versandt.",
              "Je bericht is lokaal opgeslagen. Er is geen e-mail verstuurd.",
              "Message enregistré dans la boîte locale. Aucun e-mail envoyé.",
              "Mesajınız yerel yönetim paneline kaydedildi. E-posta gönderilmedi.",
            )}
          </p>
          <button
            type="button"
            className="more"
            onClick={() => setState("idle")}
          >
            {t(
              "Another message",
              "رسالة أخرى",
              "Weitere Nachricht",
              "Nog een bericht",
              "Autre message",
              "Yeni mesaj",
            )}
          </button>
        </div>
      ) : (
        <form onSubmit={send} aria-busy={state === "busy"}>
          <h2>
            {t(
              "Send a message",
              "اكتب لنا",
              "Nachricht senden",
              "Stuur een bericht",
              "Envoyer un message",
              "Mesaj gönderin",
            )}
          </h2>
          <p>
            {t(
              "This form creates a local test request. Use sample details only.",
              "يُنشئ هذا النموذج طلبًا تجريبيًا محليًا. استخدم بيانات اختبار فقط.",
              "Dieses Formular erstellt eine lokale Testanfrage. Bitte nur Testdaten verwenden.",
              "Dit formulier maakt een lokaal testverzoek. Gebruik alleen testgegevens.",
              "Ce formulaire crée une demande locale. Utilisez des données fictives.",
              "Form yerel bir deneme talebi oluşturur. Yalnızca test verilerini kullanın.",
            )}
          </p>
          <label>
            {t("Name", "الاسم", "Name", "Naam", "Nom", "Ad")}
            <input
              className="input"
              name="name"
              maxLength={200}
              required
              autoComplete="name"
              defaultValue={user?.name}
            />
          </label>
          <label>
            {t(
              "Email",
              "البريد الإلكتروني",
              "E-Mail",
              "E-mail",
              "E-mail",
              "E-posta",
            )}
            <input
              className="input"
              type="email"
              name="email"
              dir="ltr"
              maxLength={254}
              required
              autoComplete="email"
              defaultValue={user?.email}
            />
          </label>
          <label>
            {t(
              "Message",
              "الرسالة",
              "Nachricht",
              "Bericht",
              "Message",
              "Mesaj",
            )}
            <textarea
              className="input"
              name="message"
              rows={5}
              maxLength={4000}
              required
            />
          </label>
          {state === "error" && (
            <p role="alert">
              {t(
                "Could not save. Check the fields and try again.",
                "تعذّر الحفظ. تحقّق من الحقول وحاول مجددًا.",
                "Speichern fehlgeschlagen. Bitte Eingaben prüfen.",
                "Opslaan mislukt. Controleer de velden.",
                "Échec de l’enregistrement. Vérifiez les champs.",
                "Kaydedilemedi. Lütfen alanları kontrol edin.",
              )}
            </p>
          )}
          <Button type="submit" disabled={state === "busy"}>
            {t(
              "Submit request",
              "إرسال الطلب",
              "Anfrage senden",
              "Verzoek indienen",
              "Envoyer la demande",
              "Talebi gönder",
            )}
            <ArrowRight size={18} />
          </Button>
        </form>
      )}
    </div>
  );
}

function Story() {
  const { t, locale } = useShop();
  const chapters = [
    [
      t(
        "The 1970s",
        "السبعينيات",
        "1970er Jahre",
        "Jaren zeventig",
        "Années 1970",
        "1970’ler",
      ),
      t(
        "Aladeeb’s story began with a question about flavour. Years of working with coffee beans and testing different blends followed.",
        "بدأت حكاية الأديب بالبحث عن سرّ نكهة حبة البن. وتوالت سنوات من العمل والتجارب على خلطات القهوة.",
        "Am Anfang stand die Suche nach dem Geschmack der Kaffeebohne. Über Jahre erprobte Aladeeb verschiedene Mischungen.",
        "Aladeeb begon met een zoektocht naar de smaak van de koffieboon. Jarenlang werden verschillende melanges getest.",
        "Tout commence par une recherche sur la saveur du grain de café. Aladeeb expérimente alors différents assemblages pendant des années.",
        "Her şey kahve çekirdeğinin lezzetini keşfetme isteğiyle başladı. Aladeeb yıllar boyunca farklı harmanlar denedi.",
      ),
    ],
    [
      t(
        "The first shop",
        "الفرع الأول",
        "Das erste Geschäft",
        "De eerste winkel",
        "La première boutique",
        "İlk mağaza",
      ),
      t(
        "In the early 1990s, Aladeeb opened its first branch and shared those blends with customers.",
        "في أوائل التسعينيات، افتتحت الأديب فرعها الأول وقدّمت حصيلة تلك التجارب لزبائنها.",
        "Anfang der 1990er Jahre eröffnete Aladeeb die erste Filiale und präsentierte die Mischungen der Kundschaft.",
        "Begin jaren negentig opende Aladeeb de eerste winkel en konden klanten de melanges proeven.",
        "Au début des années 1990, Aladeeb ouvre sa première boutique et fait découvrir ses mélanges à sa clientèle.",
        "1990’ların başında Aladeeb ilk şubesini açtı ve harmanlarını müşterileriyle buluşturdu.",
      ),
    ],
    [
      t("Today", "اليوم", "Heute", "Vandaag", "Aujourd’hui", "Bugün"),
      t(
        "The range now includes Turkish coffee, Arabic bitter coffee, instant blends and hot drinks.",
        "تضمّ التشكيلة اليوم البن التركي والقهوة العربية المُرّة والخلطات سريعة التحضير والمشروبات الساخنة.",
        "Heute umfasst das Sortiment türkischen Kaffee, arabischen Bitterkaffee, Instantkaffee und Heißgetränke.",
        "Vandaag omvat het assortiment Turkse koffie, Arabische bittere koffie, oploskoffie en warme dranken.",
        "La gamme comprend aujourd’hui du café turc, du café arabe amer, des cafés solubles et des boissons chaudes.",
        "Bugün ürünler arasında Türk kahvesi, Arap mırra kahvesi, hazır kahve ve sıcak içecekler yer alıyor.",
      ),
    ],
  ];
  return (
    <div className="info-split info-story">
      <Image
        width={734}
        height={1100}
        sizes="(max-width:760px) 90vw,42vw"
        src="/products/36156-1.webp"
        alt={label(locale, "coffee")}
        priority
      />
      <div>
        {chapters.map(([heading, body]) => (
          <section key={heading}>
            <h2>{heading}</h2>
            <p>{body}</p>
          </section>
        ))}
        <More to="coffee" />
      </div>
    </div>
  );
}

function Guide({ page }: { page: Policy }) {
  const { locale, t } = useShop();
  const demo = t(
    "Test orders are stored locally. No money is collected and no parcel is sent.",
    "تُحفظ الطلبات التجريبية محليًا. لن تُخصم أموال ولن تُرسل طرود.",
    "Testbestellungen werden lokal gespeichert. Es erfolgt weder eine Abbuchung noch ein Versand.",
    "Testbestellingen worden lokaal bewaard. Er wordt niets afgeschreven of verzonden.",
    "Les commandes de test sont enregistrées localement, sans débit ni expédition.",
    "Deneme siparişleri yerel olarak kaydedilir. Ödeme alınmaz ve kargo gönderilmez.",
  );
  const delivery = t(
    "Choose a country in your cart to see the estimated cost. Checkout lists the available methods and delivery estimates for that destination.",
    "اختر الدولة في السلة لتقدير التكلفة. عند إتمام الطلب ستظهر طرق التوصيل المتاحة والمدد التقديرية للوجهة.",
    "Wählen Sie im Warenkorb ein Land, um die Kosten zu sehen. An der Kasse finden Sie Versandarten und voraussichtliche Lieferzeiten.",
    "Kies een land in je winkelwagen voor een kostenraming. Bij het afrekenen zie je bezorgopties en geschatte levertijden.",
    "Choisissez un pays dans le panier pour estimer les frais. Les modes et délais de livraison s’affichent au moment de la commande.",
    "Tahmini ücreti görmek için sepette ülkeyi seçin. Teslimat yöntemlerini ve tahmini süreleri ödeme adımında görebilirsiniz.",
  );
  const order = t(
    "Keep the private link on the confirmation page. Signed-in customers can also find their orders in their account.",
    "احتفظ بالرابط الخاص في صفحة التأكيد. يمكن للعملاء المسجلين متابعة طلباتهم من الحساب أيضًا.",
    "Bewahren Sie den privaten Link auf der Bestätigungsseite auf. Angemeldete Kunden finden ihre Bestellungen auch im Konto.",
    "Bewaar de privélink op de bevestigingspagina. Wie ingelogd bestelt, vindt de bestelling ook in het account.",
    "Conservez le lien privé de confirmation. Les clients connectés retrouvent aussi leurs commandes dans leur compte.",
    "Onay sayfasındaki özel bağlantıyı saklayın. Giriş yaparak verdiğiniz siparişleri hesabınızda da bulabilirsiniz.",
  );
  const entries: Record<Policy, string[]> = {
    shipping: [delivery, demo],
    terms: [
      demo,
      t(
        "Try checkout as a guest or sign in to keep your order history. Use test details only. Never enter card information.",
        "جرّب الطلب كضيف أو سجّل الدخول لحفظ سجل الطلبات. استخدم بيانات تجريبية فقط ولا تدخل معلومات البطاقة.",
        "Bestellen Sie als Gast oder melden Sie sich für den Bestellverlauf an. Bitte nur Testdaten und keine Kartendaten eingeben.",
        "Bestel als gast of log in voor je bestelgeschiedenis. Gebruik testgegevens en voer geen kaartgegevens in.",
        "Commandez en invité ou connectez-vous pour conserver votre historique. Utilisez des données fictives. Ne saisissez aucune donnée bancaire.",
        "Misafir olarak deneyin veya sipariş geçmişi için giriş yapın. Sadece deneme verileri kullanın. Kart bilgisi girmeyin.",
      ),
    ],
    returns: [
      t(
        "For an order placed while signed in, open it in your account, select return or refund and describe the reason. Guest customers can use the contact form with the order number.",
        "للطلبات المسجلة في حسابك، افتح الطلب واختر الإرجاع أو استرداد المبلغ واكتب السبب. يمكن للضيف استخدام نموذج التواصل مع ذكر رقم الطلب.",
        "Öffnen Sie die Bestellung im Konto, wählen Sie Rückgabe oder Erstattung und geben Sie den Grund an. Gäste nutzen das Kontaktformular mit der Bestellnummer.",
        "Open de bestelling in je account, kies retour of terugbetaling en geef een reden. Gasten kunnen het bestelnummer in het contactformulier vermelden.",
        "Dans votre compte, ouvrez la commande, choisissez retour ou remboursement et expliquez le motif. Les invités peuvent indiquer le numéro de commande dans le formulaire de contact.",
        "Hesabınızdan siparişi açın, iade veya ücret iadesini seçip nedeni açıklayın. Misafirler iletişim formunda sipariş numarasını belirtebilir.",
      ),
      demo,
    ],
    privacy: [
      t(
        "The demo saves your basket and favourites in this browser. Signing in sets a session cookie. Account details, orders and messages are stored in the local database.",
        "تُحفظ السلة والمفضلة في هذا المتصفح. يستخدم تسجيل الدخول ملف ارتباط للجلسة. تُخزّن بيانات الحساب والطلبات والرسائل في قاعدة البيانات المحلية.",
        "Warenkorb und Favoriten bleiben im Browser. Die Anmeldung setzt ein Sitzungscookie. Kontodaten, Bestellungen und Nachrichten werden lokal gespeichert.",
        "De demo bewaart je winkelwagen en favorieten in deze browser. Inloggen plaatst een sessiecookie. Accountgegevens, bestellingen en berichten worden lokaal bewaard.",
        "Le panier et les favoris restent dans ce navigateur. Un cookie de session est créé à la connexion. Le compte, les commandes et les messages sont enregistrés localement.",
        "Sepet ve favoriler bu tarayıcıya kaydedilir. Giriş yaptığınızda oturum çerezi oluşturulur. Hesap, sipariş ve mesaj bilgileri yerel veritabanında saklanır.",
      ),
      t(
        "In your account’s privacy settings, you can change marketing consent, export your data or submit a deletion request for staff review.",
        "من إعدادات الخصوصية في حسابك يمكنك تعديل الموافقة التسويقية وتصدير بياناتك أو تقديم طلب حذف للمراجعة.",
        "Im Datenschutzbereich Ihres Kontos können Sie die Werbeeinwilligung ändern, Daten exportieren oder eine Löschung zur Prüfung beantragen.",
        "In de privacyinstellingen van je account kun je toestemming aanpassen, gegevens exporteren of een verzoek tot verwijdering indienen.",
        "Dans les réglages de confidentialité de votre compte, modifiez votre consentement marketing, exportez vos données ou demandez leur suppression.",
        "Hesabınızın gizlilik ayarlarında pazarlama iznini değiştirebilir, verilerinizi indirebilir veya silme talebi oluşturabilirsiniz.",
      ),
    ],
    faq: [],
  };
  const questions = [
    [
      t(
        "Which coffee suits my brewing method?",
        "أي قهوة تناسب طريقة تحضيري؟",
        "Welcher Kaffee passt zu meiner Zubereitung?",
        "Welke koffie past bij mijn zetmethode?",
        "Quel café choisir selon ma préparation ?",
        "Hazırlama yöntemime hangi kahve uygun?",
      ),
      t(
        "Our Coffee lets you choose between brewing in a pot, pouring ready-made coffee and adding water to an instant blend.",
        "في صفحة قهوتنا اختر بين التحضير بالركوة، والقهوة الجاهزة للتقديم، والخلطات التي تحتاج إلى الماء فقط.",
        "Unter „Unser Kaffee“ wählen Sie zwischen Kanne, trinkfertigem Kaffee und Instantkaffee.",
        "Bij Onze koffie kies je tussen zetten in een pot, kant-en-klare koffie en oploskoffie.",
        "Dans Nos cafés, choisissez entre la préparation à la cafetière, le café prêt à servir et le café soluble.",
        "Kahvemiz sayfasında cezvede hazırlanan kahve, içime hazır kahve veya hazır kahve seçebilirsiniz.",
      ),
      "coffee",
    ],
    [
      t(
        "How much is shipping?",
        "كم تبلغ تكلفة الشحن؟",
        "Wie hoch sind die Versandkosten?",
        "Wat kost verzending?",
        "Quels sont les frais de livraison ?",
        "Kargo ücreti nedir?",
      ),
      delivery,
      "shipping",
    ],
    [
      t(
        "Will I be charged?",
        "هل سيُخصم مبلغ من حسابي؟",
        "Wird mir etwas berechnet?",
        "Moet ik betalen?",
        "Serai-je débité ?",
        "Ücret alınır mı?",
      ),
      demo,
      "terms",
    ],
    [
      t(
        "How do I track my order?",
        "كيف أتابع طلبي؟",
        "Wie verfolge ich die Bestellung?",
        "Hoe volg ik mijn bestelling?",
        "Comment suivre ma commande ?",
        "Siparişimi nasıl takip ederim?",
      ),
      order,
      "account",
    ],
  ] as const;
  return (
    <div className="info-guide">
      <div>
        <p className="info-warning">
          {t(
            "Local demo · Draft pending company approval",
            "نسخة محلية تجريبية · مسودة بانتظار اعتماد الشركة",
            "Lokale Demo · Entwurf zur Freigabe durch das Unternehmen",
            "Lokale demo · Concept in afwachting van goedkeuring",
            "Démo locale · Projet en attente de validation par l’entreprise",
            "Yerel demo · Şirket onayı bekleyen taslak",
          )}
        </p>
        {page === "faq" ? (
          questions.map(([q, a, link]) => (
            <details key={q}>
              <summary>
                {q}
                <Plus size={19} />
              </summary>
              <p>{a}</p>
              <More to={link} />
            </details>
          ))
        ) : (
          <>
            {entries[page].map((part) => (
              <p key={part}>{part}</p>
            ))}
            <More
              to={
                page === "shipping"
                  ? "cart"
                  : page === "terms"
                    ? "shop"
                    : "account"
              }
            />
          </>
        )}
      </div>
      <nav aria-label={label(locale, "contact")}>
        {[...policies, "contact" as const]
          .filter((k) => k !== page)
          .map((k) => (
            <More key={k} to={k} />
          ))}
      </nav>
    </div>
  );
}

export function InfoPage({ info }: { info: Info }) {
  const { settings, locale, products, t } = useShop();
  if (Array.isArray(settings.pages?.[info])) return <Sections page={info} />;
  const title = label(locale, info);
  const offers = products.filter((p) => p.category === "offer");
  return (
    <>
      <div className="frame info-wrap">
        <Crumbs title={title} />
        <h1 className="display">
          {info === "about" ? label(locale, "story") : title}
        </h1>
        {info === "about" ? (
          <Story />
        ) : info === "contact" ? (
          <Contact />
        ) : info === "collections" ? (
          <>
            {offers.length ? (
              <Grid products={offers} />
            ) : (
              <p>
                {t(
                  "No offers available right now.",
                  "لا تتوفر عروض حاليًا.",
                  "Derzeit keine Angebote.",
                  "Momenteel geen aanbiedingen.",
                  "Aucune offre actuellement.",
                  "Şu anda kampanya yok.",
                )}
              </p>
            )}
            <div className="info-all">
              <More to="shop" />
            </div>
          </>
        ) : info !== "coffee" ? (
          <Guide page={info} />
        ) : null}
      </div>
      {info === "coffee" && (
        <Sections types={["finder", "categories", "process"]} />
      )}
    </>
  );
}
