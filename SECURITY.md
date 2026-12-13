# Security and privacy

## Local trust boundary

Run on loopback with synthetic contact and shipping data only. The local development account uses a per-install generated password. User passwords are salted with 16 random bytes and hashed using scrypt. Sessions use random 256-bit credentials, store only their SHA-256 digest on the server and expire after seven days. Sign-out revokes the active session. Password rotation revokes other sessions. Suspension revokes all sessions immediately.

The `aladeeb_session` cookie uses HttpOnly, SameSite=Lax and Path=/. Local HTTP uses `SECURE_COOKIES=false`. HTTPS environments must enable secure cookies. Mutations accept JSON or the dedicated image form only. The API checks browser Origin against Host and rejects cross-site requests. An upstream proxy must validate and preserve Host. Leave `TRUST_PROXY` off unless the only trusted proxy overwrites X-Real-IP. Without it, the sandbox shares limits across all local clients. Login, registration, newsletter and contact allow 30 attempts per minute per endpoint, other POST endpoints allow 300.

Server-side Zod validation rejects invalid quantities, unsupported shipping, stale prices, unauthenticated administration, external CMS links and malformed file paths. Catalog content is plain text. Printable invoices escape untrusted fields. Public media is decoded with a pixel limit and re-encoded as WebP. Public upload requires permission. Private documents require a separate authenticated storage path.

Staff data is selected by server permissions. Only the owner can define roles and change staff membership. Ordinary customers cannot query business price lists through the API. Approval, matching role, country, account restrictions and quantity are checked again during pricing. Browser exports are a convenience. Anyone who can read data can also copy it, so limit read permissions appropriately.

Guest order links contain a sensitive bearer token. Do not send them to analytics or third-party scripts. Remove query strings from proxy logs and set a restrictive site referrer policy. Order details, invoices and session responses use private no-store caching. API keys and provider secrets must never use NEXT_PUBLIC variables. ERP and payment webhooks are disabled without sufficiently long secrets.

## Before commercial operation

- Replace sandbox account and storage paths with fully integrated Supabase Auth, RLS-enforced repositories and protected file workflows. Test the deployed policy matrix with actual users. Add staff MFA, verified email ownership, account recovery and operational access review.
- Enable HTTPS, secure cookies, strict origin allowlists and trusted proxy limits. Enforce request body limits before buffering, use shared throttling and add monitoring for failed logins, permission changes and payment mismatches.
- Configure a tested production CSP with per-request nonces, restrict third-party scripts and recheck all locales. Review dependencies and patch routinely.
- Keep real payment processing disabled until approved. Never collect bank card numbers in application forms. Require provider-specific verification and reconciliation for payments and refunds.
- Obtain approved policies, tax settings, retention schedules and processor agreements. The account export covers the local signed-in record. Deletion requests create staff tickets and require identity checks and an approved deletion or retention decision. Consent records do not send email.
- Test encrypted backup restoration, secret rotation and incident procedures. Remove sandbox seed accounts, mock orders, debug logs and development-only integrations.

This repository does not certify production readiness, payment compliance or GDPR compliance. Do not include credentials or customer data in bug reports.
