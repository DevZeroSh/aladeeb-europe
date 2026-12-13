# Development notes

- Use npm scripts with Node 24. Run setup once before local development. Use a separate LOCAL_DB_PATH and synthetic contacts for tests.
- Keep integrations disabled by default. Never modify the reference site, publish a deployment, charge a card or send messages without explicit authorization.
- Preserve SKU identity, EUR cents and localized paths. Avoid invented commercial, medical or legal claims. Review source conflicts in docs/CATALOG.md.
- Enforce permissions, consent, prices, stock and idempotency on the server. Add focused tests for any change to commerce or the role matrix.
- Check both Arabic and English mobile layouts. Maintain readable labels for all six locales and keyboard focus. Keep UI and server-only dependencies separate.
- Before delivery run typecheck, lint, Vitest, build and the relevant Playwright tests. Record actual results, remaining work and any data migration steps.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
