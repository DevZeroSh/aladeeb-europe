# Data stores

## Running local sandbox

The application opens a local Node 24 SQLite database in `.local/store.sqlite`. Override `LOCAL_DB_PATH` before starting a process for an isolated QA database. The first successful access loads `src/data/products.json` once, including development stock levels. Editing the seed after initialization leaves orders and existing catalog data intact. Import updates through the admin tool instead.

An initial super admin is created on first access when both `DEV_ADMIN_EMAIL` and `DEV_ADMIN_PASSWORD` exist. Run `node src/modules/server/init.mjs` before starting Next to generate missing entries in `.env.local`. The password is randomized. Changing that environment variable does not rotate an existing password.

The sandbox stores a validated JSON state in SQLite plus a separate rate-limit table. A synchronous `BEGIN IMMEDIATE` transaction locks writers across processes before reading each snapshot. Checkout recomputes item visibility, quantity, customer tier, shipping, coupon, prices and tax from that snapshot. An accepted mock charge, stock decrement, history, invoice reference, idempotency record and integration events commit together. A decline records a failed order without decrementing stock. Exceptions trigger rollback. This synchronous design avoids outstanding reservations during a local mock charge. A cancellation or return restores inventory once. Refunds are separate financial events.

Every product row is one purchasable variant. Group IDs link siblings. Money uses integer EUR cents. Product weights are grams. The included tax is rounded on the total using the configured basis points. The initial standard shipping rule, tax, available countries and stock quantities are development assumptions. No warehouse data, shipping agreements or tax rates were imported.

This database is designed for a small local dataset. It serializes reads behind writes, rewrites the full state and has no distributed locking across separate files. To back up, stop all local processes and copy the database with its journal files and sibling media directory to protected storage. Test restoring a copy with a separate `LOCAL_DB_PATH`. Keep personal data, database files, backups and credentials out of source control.

## PostgreSQL migration

1. Use a new disposable Supabase project under the operator's control. Review and apply `supabase/migrations/202612130001_store.sql` through the migration runner, then `supabase/seed.sql`. An existing WordPress database is outside this procedure.
2. Seed creates roles, permissions, EUR, disabled provider options, a sandbox warehouse and a disabled integration. It does not create passwords, commercial prices, tax assumptions or orders. Apply seed before creating users. The Auth trigger assigns the customer role only.
3. Enroll the first staff member through Supabase Auth. Verify their identity and assign `super_admin` through an audited privileged database session using the Auth UUID. Keep privileged credentials server-side.
4. Generate full database types from the actual project. The adapter at `src/modules/server/supabase.ts` includes only the typed profile and inventory RPC surface it consumes. Its server Auth client uses the publishable key and cookie callbacks. Public images use service uploads after processing. Private links use an authenticated client and expire in 60 seconds.
5. Implement repository bindings for the whole commerce state before switching traffic. The application still uses SQLite. Setting Supabase credentials alone does not switch authentication or move existing data. Load verified products and translations, approved opening inventory and price lists. Keep local development accounts and mock orders out of production.

### Schema map

| Domain | Decisions |
| --- | --- |
| Identity | Auth users own profiles. User roles link to permissions. Business approval and profile suspension are privileged changes. |
| Products | Separate variants, translated descriptions, indexed simple full-text search, categories and collections. JSONB stores typed attributes, image lists and category translations. |
| Pricing | Currency, country, user, role and quantity dimensions. RLS plus revoked grants prevent direct API queries for business prices. Resolve price on a trusted server only. |
| Checkout | Customer, billing, shipping and price snapshots preserve order history. Invoice snapshots stay independent of catalog edits. Payment events and webhook identifiers provide duplicate detection. |
| Inventory | Available stock is computed from on-hand and reserved. Stock rows are locked in variant order. Movement logs record captures and releases. |
| Marketing and content | Consents, coupons, reviews tied to purchased lines, subscriptions, menus, sections, snapshots and translations. |
| Integration | Durable queue with retry timestamps, external mappings, webhook identities and audit records. Never store integration credentials in settings. |

The trusted order service must insert the order and its immutable line snapshots and call `reserve_order(order_uuid, warehouse_id)` in one database transaction. The function checks available quantity and holds inventory for 15 minutes. On a verified settlement, record the provider result and call `settle_order(order_uuid, true)`. A failed or expired charge requires a release with `false`. Schedule expiry processing and late-payment reconciliation before enabling asynchronous providers. Only privileged service calls may execute either RPC.

### Verification scope

`tests/server-postgres.test.ts` uses embedded PostgreSQL via PGlite. It supplies minimal Auth and Storage schema fixtures, applies the migration and seeds twice, checks anonymous visibility, customer isolation and denied privilege changes, then exercises reservation replay, oversell rejection, release, verified capture and duplicate settlement. Hosted Auth, Storage and backups still require a separate environment test.

Provider references include [Supabase row security](https://supabase.com/docs/guides/database/postgres/row-level-security), [Storage access control](https://supabase.com/docs/guides/storage/security/access-control) and [SSR Auth clients](https://supabase.com/docs/guides/auth/server-side/creating-a-client).
