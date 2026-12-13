"use client";
import { useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { useAnimate } from "framer-motion/mini";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Bean,
  Flame,
  PackageOpen,
  Coffee,
  Settings2,
  Mail,
} from "lucide-react";
import { toast } from "sonner";
import { useShop } from "@/lib/shop";
import { newsletter } from "@/app/actions";
import {
  categories,
  category,
  label,
  local,
  localPath,
  type Key,
} from "@/lib/catalog";
import type { Section } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Grid } from "./products";

function Hero({ section: s }: { section: Section }) {
  const { locale, t } = useShop();
  const [slide, setSlide] = useState(0);
  const [copy, animate] = useAnimate<HTMLDivElement>();
  function go(index: number) {
    setSlide(index);
    if (
      copy.current &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      animate(
        copy.current,
        { opacity: [0, 1], transform: ["translateY(10px)", "translateY(0)"] },
        { duration: 0.4 },
      );
    }
  }
  const slides = [
    {
      eyebrow: t(
        "Aladeeb Coffee Europe",
        "بن الأديب أوروبا",
        "Aladeeb Kaffee Europa",
        "Aladeeb Coffee Europa",
        "Café Aladeeb Europe",
        "Aladeeb Kahve Avrupa",
      ),
      title:
        local(s.title, locale) ||
        t(
          "The Art of|Arabic Coffee",
          "فنّ القهوة|العربية",
          "Die Kunst des|arabischen Kaffees",
          "De kunst van|Arabische koffie",
          "L’art du|café arabe",
          "Arap kahvesi|sanatı",
        ),
      text:
        local(s.subtitle, locale) ||
        t(
          "Discover the rich flavours of Aladeeb, from traditional Turkish blends to the bold taste of Arabic coffee.",
          "اكتشف نكهات الأديب الغنية، من خلطات البن التركي التقليدية إلى المذاق الأصيل للقهوة العربية المُرّة.",
          "Entdecken Sie Aladeeb, von türkischen Mischungen bis zu kräftigem arabischem Kaffee.",
          "Ontdek de rijke smaken van Aladeeb, van Turkse melanges tot krachtige Arabische koffie.",
          "Découvrez les saveurs d’Aladeeb, des mélanges turcs au caractère intense du café arabe.",
          "Türk kahvesi harmanlarından Arap kahvesine, Aladeeb’in zengin tatlarını keşfedin.",
        ),
      image: s.image || "/images/hero.webp",
      href: s.href || "/shop",
    },
    ...["turkish-coffee", "arabic-bitter-coffee"].map((c, i) => ({
      eyebrow: label(locale, "coffee"),
      title: category(c, locale),
      text: i
        ? t(
            "Ready to pour, with a deep, bitter finish.",
            "قهوة جاهزة للتقديم بمذاقها المُرّ الغني.",
            "Trinkfertig und kräftig herb.",
            "Direct klaar, vol en bitter.",
            "Prêt à servir, intense et amer.",
            "İçime hazır, yoğun ve acı.",
          )
        : t(
            "Plain, with cardamom, or with an extra touch of spice.",
            "سادة، مع الهال أو مع هال إكسترا.",
            "Pur, mit Kardamom oder extra Kardamom.",
            "Puur, met kardemom of extra kardemom.",
            "Nature, à la cardamome ou avec un supplément de cardamome.",
            "Sade, kakuleli veya ekstra kakuleli.",
          ),
      image: "/images/" + i + ".webp",
      href: "/shop?category=" + c,
    })),
  ];
  const current = slides[slide];
  const [line, accent] = current.title.split("|");
  return (
    <section
      className={"hero slide" + slide}
      aria-roledescription="carousel"
      style={{ backgroundColor: s.color }}
    >
      <picture className="contents">
        {current.image === "/images/hero.webp" && (
          <source
            media="(max-width: 560px)"
            srcSet="/images/hero-mobile.avif"
            type="image/avif"
          />
        )}
        <Image
          key={current.image}
          src={current.image}
          alt=""
          fill
          loading="eager"
          decoding="sync"
          fetchPriority="high"
          sizes="100vw"
          quality={90}
          className="hero-image"
        />
      </picture>
      <div className="frame hero-inner">
        <div ref={copy} aria-live="polite" className="hero-copy">
          <div className="kicker">
            <span />
            {current.eyebrow}
          </div>
          <h1>
            {line}
            {accent && <em>{accent}</em>}
          </h1>
          <p>{current.text}</p>
          <div className="hero-actions">
            <Button asChild variant="gold">
              <Link href={localPath(locale, current.href)}>
                {(!slide && local(s.button, locale)) || label(locale, "now")}
                <ArrowRight size={19} />
              </Link>
            </Button>
            <Link className="explore" href={"/" + locale + "/coffee"}>
              {t(
                "Explore Our Coffee",
                "اكتشف قهوتنا",
                "Unser Kaffee",
                "Onze koffie",
                "Explorer nos cafés",
                "Kahvemizi keşfet",
              )}
              <ArrowUpRight size={17} />
            </Link>
          </div>
        </div>
        <div className="slide-nav">
          <div className="track">
            <span>0{slide + 1}</span>
            {slides.map((sl, i) => (
              <button
                aria-label={sl.title.replace("|", " ")}
                aria-current={slide === i}
                key={i}
                onClick={() => go(i)}
              />
            ))}
            <span>03</span>
          </div>
          <div className="arrows">
            <button
              aria-label={t(
                "Previous",
                "السابق",
                "Zurück",
                "Vorige",
                "Précédent",
                "Önceki",
              )}
              onClick={() => go((slide + 2) % 3)}
            >
              <ArrowLeft />
            </button>
            <button
              aria-label={t(
                "Next",
                "التالي",
                "Weiter",
                "Volgende",
                "Suivant",
                "Sonraki",
              )}
              onClick={() => go((slide + 1) % 3)}
            >
              <ArrowRight />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
export function Heading({ text, href }: { text: string; href?: string }) {
  const { locale } = useShop();
  return (
    <div className="headline">
      <h2>{text}</h2>
      {href && (
        <Link className="more" href={localPath(locale, href)}>
          {label(locale, "all")}
          <ArrowRight size={18} />
        </Link>
      )}
    </div>
  );
}
function Mailing() {
  const { locale, t } = useShop();
  const [sent, change] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    try {
      if (await newsletter(data, locale)) change(true);
      else
        toast.error(
          t(
            "Please check your email or try again later.",
            "تأكد من البريد أو أعد المحاولة لاحقاً.",
          ),
        );
    } catch (e) {
      toast.error((e as Error).message);
    }
  }
  return sent ? (
    <p role="status">
      {t(
        "You’re subscribed.",
        "تم الاشتراك.",
        "Angemeldet.",
        "Ingeschreven.",
        "Inscription réussie.",
        "Abone oldunuz.",
      )}
    </p>
  ) : (
    <form className="mailing" onSubmit={submit}>
      <div>
        <Mail size={18} />
        <input
          name="email"
          type="email"
          placeholder="Email"
          aria-label="Email"
          required
        />
        <button aria-label={label(locale, "newsletter")}>
          <ArrowRight />
        </button>
      </div>
      <label>
        <input name="consent" type="checkbox" required />{" "}
        {t(
          "I agree to receive news and offers from Aladeeb.",
          "أوافق على تلقي أخبار وعروض الأديب.",
          "Ich möchte Neuigkeiten und Angebote erhalten.",
          "Ik ontvang graag nieuws en aanbiedingen.",
          "Je souhaite recevoir les actualités et offres.",
          "Haber ve kampanyaları almak istiyorum.",
        )}
      </label>
    </form>
  );
}
function Finder() {
  const { locale, t } = useShop();
  const [pick, set] = useState("");
  const choices = [
    [
      "turkish-coffee",
      t(
        "Brew in a pot",
        "تحضير بالركوة",
        "In der Kanne",
        "In een pot",
        "À la cafetière",
        "Cezvede",
      ),
    ],
    [
      "arabic-bitter-coffee",
      t(
        "Ready to pour",
        "جاهزة للتقديم",
        "Trinkfertig",
        "Schenkklaar",
        "Prêt à servir",
        "İçime hazır",
      ),
    ],
    [
      "instant-coffee",
      t(
        "Just add water",
        "فقط أضف الماء",
        "Mit Wasser",
        "Met water",
        "Avec de l’eau",
        "Su ekleyin",
      ),
    ],
  ];
  return (
    <div className="finder">
      {choices.map(([id, title]) => (
        <button key={id} aria-pressed={pick === id} onClick={() => set(id)}>
          {title}
        </button>
      ))}
      {pick && (
        <Link className="more" href={"/" + locale + "/shop?category=" + pick}>
          {category(pick, locale)}
          <ArrowRight size={18} />
        </Link>
      )}
    </div>
  );
}
function Block({ section: s }: { section: Section }) {
  const { locale, products, settings, t } = useShop();
  const { type } = s;
  const title =
    local(s.title, locale) ||
    (!["hero", "banner", "text"].includes(type)
      ? label(locale, type as Key)
      : "");
  const subtitle = local(s.subtitle, locale);
  const button = local(s.button, locale);
  const chosen = s.products?.length
    ? products.filter((p) => s.products!.includes(p.id))
    : undefined;
  const content = () => {
    switch (type) {
      case "categories":
        return (
          <>
            <Heading text={title} href={s.href || "/shop"} />
            <div className="catgrid">
              {Object.keys(categories)
                .slice(0, 5)
                .map((id, i) => (
                  <Link key={id} href={"/" + locale + "/shop?category=" + id}>
                    <Image
                      src={"/images/" + i + ".webp"}
                      fill
                      sizes="(max-width: 740px) 50vw,20vw"
                      alt=""
                    />
                    <span>
                      {category(id, locale, settings)}
                      <ArrowUpRight size={19} />
                    </span>
                  </Link>
                ))}
            </div>
          </>
        );
      case "featured":
      case "collections":
        return (
          <>
            <Heading
              text={title}
              href={
                s.href ||
                (type === "featured" ? "/shop" : "/shop?category=offer")
              }
            />
            <Grid
              products={
                chosen ||
                products
                  .filter((p) =>
                    type === "featured" ? p.featured : p.category === "offer",
                  )
                  .slice(0, 4)
              }
            />
          </>
        );
      case "story":
      case "wholesale": {
        const story = type === "story";
        return (
          <div className="editorial">
            <Image
              width={640}
              height={510}
              src={
                s.image || (story ? "/products/36156-1.webp" : "/images/5.webp")
              }
              alt={title}
            />
            <div>
              <h2>{title}</h2>
              <p>
                {subtitle ||
                  (story
                    ? t(
                        "Aladeeb’s story began in the 1970s with a fascination for the coffee bean. The first branch opened in the early 1990s, bringing years of experimenting with roast and flavour to the table.",
                        "بدأت حكاية الأديب في سبعينيات القرن الماضي بشغف بحبة البن، وتوّجت سنوات التجربة بافتتاح الفرع الأول في أوائل التسعينيات.",
                        "Aladeeb begann in den 1970er Jahren. Die erste Filiale öffnete Anfang der 1990er Jahre.",
                        "Aladeeb begon in de jaren zeventig. De eerste vestiging opende begin jaren negentig.",
                        "L’histoire d’Aladeeb commence dans les années 1970. La première boutique a ouvert au début des années 1990.",
                        "Aladeeb’in hikâyesi 1970’lerde başladı. İlk şube 1990’ların başında açıldı.",
                      )
                    : t(
                        "For cafés, retailers and distributors. Apply for a business account and request a quote.",
                        "للمقاهي والمتاجر والموزعين. سجّل حسابك التجاري واطلب عرض سعر.",
                        "Geschäftskonto und Angebote für Handel und Gastronomie.",
                        "Zakelijke accounts voor winkels en horeca.",
                        "Comptes professionnels pour cafés et distributeurs.",
                        "Kafe, mağaza ve distribütörler için ticari hesap.",
                      ))}
              </p>
              <Link
                className="more"
                href={localPath(
                  locale,
                  s.href || (story ? "/about" : "/wholesale"),
                )}
              >
                {button || label(locale, story ? "about" : "wholesale")}
                <ArrowRight size={19} />
              </Link>
            </div>
          </div>
        );
      }
      case "process":
        return (
          <>
            <Heading text={title} />
            <ol className="process">
              {[Bean, Flame, Settings2, PackageOpen, Coffee].map((Icon, i) => (
                <li key={i}>
                  <Icon />
                  {
                    t(
                      "Selection|Roasting|Grinding|Packing|Brewing",
                      "الاختيار|التحميص|الطحن|التعبئة|التحضير",
                      "Auswahl|Rösten|Mahlen|Verpacken|Brühen",
                      "Selectie|Branden|Malen|Verpakken|Zetten",
                      "Sélection|Torréfaction|Mouture|Emballage|Préparation",
                      "Seçim|Kavurma|Öğütme|Paketleme|Demleme",
                    ).split("|")[i]
                  }
                </li>
              ))}
            </ol>
          </>
        );
      case "finder":
        return (
          <>
            <Heading text={title} />
            <Finder />
          </>
        );
      case "newsletter":
        return (
          <>
            <Heading text={title} />
            <Mailing />
          </>
        );
      default:
        return (
          <div className="copy">
            {s.image && (
              <Image src={s.image} width={1000} height={550} alt={title} />
            )}
            <h2>{title}</h2>
            <p>{subtitle}</p>
            {s.href && (
              <Button asChild>
                <Link href={localPath(locale, s.href)}>
                  {button || label(locale, "now")}
                </Link>
              </Button>
            )}
          </div>
        );
    }
  };
  if (type === "hero") return <Hero section={s} />;
  return (
    <section
      className={"block-" + type + " section"}
      style={{
        backgroundColor: s.color,
        color: ["#241810", "#38251B"].includes(s.color || "")
          ? "white"
          : undefined,
      }}
    >
      <div className="frame">{content()}</div>
    </section>
  );
}
export const registry = [
  "hero",
  "categories",
  "featured",
  "story",
  "process",
  "collections",
  "finder",
  "wholesale",
  "newsletter",
  "banner",
  "text",
];
export function Sections({ page, types }: { page?: string; types?: string[] }) {
  const { settings, locale, t } = useShop();
  const rows: Section[] = types
    ? types.map((type) => ({ id: type, type }))
    : page
      ? settings.pages?.[page] || []
      : settings.sections ||
        registry.slice(0, 9).map((type) => ({ id: type, type }));
  return (
    <>
      {rows
        .filter((s) => !s.hidden && registry.includes(s.type))
        .map((s) => (
          <Block key={s.id} section={s} />
        ))}
      {!page && !types && settings.subscription && (
        <Link
          className="block text-center py-8 underline"
          href={"/" + locale + "/account"}
        >
          {t(
            "Monthly coffee subscription",
            "اشتراك القهوة الشهري",
            "Kaffee-Abo",
            "Koffieabonnement",
            "Abonnement café",
            "Kahve aboneliği",
          )}
        </Link>
      )}
    </>
  );
}
