# Optional free Pages address — legwork.pages.dev

This is a separate Pages gateway, NOT a database migration. It forwards all routes, assets, and API calls through a Cloudflare service binding to the existing production Worker `legwork-school`. The Worker and Durable Object name must not be renamed. Other Workers remain untouched.

## One-time setup in the same Cloudflare account

1. In Workers & Pages, create a **Pages** project via Git integration, select this repository, and request project name `legwork`. Verify the assigned production URL is exactly `https://legwork.pages.dev`. If Cloudflare assigns another name, stop: adjust the exact hostname in the gateway and its tests before deploying.
2. Production branch: `main`; root directory: `pages-gateway`; framework preset: None; build command: leave blank; build output directory: `public`. The Pages Wrangler file specifies service binding SCHOOL -> legwork-school. Confirm the binding points to the existing production Worker (not staging) under Pages Settings > Bindings. Never attach a new database.
3. Deploy. Check /health and public catalog on both addresses. Use an owner-controlled test account to test registration, login, sign-out, session persistence, authorized lesson playback, and rejection of anonymous private routes on the new address. Never enter credentials into an unverified project hostname.
4. Share the new address only after verification. Existing accounts and course purchases remain in the same database, but cookies belong to each hostname; users sign in again on the new address.

The gateway checks the exact public hostname and same-origin writes before translating the origin to the old Worker's configured SITE_ORIGIN. Preview URLs are blocked. The original Worker remains the canonical origin for generated email links, SEO metadata, and payment configuration until a separate verified cutover. Do not change SITE_ORIGIN alone: it would break the gateway's origin translation and the old address. Payments and mail are separate launch gates. The gateway itself prevents indexing of the duplicate site during transition. Pages availability and free-tier limits apply.

Rollback: stop sharing the Pages URL or disable the Pages project. The existing Worker and database remain available.

Official docs: https://developers.cloudflare.com/pages/functions/bindings/ and https://developers.cloudflare.com/pages/functions/advanced-mode/
