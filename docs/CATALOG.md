# Catalog snapshot and migration review

The development seed comes from the public [Aladeeb Europe WooCommerce Store API](https://shop.eu.aladeeb-coffee.com/wp/wp-json/wc/store/v1/products?per_page=100). The import used a read-only response and local images. It needs no WordPress database or admin access.

The reviewed snapshot contains 72 published records, paired into 36 sellable products. The English record ID is the local string ID. The corresponding Arabic record supplies another original path and a second reference for the description. The reviewed ID pairs are in [the converter](../scripts/catalog.mjs). The 28 nonempty SKUs are copied verbatim, including numeric SKUs. None was converted to a barcode. Eight products have no published SKU. No verified barcode field was available.

## Reproduce or verify

The application starts from [the generated seed](../src/data/products.json) and the 88 local WebP files. Runtime requests do not need the API. Keep the ignored raw snapshot separately when reproducing an import. Its SHA-256 is `e60098200b32aa4aa8edba4d400ef15278aa2a259432a8dfca214e2c4bece633`.

Run these from the project root with an authorized snapshot saved as `catalog.raw.json`.

```powershell
node scripts/catalog.mjs --check
node scripts/catalog.mjs
```

The first command checks consistency without writing. The second regenerates the seed and redirect map. An alternative snapshot path can be supplied as the first argument. Review changes to source names, packaging, images and dates manually before replacing either file. The converter checks ID coverage, locale paths, host, type, availability, prices, currencies, matching SKUs, local image presence and category coverage. The curated descriptions do not update automatically. Existing local orders and live stock are outside the converter's scope. A database already initialized from a seed retains its saved catalog.

## Editorial decisions

- Names and short descriptions in English, Arabic, German, Dutch, French and Turkish are draft translations for company review. They exclude third-party marketplace terms, unrelated HTML, medical claims, fabricated ratings and nutritional calculations.
- Prices are snapshots in integer euro cents. A comparison price appears only when the published regular price exceeds the current price. Offer dates and eligibility require confirmation.
- Every listing reported availability. Each starts with **30 simulated units**, unrelated to the company's stock. The four featured items are editorial picks, with no sales ranking.
- The eight category identifiers follow the primary English category without its locale suffix. Product 37939 also had a secondary Turkish coffee category. The local primary category is `offer`.
- WooCommerce returned simple products. The four Turkish coffee groups link separately priced 200 g and 500 g packages with distinct SKUs and stock. Their shared group is a local navigation aid. Check the differing published roast descriptions for 36156 and 36157 before treating them as identical formulations.
- Net contents in grams come from stated pack sizes or addition of stated bundle contents. WooCommerce's weight field frequently appears to include packaging. For example, 36159 advertises 500 g, while its weight field is 0.512 kg. Production shipping needs separately verified parcel weights. The sandbox treats missing weights as zero when calculating weight surcharges.
- Bottle volumes remain in millilitres in the name. They are never treated as grams. Products 36142 and 36169 therefore have no net mass in this seed.
- The image gallery starts with a product or beverage photograph when available. Some source images include price, shipping or promotional text, and some include printed nutritional information. Check every asset against the current approved offer, packaging and locale before publishing. These images do not configure a shipping or discount rule.

## Conflicts to resolve before publication

| Product ID | Evidence and treatment |
| --- | --- |
| 36141 | The short copy mentions 100 g. Both detailed entries list 48 × 2 g. The seed uses 96 g. |
| 36144 | Arabic copy lists 408 g, English copy lists 480 g. Both list 24 sachets. Total mass is omitted. |
| 36153 | The short copy mentions 48 sachets. Detailed entries and package image give 24 × 18 g. The seed uses 432 g. |
| 36163 | The English short description mentions hazelnut while the title, Arabic details and package say Classic. The seed uses Classic. |
| 37950 | The title and the sugar quantity given in the description require reconciliation. The translated title identifies the 14 g version by portion size without a dietary claim. |
| 38059 | The English offer specifies a 400 g falafel mix and the Arabic offer mentions 200 g. The seed identifies a box of mix without a combined weight or free-delivery promise. |

Complete ingredient lists, allergens, origin, nutritional facts, dietary certifications and legal label translations need product-owner review. The short descriptions do not substitute for mandatory labels.

## Redirect review

[redirects.json](redirects.json) maps the 72 original product paths to localized destinations. Keys preserve the public API's percent-encoded spelling and trailing slash. Normalize percent escape case, optional trailing slash and the request path consistently during cutover. Resolve the path once, separately from query parameters. Verify all destinations, capture non-product legacy URLs separately, test staging redirects and retain the original map for rollback. This file does not enable redirects on the old site.

## Admin imports

The Products page accepts JSON arrays or UTF-8 CSV using the downloadable template. Native prices are cents and weights are grams. Keep SKUs and barcodes as text. Nested translations and galleries use JSON cells. Upload authorized images first, then enter root-relative paths. Preview identifies matches by ID, SKU, barcode or slug and blocks conflicting identifiers, duplicate rows and malformed values. Empty cells retain existing values. An import can update stock, so reconcile stock and avoid concurrent inventory edits before confirming.

The WooCommerce adapter recognizes English export headers for simple and variation rows, including `Name` and `Regular price`. It converts decimal EUR and kg or g units. Review the first category and any generated `wp-ID` slug. New entries require an explicit stock quantity, a usable identifier and a local image. Variable parents, remote image downloads, translated header names and spreadsheet-specific formats require preprocessing. A raw Store API response is handled by the converter above, separately from the CSV adapter.
