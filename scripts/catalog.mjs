import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { strict as assert } from "node:assert";
import { createHash } from "node:crypto";

// Reviewed against the public WooCommerce Store API response, including Arabic records.
// All strings are plain text. Never import the HTML descriptions or promotional scripts.
const raw = readFileSync(process.argv.slice(2).find((arg) => arg !== "--check") || "catalog.raw.json");
const rows = JSON.parse(raw);
const records = new Map(rows.map((p) => [p.id, p]));
const languages = ["en", "ar", "de", "nl", "fr", "tr"];
const translations = (line, grams) => {
  const values = line.split("|");
  assert.equal(values.length, languages.length, line);
  return Object.fromEntries(
    languages.map((language, index) => [language, values[index].replaceAll("{g}", String(grams))]),
  );
};

// Curated names & short descriptions. Reuse copy only for otherwise identical formats.
const copy = {
  cardamom: [
    "Turkish Coffee with Cardamom|قهوة تركية بالهال|Türkischer Kaffee mit Kardamom|Turkse koffie met kardemom|Café turc à la cardamome|Kakuleli Türk kahvesi",
    "A medium-dark roast with cardamom, finely ground for the cezve. {g} g pack.|بنّ محمّص بدرجة متوسطة إلى داكنة مع الهال، مطحون ناعماً للتحضير في الركوة. عبوة {g} غ.|Mitteldunkle Röstung mit Kardamom, fein gemahlen für die Cezve. {g} g.|Middeldonker gebrande koffie met kardemom, fijngemalen voor de cezve. Verpakking van {g} g.|Café de torréfaction moyenne à foncée, parfumé à la cardamome et moulu finement pour le cezve. Sachet de {g} g.|Cezve için ince öğütülmüş, orta koyu kavrulmuş kakuleli kahve. {g} g paket.",
  ],
  extra: [
    "Turkish Coffee with Extra Cardamom|قهوة تركية بالهال الإكسترا|Türkischer Kaffee mit extra Kardamom|Turkse koffie met extra kardemom|Café turc riche en cardamome|Bol kakuleli Türk kahvesi",
    "Extra cardamom gives this finely ground Turkish coffee a stronger spice note. {g} g pack.|هال إضافي يمنح البنّ التركي الناعم نكهة أوضح للتوابل. عبوة {g} غ.|Eine Extraportion Kardamom verleiht diesem fein gemahlenen Kaffee eine ausgeprägte Würze. {g} g.|Extra kardemom geeft deze fijngemalen Turkse koffie een uitgesproken kruidige toets. {g} g.|La cardamome donne une note épicée prononcée à ce café turc finement moulu. Sachet de {g} g.|İnce öğütülmüş Türk kahvesinde yoğun kakule aroması öne çıkar. {g} g paket.",
  ],
  dark: [
    "Dark Roast with Extra Cardamom|قهوة تركية غامقة بالهال الإكسترا|Dunkle Röstung mit extra Kardamom|Donker gebrand met extra kardemom|Torréfaction foncée à la cardamome intense|Bol kakuleli koyu kavrulmuş Türk kahvesi",
    "Dark-roasted Turkish coffee, finely ground with extra cardamom. Brew slowly in a cezve. {g} g.|قهوة تركية داكنة التحميص بطحن ناعم وهال إضافي. تُحضّر على نار هادئة في الركوة. {g} غ.|Dunkel gerösteter, fein gemahlener türkischer Kaffee mit extra Kardamom. Langsam in der Cezve erhitzen. {g} g.|Donker gebrande, fijngemalen Turkse koffie met extra kardemom. Verwarm langzaam in een cezve. {g} g.|Café turc finement moulu, de torréfaction foncée, avec une dose généreuse de cardamome. Chauffer à feu doux dans un cezve. {g} g.|İnce öğütülmüş, koyu kavrulmuş ve bol kakuleli Türk kahvesi. Cezvede kısık ateşte pişirin. {g} g.",
  ],
  plain: [
    "Plain Turkish Coffee|قهوة تركية سادة|Türkischer Kaffee pur|Pure Turkse koffie|Café turc nature|Sade Türk kahvesi",
    "Finely ground Turkish coffee without cardamom. The {g} g pack contains a medium-dark roast.|بنّ تركي ناعم من دون هال، بتحميص متوسط إلى داكن. عبوة {g} غ.|Fein gemahlener türkischer Kaffee ohne Kardamom, mitteldunkel geröstet. {g} g.|Fijngemalen Turkse koffie zonder kardemom, middeldonker gebrand. Verpakking van {g} g.|Café turc finement moulu, sans cardamome, de torréfaction moyenne à foncée. Sachet de {g} g.|Kakulesiz, orta koyu kavrulmuş ve ince öğütülmüş Türk kahvesi. {g} g paket.",
  ],
  mirra: [
    "Arabic Bitter Coffee · {g} ml|قهوة عربية مُرّة · {g} مل|Arabischer Bitterkaffee · {g} ml|Bittere Arabische koffie · {g} ml|Café arabe amer · {g} ml|Arap mırrası · {g} ml",
    "Ready-to-drink Arabic coffee in a {g} ml bottle. No brewing required.|قهوة عربية مُرّة سائلة جاهزة للتقديم في زجاجة {g} مل.|Trinkfertiger arabischer Bitterkaffee in der {g}-ml-Flasche. Kein Aufbrühen nötig.|Drinkklare bittere Arabische koffie in een fles van {g} ml. Zetten is niet nodig.|Café arabe amer prêt à boire en bouteille de {g} ml, sans infusion préalable.|Demleme gerektirmeyen, içime hazır Arap mırrası. {g} ml şişe.",
  ],
  gold: [
    "Gold Instant Coffee|قهوة غولد سريعة التحضير|Gold Instantkaffee|Gold oploskoffie|Café soluble Gold|Gold çözünebilir kahve",
    "Stir a teaspoon of Gold granules into hot water. The 100 g pouch is resealable.|أذب ملعقة صغيرة من حبيبات غولد في ماء ساخن. كيس قابل لإعادة الإغلاق بوزن 100 غ.|Einen Teelöffel Gold in heißes Wasser einrühren. Wiederverschließbarer 100-g-Beutel.|Roer een theelepel Gold door heet water. Hersluitbare zak van 100 g.|Délayez une cuillère à café de Gold dans de l’eau chaude. Sachet refermable de 100 g.|Bir çay kaşığı Gold kahveyi sıcak suya ekleyip karıştırın. Tekrar kapatılabilen 100 g paket.",
  ],
  classic: [
    "Classic Instant Coffee|قهوة كلاسيك سريعة التحضير|Classic Instantkaffee|Classic oploskoffie|Café soluble Classic|Classic çözünebilir kahve",
    "Classic coffee granules dissolve in hot water or milk. 100 g pack.|تذوب حبيبات قهوة كلاسيك في الماء الساخن أو الحليب. عبوة 100 غ.|Classic Kaffeegranulat löst sich in heißem Wasser oder Milch. 100 g.|De koffiekorrels van Classic lossen op in heet water of melk. Verpakking van 100 g.|Les granulés de café Classic se dissolvent dans l’eau chaude ou le lait. Sachet de 100 g.|Classic kahve granülleri sıcak suda veya sütte çözünür. 100 g paket.",
  ],
  goldSticks: [
    "Gold Instant Coffee Sticks|أظرف قهوة غولد|Gold Instantkaffee in Sticks|Gold oploskoffie in sticks|Café soluble Gold en sticks|Gold tek içimlik kahve",
    "A blonde roast in individual sticks. Each box contains 48 portions of 2 g.|قهوة غولد فاتحة التحميص في 48 ظرفاً، بوزن 2 غ لكل ظرف.|Helle Röstung in 48 einzeln verpackten Sticks à 2 g.|Licht gebrande koffie in 48 afzonderlijke sticks van 2 g.|Café de torréfaction blonde en 48 sticks individuels de 2 g.|Açık kavrulmuş Gold kahve. Her kutuda 2 gramlık 48 adet tek içimlik paket bulunur.",
  ],
  classicSticks: [
    "Classic Instant Coffee Sticks|أظرف قهوة كلاسيك|Classic Instantkaffee in Sticks|Classic oploskoffie in sticks|Café soluble Classic en sticks|Classic tek içimlik kahve",
    "48 individual sticks of Classic instant coffee. Dissolve one 2 g portion in hot water or milk.|48 ظرفاً من قهوة كلاسيك سريعة التحضير. أذب محتوى ظرف 2 غ في الماء الساخن أو الحليب.|48 Sticks Classic Instantkaffee. Eine Portion à 2 g in heißem Wasser oder Milch auflösen.|48 sticks Classic oploskoffie. Los een portie van 2 g op in heet water of melk.|48 sticks de café soluble Classic. Délayez un stick de 2 g dans de l’eau chaude ou du lait.|48 adet Classic kahve paketi. 2 gramlık bir paketi sıcak suya veya süte ekleyip karıştırın.",
  ],
  choc: [
    "Chocolate Cappuccino · 20 × 25 g|كابتشينو بالشوكولاتة · 20 × 25 غ|Schoko-Cappuccino · 20 × 25 g|Chocoladecappuccino · 20 × 25 g|Cappuccino au chocolat · 20 × 25 g|Çikolatalı cappuccino · 20 × 25 g",
    "Prepare a sachet with 150 ml of hot water and finish with the included chocolate powder.|أضف 150 مل من الماء الساخن إلى محتوى الظرف، ثم رشّ مسحوق الشوكولاتة المرفق.|Einen Beutel mit 150 ml heißem Wasser zubereiten und mit dem beiliegenden Schokoladenpulver bestreuen.|Meng één zakje met 150 ml heet water en strooi het bijgeleverde chocoladepoeder erover.|Délayez un sachet dans 150 ml d’eau chaude et saupoudrez de chocolat en poudre fourni.|Bir poşeti 150 ml sıcak suyla karıştırıp üzerine paketteki çikolata tozunu serpin.",
  ],
  chocLight: [
    "Chocolate Cappuccino · 20 × 14 g|كابتشينو بالشوكولاتة · 20 × 14 غ|Schoko-Cappuccino · 20 × 14 g|Chocoladecappuccino · 20 × 14 g|Cappuccino au chocolat · 20 × 14 g|Çikolatalı cappuccino · 20 × 14 g",
    "Instant cappuccino with a chocolate powder topping. Each 14 g portion takes 150 ml of hot water.|كابتشينو سريع التحضير مع مسحوق شوكولاتة للتزيين. يُحضّر كل ظرف 14 غ بإضافة 150 مل من الماء الساخن.|Instant-Cappuccino mit Schokoladenpulver zum Bestreuen. Für jede Portion à 14 g 150 ml heißes Wasser verwenden.|Instantcappuccino met chocoladepoeder als topping. Gebruik 150 ml heet water per portie van 14 g.|Cappuccino instantané à garnir de chocolat en poudre. Prévoyez 150 ml d’eau chaude par portion de 14 g.|Üzerine çikolata tozu serpilen hazır cappuccino. Her 14 gramlık porsiyon için 150 ml sıcak su kullanın.",
  ],
  classicCap: [
    "Classic Cappuccino|كابتشينو كلاسيك|Classic Cappuccino|Klassieke cappuccino|Cappuccino classique|Klasik cappuccino",
    "A 250 g pack of instant cappuccino powder. Stir into hot water to make a frothy cup.|مسحوق كابتشينو سريع التحضير في عبوة 250 غ. حرّكه في ماء ساخن لتتكون الرغوة.|250 g Instant-Cappuccino. Für eine schaumige Tasse das Pulver in heißes Wasser einrühren.|250 g instantcappuccino. Roer het poeder door heet water voor een schuimige kop.|Sachet de 250 g de cappuccino instantané. Mélangez la poudre à de l’eau chaude pour obtenir une mousse légère.|250 g hazır cappuccino tozu. Köpüklü bir fincan için sıcak suyla karıştırın.",
  ],
  capSticks: [
    "Classic Cappuccino Sticks|أظرف كابتشينو كلاسيك|Classic Cappuccino in Sticks|Klassieke cappuccino in sticks|Cappuccino classique en sticks|Klasik cappuccino paketleri",
    "Classic instant cappuccino in 24 single portions of 20 g. Stir one into hot water.|24 ظرفاً من الكابتشينو الكلاسيكي، كل منها 20 غ. أذب محتوى ظرف في الماء الساخن.|24 Einzelportionen à 20 g. Einen Stick Classic Cappuccino in heißes Wasser einrühren.|24 porties klassieke instantcappuccino van 20 g. Roer één stick door heet water.|24 portions de 20 g de cappuccino classique. Délayez un stick dans de l’eau chaude.|20 gramlık 24 tek içimlik klasik cappuccino. Bir paketi sıcak suyla karıştırın.",
  ],
  hazelnut: [
    "Hazelnut Cappuccino|كابتشينو بنكهة البندق|Haselnuss-Cappuccino|Hazelnootcappuccino|Cappuccino à la noisette|Fındık aromalı cappuccino",
    "A box of 24 single-serve cappuccino sticks with hazelnut flavour.|علبة تحتوي على 24 ظرفاً فردياً من الكابتشينو بنكهة البندق.|24 einzeln portionierte Cappuccino-Sticks mit Haselnussgeschmack.|Een doos met 24 porties cappuccino met hazelnootsmaak.|Boîte de 24 sticks individuels de cappuccino aromatisé à la noisette.|Bir kutuda 24 adet tek içimlik fındık aromalı cappuccino bulunur.",
  ],
  original: [
    "3-in-1 Original Coffee|قهوة 3 في 1 الأصلية|3-in-1 Original Kaffee|3-in-1 Original koffie|Café Original 3 en 1|3’ü 1 arada orijinal kahve",
    "Coffee, sugar and creamer in 24 individual 18 g sachets. Just add hot water.|قهوة وسكر ومبيّض في 24 ظرفاً، وزن كل منها 18 غ. يكفي إضافة الماء الساخن.|Kaffee, Zucker und Kaffeeweißer in 24 Beuteln à 18 g. Einfach heißes Wasser hinzufügen.|Koffie, suiker en creamer in 24 zakjes van 18 g. Voeg alleen heet water toe.|Café, sucre et crème en poudre en 24 sachets de 18 g. Ajoutez simplement de l’eau chaude.|Kahve, şeker ve kahve kreması bir arada. 18 gramlık 24 paket. Sadece sıcak su ekleyin.",
  ],
  foam: [
    "3-in-1 Coffee with Milk Foam|قهوة 3 في 1 برغوة الحليب|3-in-1 Kaffee mit Milchschaum|3-in-1 koffie met melkschuim|Café 3 en 1 à la mousse de lait|Süt köpüklü 3’ü 1 arada kahve",
    "An instant coffee blend with milk foam. Mix an 18 g sachet with hot water.|مزيج قهوة سريعة التحضير برغوة الحليب. اخلط ظرفاً بوزن 18 غ مع الماء الساخن.|Instant-Kaffeemischung mit Milchschaum. Einen 18-g-Beutel mit heißem Wasser verrühren.|Een oploskoffiemix met melkschuim. Meng één zakje van 18 g met heet water.|Mélange de café soluble à la mousse de lait. Délayez un sachet de 18 g dans de l’eau chaude.|Süt köpüklü hazır kahve karışımı. 18 gramlık bir paketi sıcak suyla karıştırın.",
  ],
  duo: [
    "2-in-1 Coffee|قهوة 2 في 1|2-in-1 Kaffee|2-in-1 koffie|Café 2 en 1|2’si 1 arada kahve",
    "Instant coffee and creamer in one stick. Each box holds 24 portions of 10 g.|قهوة سريعة التحضير ومبيّض في ظرف واحد. تحتوي العلبة على 24 ظرفاً بوزن 10 غ لكل منها.|Instantkaffee und Kaffeeweißer in einem Stick. 24 Portionen à 10 g.|Oploskoffie en creamer in één stick. Elke doos bevat 24 porties van 10 g.|Café soluble et crème en poudre dans un même stick. Boîte de 24 portions de 10 g.|Hazır kahve ve kahve kreması tek pakette. Bir kutuda 10 gramlık 24 paket bulunur.",
  ],
  creamer: [
    "Coffee Creamer|مبيّض القهوة|Kaffeeweißer|Koffiecreamer|Blanchisseur à café|Kahve kreması",
    "A box of 48 individual portions. Each sachet contains 5 g of coffee creamer for one cup.|علبة من 48 ظرفاً فردياً، يحتوي كل منها على 5 غ من مبيّض القهوة لفنجان واحد.|48 Einzelportionen mit je 5 g Kaffeeweißer für eine Tasse.|48 zakjes met elk 5 g koffiecreamer voor één kop koffie.|Boîte de 48 sachets individuels de 5 g, chacun prévu pour une tasse de café.|Her fincan için 5 g kahve kreması. Kutuda 48 tek içimlik paket bulunur.",
  ],
  salep: [
    "Salep with Cinnamon|سحلب بالقرفة|Salep mit Zimt|Salep met kaneel|Salep à la cannelle|Tarçınlı salep",
    "A cinnamon-flavoured mix for hot salep, packed in 24 sachets of 17 g.|مسحوق لتحضير السحلب الساخن بنكهة القرفة. تحتوي العلبة على 24 ظرفاً بوزن 17 غ لكل منها.|Getränkepulver für heißen Salep mit Zimt. 24 Beutel à 17 g.|Een mix voor warme salep met kaneelsmaak. 24 zakjes van 17 g.|Préparation pour salep chaud à la cannelle en 24 sachets de 17 g.|Sıcak salep hazırlamak için tarçınlı toz karışım. 17 gramlık 24 paket.",
  ],
  hotChocolate: [
    "Hot Chocolate with Milk|شوكولاتة ساخنة بالحليب|Heiße Schokolade mit Milch|Warme chocolademelk|Chocolat chaud au lait|Sütlü sıcak çikolata",
    "A 250 g pack of milk chocolate drink powder. Mix with hot water or milk.|مسحوق مشروب الشوكولاتة بالحليب في عبوة 250 غ. يُمزج بالماء الساخن أو الحليب.|250 g Trinkschokoladenpulver mit Milch. Mit heißem Wasser oder Milch anrühren.|250 g poeder voor warme chocolademelk. Meng met heet water of melk.|250 g de préparation pour chocolat chaud au lait. Mélangez avec de l’eau chaude ou du lait.|250 g sütlü sıcak çikolata tozu. Sıcak su veya sütle karıştırın.",
  ],
  hotChocolateSticks: [
    "Hot Chocolate Sticks|أظرف شوكولاتة ساخنة بالحليب|Heiße Schokolade in Sticks|Chocolademelk in sticks|Chocolat chaud en sticks|Tek içimlik sıcak çikolata",
    "24 sachets of hot chocolate with milk. Stir one 20 g sachet into 180 ml of hot water.|24 ظرفاً من الشوكولاتة الساخنة بالحليب. حرّك محتوى ظرف 20 غ في 180 مل من الماء الساخن.|24 Beutel heiße Schokolade mit Milch. Einen 20-g-Beutel in 180 ml heißes Wasser einrühren.|24 zakjes warme chocolademelk. Roer één zakje van 20 g door 180 ml heet water.|24 sachets de chocolat chaud au lait. Délayez un sachet de 20 g dans 180 ml d’eau chaude.|24 paket sütlü sıcak çikolata. 20 gramlık bir paketi 180 ml sıcak suyla karıştırın.",
  ],
  cocoa: [
    "Cocoa Powder|مسحوق الكاكاو|Kakaopulver|Cacaopoeder|Cacao en poudre|Kakao tozu",
    "Aladeeb cocoa powder in a 100 g pack.|مسحوق كاكاو الأديب في عبوة 100 غ.|Aladeeb Kakaopulver in der 100-g-Packung.|Aladeeb cacaopoeder in een verpakking van 100 g.|Cacao en poudre Aladeeb en paquet de 100 g.|100 gramlık pakette Aladeeb kakao tozu.",
  ],
  thyme: [
    "Za’atar with Extra Green Thyme|زعتر أخضر إكسترا|Za’atar mit extra grünem Thymian|Za’atar met extra groene tijm|Zaatar au thym vert|Bol yeşil kekikli zahter",
    "A breakfast spice blend with green thyme. Serve with olive oil and flatbread. 500 g.|خلطة زعتر أخضر للفطور، تُقدّم مع زيت الزيتون والخبز. 500 غ.|Gewürzmischung mit grünem Thymian fürs Frühstück. Mit Olivenöl und Fladenbrot servieren. 500 g.|Een ontbijtmix met groene tijm. Serveer met olijfolie en platbrood. 500 g.|Mélange d’épices au thym vert pour le petit-déjeuner, à servir avec de l’huile d’olive et du pain plat. 500 g.|Yeşil kekikli kahvaltılık zahter. Zeytinyağı ve yassı ekmekle servis edin. 500 g.",
  ],
  sumac: [
    "Za’atar with Sumac|زعتر بالسمّاق|Za’atar mit Sumach|Za’atar met sumak|Zaatar au sumac|Sumaklı zahter",
    "A 500 g breakfast blend of za’atar with sumac and sesame.|خلطة زعتر للفطور بالسمّاق والسمسم في عبوة 500 غ.|500 g Za’atar mit Sumach und Sesam als Gewürzmischung zum Frühstück.|500 g za’atar met sumak en sesam voor bij het ontbijt.|500 g de zaatar au sumac et au sésame pour le petit-déjeuner.|Sumak ve susam içeren kahvaltılık zahter karışımı. 500 g paket.",
  ],
  falafel: [
    "Falafel Mix|خلطة الفلافل|Falafelmischung|Falafelmix|Préparation pour falafels|Falafel harcı",
    "A chickpea and sesame mix seasoned with coriander and garlic for homemade falafel. 400 g.|خلطة من الحمص والسمسم مع الكزبرة والثوم لتحضير الفلافل في المنزل. 400 غ.|Mischung aus Kichererbsen und Sesam mit Koriander und Knoblauch für hausgemachte Falafel. 400 g.|Kikkererwten en sesam met koriander en knoflook voor zelfgemaakte falafel. 400 g.|Préparation à base de pois chiches et de sésame, relevée de coriandre et d’ail, pour des falafels maison. 400 g.|Evde falafel hazırlamak için kişniş ve sarımsakla tatlandırılmış nohut ve susam karışımı. 400 g.",
  ],
  coffeeFalafel: [
    "Turkish Coffee & Falafel Mix|قهوة تركية مع خلطة الفلافل|Türkischer Kaffee und Falafelmischung|Turkse koffie en falafelmix|Café turc et préparation pour falafels|Türk kahvesi ve falafel harcı",
    "500 g of Turkish coffee with extra cardamom, paired with a box of falafel mix.|عبوة قهوة تركية بالهال الإكسترا 500 غ مع علبة خلطة فلافل.|500 g türkischer Kaffee mit extra Kardamom und eine Packung Falafelmischung.|500 g Turkse koffie met extra kardemom en een doos falafelmix.|500 g de café turc riche en cardamome et une boîte de préparation pour falafels.|500 g bol kakuleli Türk kahvesi ve bir kutu falafel harcı.",
  ],
  two: [
    "Extra Cardamom Duo|ثنائية القهوة بالهال الإكسترا|Kaffee-Duo mit extra Kardamom|Koffieduo met extra kardemom|Duo de cafés à la cardamome|Bol kakuleli ikili kahve seti",
    "Two packs of Turkish coffee with extra cardamom, one of 500 g and one of 200 g.|عبوتان من القهوة التركية بالهال الإكسترا، إحداهما 500 غ والأخرى 200 غ.|Zwei Packungen türkischer Kaffee mit extra Kardamom, einmal 500 g und einmal 200 g.|Twee pakken Turkse koffie met extra kardemom, één van 500 g en één van 200 g.|Deux sachets de café turc riche en cardamome, l’un de 500 g et l’autre de 200 g.|Biri 500 g, diğeri 200 g olmak üzere iki paket bol kakuleli Türk kahvesi.",
  ],
  four: [
    "Extra Cardamom Coffee · Four Packs|قهوة بالهال الإكسترا · أربع عبوات|Kaffee mit extra Kardamom · Viererpack|Koffie met extra kardemom · Vier pakken|Café à la cardamome · Quatre sachets|Bol kakuleli kahve · Dörtlü paket",
    "Four packs of Turkish coffee with extra cardamom, two of 500 g and two of 200 g.|أربع عبوات من القهوة التركية بالهال الإكسترا، اثنتان بوزن 500 غ واثنتان بوزن 200 غ.|Türkischer Kaffee mit extra Kardamom in vier Packungen, zweimal 500 g und zweimal 200 g.|Vier pakken Turkse koffie met extra kardemom, twee van 500 g en twee van 200 g.|Café turc riche en cardamome en deux sachets de 500 g et deux de 200 g.|İki adet 500 g ve iki adet 200 g paket bol kakuleli Türk kahvesi.",
  ],
  mix4: [
    "Aladeeb Selection · 4 Pieces|تشكيلة الأديب · 4 قطع|Aladeeb Auswahl · 4 Produkte|Aladeeb selectie · 4 producten|Sélection Aladeeb · 4 produits|Aladeeb seçkisi · 4 ürün",
    "Turkish coffee with extra cardamom, chocolate cappuccino, za’atar with sumac and falafel mix.|قهوة تركية بالهال الإكسترا وكابتشينو بالشوكولاتة وزعتر بالسمّاق وخلطة فلافل.|Türkischer Kaffee mit extra Kardamom, Schoko-Cappuccino, Za’atar mit Sumach und Falafelmischung.|Turkse koffie met extra kardemom, chocoladecappuccino, za’atar met sumak en falafelmix.|Café turc riche en cardamome, cappuccino au chocolat, zaatar au sumac et préparation pour falafels.|Bol kakuleli Türk kahvesi, çikolatalı cappuccino, sumaklı zahter ve falafel harcı.",
  ],
  mix5: [
    "Aladeeb Selection · 5 Pieces|تشكيلة الأديب · 5 قطع|Aladeeb Auswahl · 5 Produkte|Aladeeb selectie · 5 producten|Sélection Aladeeb · 5 produits|Aladeeb seçkisi · 5 ürün",
    "Turkish coffee with extra cardamom, chocolate cappuccino, cinnamon salep, za’atar with sumac and falafel mix.|قهوة تركية بالهال الإكسترا وكابتشينو بالشوكولاتة وسحلب بالقرفة وزعتر بالسمّاق وخلطة فلافل.|Türkischer Kaffee mit extra Kardamom, Schoko-Cappuccino, Salep mit Zimt, Za’atar mit Sumach und Falafelmischung.|Turkse koffie met extra kardemom, chocoladecappuccino, salep met kaneel, za’atar met sumak en falafelmix.|Café turc riche en cardamome, cappuccino au chocolat, salep à la cannelle, zaatar au sumac et préparation pour falafels.|Bol kakuleli Türk kahvesi, çikolatalı cappuccino, tarçınlı salep, sumaklı zahter ve falafel harcı.",
  ],
  mix6: [
    "Aladeeb Selection · 6 Pieces|تشكيلة الأديب · 6 قطع|Aladeeb Auswahl · 6 Produkte|Aladeeb selectie · 6 producten|Sélection Aladeeb · 6 produits|Aladeeb seçkisi · 6 ürün",
    "Turkish coffee with extra cardamom, instant Arabic coffee, chocolate cappuccino, cinnamon salep, za’atar with sumac and falafel mix.|قهوة تركية بالهال الإكسترا وقهوة عربية مُرّة فورية وكابتشينو بالشوكولاتة وسحلب بالقرفة وزعتر بالسمّاق وخلطة فلافل.|Türkischer Kaffee mit extra Kardamom, arabischer Instantkaffee, Schoko-Cappuccino, Salep mit Zimt, Za’atar mit Sumach und Falafelmischung.|Turkse koffie met extra kardemom, Arabische oploskoffie, chocoladecappuccino, salep met kaneel, za’atar met sumak en falafelmix.|Café turc riche en cardamome, café arabe instantané, cappuccino au chocolat, salep à la cannelle, zaatar au sumac et préparation pour falafels.|Bol kakuleli Türk kahvesi, hazır Arap kahvesi, çikolatalı cappuccino, tarçınlı salep, sumaklı zahter ve falafel harcı.",
  ],
};

// English ID, Arabic ID, short slug, copy key, net grams, primary image, optional roast.
const reviewed = [
  [36159, 37426, "turkish-cardamom-500g", "cardamom", 500, 1, "Medium-dark"],
  [36150, 37467, "gold-instant-100g", "gold", 100, 1],
  [36149, 37466, "dark-extra-cardamom-500g", "dark", 500, 2, "Dark"],
  [36163, 37429, "classic-cappuccino-sticks", "capSticks", 480, 1],
  [36158, 37454, "turkish-cardamom-200g", "cardamom", 200, 1, "Medium-dark"],
  [36147, 37465, "dark-extra-cardamom-200g", "dark", 200, 1, "Dark"],
  [36156, 37427, "extra-cardamom-500g", "extra", 500, 2, "Medium-dark"],
  [36157, 37451, "extra-cardamom-200g", "extra", 200, 2, "Medium"],
  [36161, 37428, "plain-turkish-500g", "plain", 500, 1, "Medium-dark"],
  [36167, 37423, "plain-turkish-200g", "plain", 200, 1, "Medium-dark"],
  [36142, 37470, "arabic-bitter-250ml", "mirra", null, 0],
  [36169, 37424, "arabic-bitter-750ml", "mirra", null, 2],
  [36148, 37458, "classic-instant-100g", "classic", 100, 2],
  [36141, 37471, "classic-instant-sticks", "classicSticks", 96, 1],
  [36165, 37450, "gold-instant-sticks", "goldSticks", 96, 1, "Blonde"],
  [36152, 37462, "3-in-1-original", "original", 432, 2],
  [36153, 37461, "3-in-1-milk-foam", "foam", 432, 1],
  [36155, 37452, "2-in-1-coffee", "duo", 240, 1],
  [36144, 37468, "hazelnut-cappuccino", "hazelnut", null, 1],
  [37956, 37958, "chocolate-cappuccino-25g", "choc", 500, 0],
  [37950, 37955, "chocolate-cappuccino-14g", "chocLight", 280, 0],
  [36145, 37460, "classic-cappuccino-250g", "classicCap", 250, 1],
  [36143, 37469, "cinnamon-salep", "salep", 408, 1],
  [36151, 37463, "hot-chocolate-250g", "hotChocolate", 250, 2],
  [36168, 37422, "hot-chocolate-sticks", "hotChocolateSticks", 480, 1],
  [36140, 37472, "coffee-creamer", "creamer", 240, 2],
  [36146, 37457, "cocoa-powder", "cocoa", 100, 0],
  [36196, 37416, "zaatar-sumac", "sumac", 500, 1],
  [36181, 37419, "zaatar-green-thyme", "thyme", 500, 1],
  [36180, 37421, "falafel-mix", "falafel", 400, 1],
  [37931, 37933, "extra-cardamom-duo", "two", 700, 0],
  [37781, 37782, "extra-cardamom-four-pack", "four", 1400, 0],
  [38059, 38058, "turkish-falafel-set", "coffeeFalafel", null, 0],
  [37939, 37941, "selection-4", "mix4", 1900, 0],
  [37943, 37945, "selection-5", "mix5", 2308, 0],
  [37946, 37948, "selection-6", "mix6", 2404, 0],
];
const paths = {};
const seen = new Set();
const categories = new Set([
  "turkish-coffee",
  "arabic-bitter-coffee",
  "instant-coffee",
  "3-in-1-coffee",
  "hot-drinks",
  "food-products",
  "coffee-creamer",
  "offer",
]);
const products = reviewed.map(([id, arabic, slug, key, weight, cover, roast]) => {
  const source = records.get(id);
  const partner = records.get(arabic);
  for (const [language, p] of [
    ["en", source],
    ["ar", partner],
  ]) {
    assert.ok(p && !seen.has(p.id), "Missing or repeated ID " + id);
    seen.add(p.id);
    const url = new URL(p.permalink);
    assert.equal(url.origin, "https://shop.eu.aladeeb-coffee.com");
    assert.ok(url.pathname.startsWith(language === "ar" ? "/wp/ar/product/" : "/wp/product/"));
    assert.ok(!paths[url.pathname]);
    paths[url.pathname] = "/" + language + "/product/" + slug;
    assert.equal(p.sku, source.sku);
    assert.equal(p.prices.currency_code, "EUR");
    assert.equal(p.prices.currency_minor_unit, 2);
    assert.equal(p.prices.price, source.prices.price);
    assert.equal(p.prices.regular_price, source.prices.regular_price);
    assert.equal(p.type, "simple");
    assert.ok(p.is_purchasable && p.is_in_stock, "Review unavailable product " + p.id);
  }
  const category = source.categories[0].slug.replace(/-en$/, "");
  assert.ok(categories.has(category));
  const price = Number(source.prices.price);
  const regular = Number(source.prices.regular_price);
  assert.ok(Number.isSafeInteger(price) && price > 0 && Number.isSafeInteger(regular) && regular >= price);
  const images = [...new Set([cover, 1, 2, 0])]
    .map((i) => "/products/" + id + "-" + i + ".webp")
    .filter((image) => existsSync("public" + image));
  assert.ok(images.length, "Missing images for product " + id);
  const size = key === "mirra" ? Number(slug.match(/(\d+)ml/)[1]) : weight;
  const [names, descriptions] = copy[key].map((line) => translations(line, size));
  const ground = category === "turkish-coffee";
  return {
    id: String(id),
    slug,
    category,
    source: source.permalink,
    name: names.en,
    names,
    description: descriptions.en,
    descriptions,
    image: images[0],
    images,
    sku: source.sku || undefined,
    price,
    oldPrice: regular > price ? regular : undefined,
    weight: weight ?? undefined,
    roast,
    grind: ground ? "Fine" : undefined,
    group: ground ? "turkish-" + key : undefined,
    featured: [36159, 36150, 36149, 36163].includes(id),
    published: true,
    stock: 30,
  };
});
assert.equal(seen.size, rows.length);
assert.equal(new Set(products.map((p) => p.slug)).size, products.length);
assert.equal(new Set(products.map((p) => p.category)).size, categories.size);
const skus = products.map((p) => p.sku).filter(Boolean);
assert.equal(new Set(skus).size, skus.length);
for (const [file, contents] of [
  ["src/data/products.json", products],
  ["docs/redirects.json", paths],
]) {
  const json = JSON.stringify(contents, null, 2) + "\n";
  if (process.argv.includes("--check"))
    assert.ok(readFileSync(file, "utf8").replaceAll("\r\n", "\n") === json, file + " is stale");
  else writeFileSync(file, json);
}
console.log("Source SHA-256", createHash("sha256").update(raw).digest("hex"));
console.log({
  products: products.length,
  skus: skus.length,
  paths: Object.keys(paths).length,
  images: products.flatMap((p) => p.images).length,
});
