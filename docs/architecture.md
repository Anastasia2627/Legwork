# LEGWORK architecture and maintenance map

LEGWORK is one school application with a public website, a student workspace and Admin Studio. This document points to the current source and verification entry points; [functional status](functional-status.md) is the detailed feature inventory and [launch checklist](launch-checklist.md) owns the remaining commercial acceptance gates. **Implemented code, a successful build and a deployed preview are not approval to charge real customers.**

## Runtimes and source of truth

| Entry point | Responsibility |
| --- | --- |
| [server.js](../server.js) | Node.js 22+ / Express app assembly, local SQLite initialization, authentication and route registration. Runtime scripts are in [package.json](../package.json). |
| [cloudflare/worker.js](../cloudflare/worker.js), [wrangler.jsonc](../wrangler.jsonc) | Worker entry, asset serving, public HTML/metadata, Durable Object SQLite and deployment configuration. |
| [scripts/build-cloudflare.mjs](../scripts/build-cloudflare.mjs) | Generates the Cloudflare-specific app and runtime adapters from the tested Node application. It checks source transformation contracts and fails if they no longer match. Do not hand-edit `cloudflare/generated/`; change the owning source and builder together when needed. |
| [public/index.html](../public/index.html), [public/app.js](../public/app.js) | Vanilla JavaScript shell, client routing, view composition, student account and Admin Studio. Public routes also have server-rendered metadata; see `lib/public-seo.js`. |

Local/Docker Node deployments use better-sqlite3 with foreign keys and WAL. The current Worker preview uses its Durable Object SQLite adapter instead of another local database. They are not independently maintained API implementations. Schema setup is additive and idempotent in the server and registered route modules; never reset a customer database to repair a migration.

For a source change, follow the module ownership below rather than scattering copies across runtime adapters or adding another generic frontend override. The development/deployment and backup commands are in [deployment guide](deployment.md).

## Where to make a change

| Area | Main source files and reference |
| --- | --- |
| Catalog, public pages and SEO | `public/app.js`, `public/catalog-search.js`, `public/ux-routing.js`; `lib/public-seo.js`, `lib/editorial.js`, `lib/bundles.js`, `lib/lesson-sales.js`. Public lesson metadata is filtered by `lib/learning.js`. See [editorial editor](editorial-content.md). |
| Visual system and load states | `public/css/tokens.css`, `public/css/core.css`, `public/css/components.css`, `public/css/pages/`, `public/skeletons.js` / `public/css/skeletons.css`. See [frontend architecture](frontend-architecture.md) for stylesheet ownership and compatibility rules; legacy `public/styles.css` still has active selectors. |
| Language | `public/i18n-runtime.js` and its locale modules; see [localization](localization.md) for EN/ES/UK interface coverage, EN/ES editorial fields and content that still needs approved translation. |
| Student library and classroom | `public/account-progress.js`, `public/student-workspace.js`, `public/learning.js`, `public/practice-library.js`, `public/practice-collections.js`, `public/practice-tools.js`; server `lib/learning.js`, `lib/playback-protection.js`, `lib/saved-classes.js`, `lib/practice-collections.js`. Saved classes, notes and collections are not entitlements. |
| Enrollment and commercial workflow | `lib/features.js`, `lib/bundles.js`, `lib/discounts.js`, `lib/guru-terms.js`, `lib/mentorship-commerce.js`, `lib/payments.js`, `lib/stripe-checkout.js`; UI handoff in `public/checkout.js`. See [payment configuration and acceptance](payments.md). |
| Media and certificates | `lib/site-media.js` (approved public slots), `lib/image-upload.js` (image bytes), `lib/certificates.js` and `public/certificates.js`. See [certificate workflow](certificates.md); private lesson material and public artwork are separate. |
| Security, account data and operations | `lib/security.js`, `lib/security-audit.js`, `lib/account-data.js`, `lib/operations.js`, `lib/studio-feature-flags.js`; owner-approved availability of optional features is not implied by code presence. See [security operations](security-operations.md). |
| Email | `lib/mailing.js` on Node and the generated Cloudflare-compatible mail adapter. Sender configuration and actual transport delivery must be checked separately. |

## Security and customer-data boundaries

- Server-side authentication, ownership and tier checks are authoritative. Do not remove a check because the UI hides an action. Passwords use scrypt; session tokens are stored hashed and protected by cookie/origin controls. Password rotation revokes prior sessions.
- Public catalog and syllabus metadata must not expose private video IDs or URLs; the authenticated playback route checks entitlement and releases the selected clip. Free playback also requires an account. YouTube embeds are **not DRM**; see [video security](youtube-security.md).
- Creating a purchase request, browser return, local progress or preview mode cannot grant access. Paid access requires verified server-side payment or authorized manual approval. Hosted Stripe (USD) and WayForPay (UAH) integrations and synthetic provider tests exist, but provider activation/verification remain separate release work. The configured currency and server-signed amount are authoritative.
- Student access and Guru feedback obey enrollment/tier and expiry checks; certificate generation requires the configured completion/approval rules. Never create fabricated lesson media, feedback approvals or certificates to pass a test.
- Application logs, fixtures and source must not contain real customer data, payment secrets, private video URLs, session credentials or backups. Data export and account-closure requests are implemented; those requests are not automatic erasure. Backups and data retention must use approved secure processes.

## Verification map (local/disposable only)

Run from an isolated checkout using Node.js 22+ and `npm install`:

| Command | What it checks / important limit |
| --- | --- |
| `npm test` | Node test runner for unit and integration coverage; includes server ownership, price/access and UI helper behavior. |
| `npx playwright install chromium` then `npm run test:e2e` | Local desktop and mobile Chromium projects configured in [playwright.config.js](../playwright.config.js), with test-only users and a fresh temporary SQLite database for each Playwright invocation. Do not run against production or substitute live credentials. |
| `npm run test:e2e -- e2e/<spec-file>.spec.js` | Focused browser regression for changed behavior; does not replace the full suite. |
| `npm run cloudflare:build` (also `npm run build`) | Generates and checks the Cloudflare entrypoint from source. |
| `npm run cloudflare:smoke` | Builds and launches a disposable local Worker to exercise its runtime contract. Use a fresh checkout without an existing `.dev.vars`; the script creates its own test values and temporary persistence. |
| `npm run cloudflare:check` | Builds and runs Wrangler's dry-run bundling check; **not** a production deploy. |

Browser tests start their own server at `http://127.0.0.1:3000` via [browser-test-server.mjs](../scripts/browser-test-server.mjs). The port must be free: an existing developer server is never reused. One disposable database is shared by the selected projects/workers and retries within that invocation (each CI shard has its own invocation); scenarios must still use unique test records. The fixture ignores developer database/media paths and provider credentials. Normal POSIX shutdown closes SQLite before removing only that run's temporary directory. Forced termination (including unsupported graceful shutdown on Windows) can leave its temporary directory, but future invocations never reuse it. `--list` does not start the server or allocate a database.

[Verify Legwork workflow](../.github/workflows/verify.yml) checks syntax and Node tests; the browser job covers both configured projects in four shards. Check all shard conclusions for the actual commit; a canceled job, partial run or passing targeted test is not a green full suite. No deploy or provider activation is implied by CI.

## Separate production acceptance (do not perform as routine development tests)

Use the [launch checklist](launch-checklist.md) for owner-approved release steps. Required evidence includes the exact tested and deployed version, real public routes/mobile flows, authenticated playback progressing with a dedicated verified non-staff student and continued denial of paid content without access (see the separate [manual smoke workflow](../.github/workflows/production-student-smoke.yml)), confirmation and recovery email delivery in a test inbox, approved merchant/provider callback and access reconciliation, approved course/media/offer copy and legal policies, and an independent encrypted backup plus verified restoration. Real provider transactions, live account creation, deployment, indexing and backup exports are controlled operations, not commands to run unprompted from this maintenance map.

Release gates remain open until independently verified; code existence, synthetic callbacks, development preview metadata or a green build alone are insufficient.
