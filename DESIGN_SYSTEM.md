# Aladeeb storefront

Use ivory surfaces, espresso text, brass accents and the original black and gold mark. Main tokens are in `src/app/globals.css`. The body uses Inter with IBM Plex Sans Arabic. Editorial titles use Cormorant Garamond in upright and italic weights. Arabic headings remove letter spacing and use a taller line height. Fonts ship from npm and require no external fetch at runtime.

Public content uses a centered 88% frame up to 1584 px. The header collapses at 1050 px. Below 761 px, the story and product layout stack, grids show two columns and the category rail scrolls horizontally. Controls support keyboard focus and reduced motion. The staff console has its own denser layout, teal accent, sidebar and mobile navigation.

## Assets

- The official mark comes from the [brand site](https://shop.eu.aladeeb-coffee.com/wp/wp-content/uploads/2026/09/logo-png-scaled.webp). The header uses a trimmed derivative in `public/brand/mark.webp`.
- The 88 images in `public/products` are local renditions of public product gallery assets. Check printed promotions before reuse.
- The pouring scene in `public/images/hero.webp` is a generated artistic interpretation based on the official photograph `36156-1.webp`. The six category and bean photographs in `public/images/0.webp` through `5.webp` are generated illustrations. They require brand approval. Product listings retain the official photos.

## Editing

The registry in `src/components/storefront/home.tsx` maps supported section names to plain React components. Hero text accepts a vertical bar between regular and accented lines. Use localized fields, local media paths and internal links such as `/shop?category=turkish-coffee`. Menu links are locale-prefixed. The editor never executes arbitrary HTML. Drafts are staff-only. Publishing retains up to 20 previous settings versions. Custom pages use `/{locale}/pages/{slug}`. Only fields consumed by the selected component affect the display. Additional component types require updates in the registry and staff editor.

[Desktop](docs/screenshots/en-home-1440.png) · [Arabic mobile](docs/screenshots/ar-home-390.png) · [Product](docs/screenshots/product.png) · [Administration](docs/screenshots/admin.png)

