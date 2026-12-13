# HTTP API

The [OpenAPI 3.1 document](docs/openapi.json) covers the storefront, accounts, commerce, administration and integration endpoints. Regenerate with `node src/modules/server/openapi.mjs` after changing shared contracts. JSON responses contain the requested resource directly. Errors use `{"error":"..."}` and a non-success HTTP status. Monetary fields use EUR cents, tax rates basis points, weight grams and dates ISO 8601.

## Browser flow

- Read `GET /api/storefront` and `GET /api/shipping`. The optional preview flag requires an authenticated content reader.
- Register or sign in with a JSON POST to `/api/register` or `/api/login`. A session is optional for checkout. A signed-in account can read or replace `/api/cart`. Require explicit consent for `POST /api/newsletter`.
- POST items, country and optional coupon and shipping ID to `/api/quote`. Display the returned totals including tax. POST to `/api/checkout` with those inputs, contact and delivery information, terms, locale, expected total and a new random idempotency key. Retry the exact payload with the same key only. A mismatch returns 409. `simulateFailure` exercises the mock decline path. Read payment and status even on successful HTTP responses.
- Access `/api/orders/{id}` or `/api/orders/{id}/invoice` as the owner, a permitted staff member or via the guest token supplied at checkout. The invoice is printable development HTML.
- Use `/api/account` for profile, requests, subscriptions and privacy controls. Use `/api/wholesale` for authenticated business applications. `GET /api/account/export` downloads the signed-in account and saved cart.
- `GET /api/admin` returns a permission-filtered snapshot. POST a typed action to the same endpoint. Send multipart image data only to `POST /api/admin/media`. Single-product edits preserve existing inventory. Explicit stock updates accept `expectedStock` for optimistic concurrency. Bulk stock updates require `setStock:true`.

## Integration contract

The adapter is pull-based. No external endpoint is contacted. Set a random, server-only `ERP_API_KEY` with at least 32 characters to enable access. Every `/api/v1/*` request uses Authorization Bearer. An unconfigured integration returns 503. Restrict this powerful credential to trusted workers.

GET collections accept a one-based page number and return page, size, total and items. Page size is 100. The endpoint names are products, categories, inventory, prices, customers, orders, payments, invoices, shipments, returns and outbox. Preserve local identifiers in the ERP mapping table. Do not page a changing queue while acknowledging earlier pages. Poll the first page, fetch referenced records and acknowledge individually.

| Entity | Authority during development |
| --- | --- |
| Products, categories, price lists and customer approval | Store administration |
| Inventory | Store movements, with authenticated compare-and-set reconciliation |
| Orders, returns, invoices and shipments | Store order workflow |
| Payment and refund events | Server-side mock provider |
| External identifiers | Integration mapping in the target schema |

The local outbox records entity changes within the same transaction as commerce operations. Manual sync queues products and orders. A signed `ack` event marks delivery complete or increases the retry delay. The delay doubles after failures, capped at one hour. After five failed acknowledgements an operator can requeue the event. Integration status remains disconnected because no live ERP transport is configured. Implement a durable worker, explicit external ID mapping and credential rotation before actual ERP use.

## Signed callbacks

Configure separate secrets of at least 32 characters for `ERP_WEBHOOK_SECRET` and `MOCK_WEBHOOK_SECRET`. The JSON body is signed exactly as transmitted. Set X-Timestamp to Unix seconds and X-Signature to the lowercase hexadecimal HMAC-SHA256 over the concatenation of timestamp, a literal period and the raw UTF-8 request body. The timestamp window is five minutes. Event IDs must be unique. A changed payload with a reused ID returns a conflict.

- `POST /api/v1/webhooks` additionally needs the ERP bearer key. An `inventory.set` event supplies id, productId, expected stock and new stock. Concurrent changes return 409 and require reconciliation against a fresh inventory read. An `ack` supplies id, outboxId, ok and optional error.
- `POST /api/payments/webhook` supports signed `mock.refund` events with id, orderId and amount in cents. The sandbox rejects excess refund attempts and payment status changes requested through the browser. Real providers are disabled.
