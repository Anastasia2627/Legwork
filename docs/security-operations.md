# Legwork security activity and incident response

## What is recorded

The application stores a limited-retention record of successful or denied security-sensitive operations, including:
- Administrator enrollment and access changes, manual order approval and mentorship payment verification
- Administrative course, lesson, media, bundle, certificate and account-closure actions
- Successful sign-ins, failed sign-ins against known accounts, password changes, other-device session revocation
- Authenticated student attempts to use administrator write routes
- Only payment-provider callbacks that passed signature and transaction validation

Entries contain the event type, account ID when known, outcome, HTTP response status, timestamp, target ID and a small allowlist of nonsecret operation identifiers. They deliberately do **not** include raw request bodies, passwords, session cookies, payment card data, IP addresses, email contents, or private YouTube links.

Only authenticated administrators can retrieve the log. The Admin Studio shows recent activity. The paginated internal API is GET /api/admin/security-audit?limit=50&before=<event_id>; before is optional and limit must be 1–100.

## Retention and operational limitations

Audit entries are kept for SECURITY_AUDIT_RETENTION_DAYS (default 180, allowed range 30–730). Old entries are pruned on startup and approximately every 24 hours. Configure retention according to applicable law and the school's privacy policy.

These are **best-effort application records** saved in the same SQLite database. A server crash before a response finishes can omit an event; a database operator with direct write permissions can change it. This is not immutable or independently secured audit evidence. For incident-grade auditing, forward sanitized events to a separately controlled append-only service, restrict admin SSH/database access, and alert on repeated failures or unusual changes.

## Suggested incident response

1. If a student reports an unauthorized login, change their password and use Profile → Account Security to sign out other devices.
2. If manual access or payment status seems wrong, inspect Admin Studio → Security Activity, the order records and WayForPay's original transaction history. Never use the audit log alone as proof of payment.
3. Reconcile disputes/refunds and revoke purchases only under an agreed refund/chargeback policy.
4. Change compromised secrets using the hosting provider's secret manager, rotate credentials where possible, and invalidate affected sessions.
5. Preserve relevant records and backups in accordance with the incident response and privacy retention policy; avoid sharing personal data publicly.

## External dependencies

Real payments and SMTP delivery still require production credentials, verified hosting, policy approvals and end-to-end provider testing. YouTube videos remain link-accessible to viewers who can extract the URL from the player; website logging cannot stop screen recording.


## Access and purchase re-audit (11 November 2026)

| Operation | Guest | Signed-in student | Administrator |
| --- | --- | --- | --- |
| Browse active courses/lesson metadata | Allowed, without private video URLs | Allowed, without private video URLs | Allowed |
| Open free lesson | Login required | Allowed | Allowed |
| Open paid lesson or retrieve its YouTube URL | Rejected | Only if enrolled, bought individually or included in an owned bundle | Allowed for teaching |
| Submit progress/homework | Rejected | Only accessible lessons, own account | Allowed for accessible lessons |
| Create/cancel an unpaid order | Rejected | Own orders only; no free or already-owned lesson purchases | Admin routes used for payment review |
| Start WayForPay payment | Rejected | Only own, pending, currently available, not-yet-owned orders | Separate administrative workflows |
| Download account personal data / view another student's data | Rejected | Only own data | No general cross-account export endpoint |
| Admin enrollments, course edits, mentorship payment verification | Rejected | Rejected | Allowed and logged |
| Read security events | Rejected | Rejected | Allowed with pagination and no-store caching |
| Upload marketing/lesson-cover images | Rejected | Rejected | Allowed; publication is explicitly assigned |

The checkout and manual approval endpoints recheck current entitlement, preventing pending orders from being charged/approved when the lesson has since become free, inaccessible or already owned through a course. This does **not** automatically reconcile transactions already sent to WayForPay; those require payment-provider review if entitlement changes mid-payment.

Administrator sessions now expire after 12 hours, students after 7 days. Password-confirmation routes have additional request throttling. The site still limits each account to four current sessions. Unpublished local WebP images are no longer cached with an immutable one-year header; they use a short cache to reduce stale access after removal. This does not retract copies already downloaded by viewers.

### Residual risks and release blocks

- **High, operational:** The application still lets a trusted administrator manually grant entitlements and mark an offline order as paid. A signed provider callback or documented independent proof is needed in the school's operating procedure. The security log records who acted, not proof that money arrived. Do not use the manual approval buttons without checking the transaction outside Legwork.
- **High, hosting:** Administrator sign-in does not yet require multi-factor authentication. Enforce MFA on the hosting, email and YouTube owner accounts, minimize administrator access and adopt a supported admin MFA method before significant commercial sales.
- **Unavoidable with ordinary YouTube:** Any authorized viewer can inspect or share the video ID and record playback. The site can control access to its own lesson API but cannot impose DRM on YouTube.
- **Production verification pending:** Security checks in a temporary test server cannot confirm deployed reverse-proxy trust settings, real HTTPS, SMTP sender authentication, WayForPay settlement/refunds, persistent-volume backups, firewall rules or actual operational monitoring. These require review against the real hosting environment.

The in-repository tests are a defense-in-depth smoke suite, not an external penetration test. Before launch, run authenticated and unauthenticated API testing against a non-production deployment and perform independent review of payment flows and user data retention.

## Release hardening pass (25 November 2026)

- The origin guard now executes before MFA, email verification/reset, email outbox and all other browser write routes. Production requires a same-origin Origin or Referer and rejects cross-site Fetch Metadata. Only the exact two POST provider webhook paths are exempt; those still perform independent signature validation. Read-only requests do not require an Origin header.
- All API responses are marked private, no-store, including anonymous authentication responses. Logout emits one explicit Max-Age=0 cookie.
- Malformed JSON and oversized bodies return 400 and 413 respectively. Both Node and the generated Cloudflare application log only the error code/name, not parser errors that may include submitted credentials.
- Password verification rejects malformed records and non-string or oversized credentials. The generated scrypt format and existing valid hashes are unchanged.
- Production email verification remains required for purchases and mentorship requests even if email delivery becomes disabled; already verified users retain their normal access. Local development/test mode continues to support its existing mail-disabled workflow.
- Regression tests are in `test/production-security.test.js` and `test/security.test.js`. The Cloudflare source-generation contract was exercised using repository source files, and generated JavaScript syntax was checked. Full Node integration tests, actual Wrangler bundling, live provider checks and deployment verification are still required.

This is a targeted security review, not a penetration-test certification. Before launch, enable and verify administrator MFA, test mail delivery and signed payment callbacks in a controlled environment, review package vulnerabilities, run the full test suite, and exercise independent backup restoration. Unlisted video links remain shareable by entitled viewers.

### Account privacy and email delivery safeguards

- Account exports omit consent history associated only with an unverified email address. Verified accounts retain normal export access.
- Auth mail dispatch checks the current recipient and exact unconsumed, unexpired token before sending. Invalidated queued messages are cancelled and their encrypted payload cleared; manual retry cannot revive them. The Cloudflare dispatch is deferred until synchronous database writes commit.
- Staff MFA routes share the same rate limit as administrator MFA routes.
- These checks do not prove actual email delivery or enforce MFA on an administrator who has not enrolled an authenticator. Both require a production readiness check.

- The IP limiter is supplemented by a SQLite-backed known-account login guard: twelve failed credentials or submitted MFA codes in a fixed fifteen-minute window trigger a temporary cooldown. A successful login clears the counter. Repeated requests during cooldown do not prolong it. This reduces distributed guessing and survives Durable Object eviction; targeted temporary lockout remains a trade-off, so monitor abuse and retain a secure recovery process.

### Private downloads and recovery operations

- The Worker enforces a dedicated sandbox CSP, no-referrer and no-store for attachment downloads. Existing response CSP remains enforced alongside the general policy for non-attachments; responses setting cookies cannot be cached.
- Private-file backup pages must contain at most one file, matching the owner CLI and bounding server memory usage. Backup-start and other sensitive password-confirmed administrative writes have a separate rate limit.
- The daily recovery checkpoint cap is rechecked atomically after awaiting the storage bookmark. Concurrent requests cannot exceed the quota.
- No production recovery was performed; recovery must be rehearsed on an isolated environment with a verified encrypted backup. Existing customer data and payments are unchanged.

## December 7 pre-release audit

Production availability monitoring also reads the public mail/payment configuration and checks anonymous denial for admin mail outbox, payment readiness and MFA status. It reports only allowlisted flags and never logs raw responses. Enabled email is configuration, not delivery confirmation. Payment enabled is configuration, not proof of settlement. All staging provider transports now restrict delivery to the explicitly configured test recipient, not just Gmail. Public test merchant credentials are blocked in production. Verify administrator MFA is actually enrolled, not just implemented; do not forcibly turn it on without a recovery-code handover. Check the owner-controlled inbox for a genuine verification and reset email. The public test does not authenticate, create accounts, send mail, initiate checkout, or change settings.

### December 7 release gate

The expanded read-only production probe checks anonymous denial and no-store on private account, payment, mail, MFA, audit, recovery and backup endpoints. It checks transactional mail readiness and holds checkout disabled until explicit launch. This is not a penetration test, does not confirm admin MFA enrollment, and does not verify backup restoration or real merchant settlement. Code tests and live probe evidence must be checked separately.
