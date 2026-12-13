# Application architecture

A single Next.js App Router app serves localized routes and a separate staff console. The request proxy applies a per-request CSP nonce, sets the document language and direction and resolves reviewed legacy paths. The initial storefront snapshot is evaluated per request and includes only published variants and the signed-in customer's eligible prices. Preview requires content read permission. Never share this snapshot through a public response cache.

## Modules

| Path | Responsibility |
| --- | --- |
| `src/app/[locale]` | Server route resolution, metadata, structured data, layout, loading and error boundaries |
| `src/components/storefront` | Header, category and product presentation, local discovery, forms and section registry |
| `src/components/customer` | React Hook Form checkout, validation, account, B2B, guest receipts and order actions |
| `src/lib`, `src/stores` | Shared types, next-intl number formatting, multilingual dictionary, search, Zustand guest persistence and merge |
| `src/app/admin`, `src/components/admin`, `src/modules/admin` | Staff shell, reporting, editor and validated import preview |
| `src/app/api/[...path]` | Typed HTTP dispatcher, session checks, origin and payload boundaries |
| `src/app/actions.ts` | Newsletter Server Action with explicit opt-in and the same subscriber repository as the API |
| `src/modules/server` | Account, commerce, administration, integration outbox, media, transaction boundary and Supabase adapters |

## Commerce invariants

A catalog item is a purchasable variant. Shared group IDs connect sizes without inventing SKUs. Anonymous preferences persist locally. On account sign-in, line quantities are summed by variant and wishlist IDs are de-duplicated. The quote endpoint validates stock again. A single synchronous SQLite transaction recalculates checkout, checks the expected amount, records the mock result and snapshots prices, inventory movements, invoice references and outbox events. Guests receive a bearer link. A signature-bound idempotency key makes transport retries safe.

The initial mock provider is synchronous. Stripe, Mollie, PayPal, bank transfer and methods such as Klarna and iDEAL require separate provider implementations. For asynchronous charges use the PostgreSQL reservation and settlement functions, authenticated callbacks and expiry reconciliation. Carrier integrations likewise need a shipment adapter and verified tracking origin. No third-party payment or carrier is active.

## Scaling boundaries

The local JSON snapshot and in-browser search suit the reviewed 36-item set. At scale, move queries into RLS-filtered indexed PostgreSQL repositories with server pagination, separate staff aggregates and transactional writes. Keep currency, parcel weight and consent as explicit fields. Use the durable outbox for integration delivery. [Database](DATABASE.md) and [HTTP API](API_DOCUMENTATION.md) describe the contracts.

Future recommendation, forecasting or translation providers should receive purpose-specific inputs through server modules. Require explicit enablement, authorization, human review of generated product claims and a separate privacy assessment. Current discovery uses real product categories and deterministic rules. No AI service runs in the app.
