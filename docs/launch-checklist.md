# Legwork launch checklist

Status: development preview, **NOT ready to charge real customers**.

## Local verification
1. Install Node.js 22 or newer and run npm install.
2. Copy .env.example to .env. Set a strong unique ADMIN_PASSWORD (12+ characters) and a random SESSION_SECRET (generate with openssl rand -hex 32).
3. npm test; npm start; visit http://localhost:3000.
4. Register a student and log in as Admin with the secret you set. Only that account may grant course access.
5. Configure lesson URLs in the admin dashboard. A student without payment verification must receive 403 when requesting a paid lesson.

## Current deployment: Cloudflare Workers

The working preview is https://legwork-school.vlasiuk-anastasiia15.workers.dev/. The production Worker is built from `main` with `npm run build` and deployed with `npm run cloudflare:deploy`. Existing durable SQLite data must be retained.

- Check the latest Cloudflare build and GitHub Actions for the exact commit.
- Verify the home page, catalog, login and free/paid access boundaries. A successful build alone does not establish that the live website works.
- In Admin Studio, use **Commercial launch check** for current payment, email, registration, Mentorship terms and legal link configuration. This read-only panel never activates services.
- Use **Public Media Library** and **Complete your lesson library** to check actual content. Review the original and translated copy, approved videos, and both desktop and mobile layouts.
- Make an encrypted independent export and verify a restoration in a separate environment before charging customers. Do not reset the live Durable Object or rotate secrets to resolve UI problems.

Railway and local Docker remain alternative environments, not steps required for the current production deployment.

## Priorities before public launch
- **WayForPay:** the hosted form, HMAC signature validation, attempt ledger, idempotent webhook and access grant are already coded. Register a real merchant, supply exact credentials and explicit approved UAH pricing rate, then run legitimate provider-supported end-to-end tests. Do not approve pending provider invoices by hand.
- **Email (Resend for Cloudflare; SMTP for supported Node environments):** email verification, password reset, queue, notifications, separate consent signups and unsubscribe are coded. Configure a verified sender, transport secrets and DNS records; exercise delivery and bounce/error handling.
- **Media:** staff can replace public HTTPS URLs in Admin Studio → Public Media Library. Provide owner-approved hero footage, five story photos, approved photo/video galleries and reviews, lesson covers and public teasers. Private video binaries, malware scanning and protected uploads are not supplied.
- **Course and mentorship data:** publish real lesson recordings, prices, copy, delivery times and approved testimonials. Admin Studio has unpublished Basic/Deep price-and-turnaround forms; no real offer price is seeded. Instructor-selected lesson and bundle recommendations use current catalog prices; discounts are not activated. Guru students can submit private small PDF/image homework, and videos stay HTTPS links.
- **Payments and policy:** decide refunds/chargebacks, tax receipts, commercial terms, privacy/consent, deletion/retention and backups before selling. Automatic refunds are not implemented.
- **Shop promotions:** the 3+1 and Shopify rules have not been activated because eligibility, pricing, dates and external integration details are not confirmed. Do not advertise an enforceable offer until they are approved.
- **Localization and SEO:** the client has EN/ES common interface strings; translate owner-authored custom content, complete SEO/structured data and audit mobile accessibility.
- **Deployment:** persistent SQLite and a backup/restore plan are required. Migrating to a distributed database and object storage is separate follow-on work.

For an exact implementation inventory, see [Functional Status](functional-status.md).

## Important
ADMIN_PASSWORD is seeded only on the first creation of the admin account. After that, use the **Change password** form in Admin's profile to rotate it. Do not put passwords, YouTube URLs, payment secrets or customer uploads in Git.

## YouTube lesson access and commercial policy

The school uses YouTube URL-only lessons. Admin Studio validates that lesson URLs are proper HTTPS YouTube videos; public catalog APIs never include those IDs. Purchased lesson URLs are returned only to authorized student sessions, and users can revoke other logged-in devices. This protects Legwork endpoints, **not** the transferable YouTube Unlisted link or screen recording. Review [YouTube security](youtube-security.md), the official YouTube commercial restrictions and the site's final customer terms before selling access.

## Source reconciliation (27 November course text)

The supplied public course copy identifies 17 main lessons, six Prestart lessons and a separate free preview of lesson 8. Do not silently replace existing sold lesson IDs; the protected structured import stages drafts. Confirm full Prestart content and preview entitlement before publication. Source package prices: Independent USD 160 and Guru USD 480. Source feedback term: six months; capacity and lifetime access promises need implementation/owner confirmation before advertising them. The Commercial Launch Check now flags the price discrepancy rather than rewriting current catalog prices or orders. No historic Kwiga checkout links or paid video URLs are copied to the public storefront. Home recognition lists the source's verified-by-document championship results and shows; unresolved Russia-related entries are omitted. Course benefits use skill-focused wording, not guaranteed injury or pain outcomes.

## Registration availability update
New accounts may be created independently of email delivery; an explicit REGISTRATION_OPEN=false pauses signup. Unverified accounts may use free lessons but cannot purchase or submit paid mentorship requests in production. Email confirmation and password recovery still require verified provider configuration and real inbox testing.
