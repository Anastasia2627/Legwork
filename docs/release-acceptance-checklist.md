# Release acceptance checklist

This is a QA gate, not approval to deploy or charge customers. It complements
[launch checklist](launch-checklist.md), [design acceptance](design-acceptance.md),
[mobile acceptance](mobile-first-acceptance.md), and [operations](operations.md).

Baseline: `eb9ee897ba842877cbfa65e35cd1c397efb709a3` — 249 automated tests
and build verified by the release coordinator. Browser/device acceptance and
production/commercial readiness have not been certified. Record the exact
candidate SHA, test run/artifact references, environment, and pass/fail/pending
for every gate; re-run against a changed candidate.

### Evidence checkpoint — 26 December 2026

- Candidate `1da366f394168f9ea5b538fa4d332610a249d1e3`: release coordinator
  verified **284/284 native tests** and Cloudflare build; Playwright collected
  **724 cases in 95 files**. Collection is not execution: browser shards,
  mobile/device and screen-reader acceptance remain pending.
- Separately published branch candidate `2da9d180243d94464c1d393bc64fcdbbe35bc67c`:
  269 native tests verified; [GitHub Verify run 51862993776](https://github.com/Anastasia2627/Legwork/actions/runs/51862993776)
  was queued at this checkpoint. Older candidate `ef0723cf2631c6b378ef4e83d21823b428b7ebab`
  had an actual failing Verify run. Neither result proves this candidate's
  browser acceptance. Main `4a8d9fb376284530f9aaa0fb1e552b6c3caa65a0`
  is different; current production deployment/availability was not verified.
- Additional fixture references: [catalog access uncertainty](../e2e/catalog-access-unknown.spec.js),
  [usage preference](../test/usage-preference.test.js),
  [library skeleton](../test/library-skeleton.test.js),
  [public result preview lifecycle](../test/public-result-preview-lifecycle.test.js),
  and [payment support links](../test/public-payment-support.test.js).
  These do not certify real playback, assistive technology, or actual payments.
- Owner decisions remain pending: reconcile Wix/Worker offers and approve
  contact/refund/terms and consistent checkout acceptance; clarify legacy
  homework URL persistence for non-Guru learners without changing historic
  records or entitlements; approve media rights, hosting and payment release.


## 1. Guest → free lesson (P0)
- [ ] Home/course show an actual ready free lesson, truthful duration if known,
  and account/no-payment context. Missing/unready data shows recovery, not an
  invented free class. Paid original remains separate from the demo.
- [ ] Guest cannot retrieve private source or play paid content; fixture sign-in
  returns to the intended lesson without a purchase. Free completion and Undo
  change progress and optional next-step CTA only after server confirmation.
- [ ] Explicit Play and a synthetic authorized advancing video clock are
  verified separately; a static iframe or HTTP 200 is not playback evidence.

Existing coverage: `e2e/selected-demo-lesson.spec.js`,
`e2e/free-entry-motion.spec.js`, `e2e/public-catalog-outage.spec.js`,
`e2e/lesson-access-dialog.spec.js`, `e2e/production-student-smoke-driver.spec.js`.

## 2. Checkout, entitlement, failure recovery (P0)
- [ ] Direct and bag checkout, including partial bundle ownership, preserve
  the selection. Missing/malformed/failed configuration, dashboard, or email
  checks block writes; known disabled and unknown are distinguished.
- [ ] Stale plan, displayed price, or promo requires explicit revalidation.
  Sign-in/refresh/back cannot auto-submit. An uncertain order/payment response
  retains context and prevents duplicate writes; pending/review says not to
  pay again.
- [ ] Fake provider callbacks/replay/decline/refund/expiry create correct ledger
  and access state without a second charge or cross-account disclosure. Unpaid
  cancellation is distinct from a refund. Only configured approved refund
  terms/support links are shown; missing terms remain launch blockers.

Existing coverage: `e2e/checkout-checks-recovery.spec.js`,
`e2e/checkout-write-recovery.spec.js`, `e2e/course-intent-guard.spec.js`,
`e2e/orders-checks-recovery.spec.js`, `test/stripe-checkout.test.js`,
`test/payments.test.js`, `test/payment-conflicts.test.js`.

## 3. Independent/Guru learning and certificate (P0)
- [ ] Fixture students with Independent, Guru, expired Guru, and no entitlement
  see only their authorized lessons; another account cannot use their source
  or documents. Playback lease/source-version checks, expiry/renewal/cleanup,
  resume and progress survive simulated errors without granting access.
- [ ] Homework status, submissions, review and confirmed Guru deadline are
  truthful. Independent requires completion of all published lessons and
  manual school issuance; Guru additionally requires submitted, reviewed and
  approved assignments. Revocation and private PDF checks are enforced.
- [ ] Signed-in real-device playback remains a separate, authorized test after
  the commercial video provider is approved. Verify explicit play, advancing
  clock, seek/speed/fullscreen, network and token expiry; no DRM/capture guarantee.

Existing coverage: `test/role-access-matrix.test.js`,
`test/independent.test.js`, `test/certificates.test.js`,
`e2e/student-request-status.spec.js`, `e2e/lesson-player-recovery.spec.js`,
`e2e/lesson-player-fullscreen.spec.js`. Legacy YouTube tests establish app-side
access behavior only, not permission for paid embedded playback.

## 4. Responsive, motion and accessibility (P1)
- [ ] At 320/390/768/1024/1440 CSS px, short/landscape viewports and zoom,
  preserve content, readable controls, scroll and focus. Check EN/ES/UK,
  long titles, missing artwork/duration, and open/closed drawer/disclosure.
- [ ] Reduced motion: static loading placeholder, instant section navigation,
  no flicker; actual success/Undo can change progress, failures/no-ops cannot.
  Timer number remains legible. Collapsed public previews stop and detach,
  reopen without autoplay.
- [ ] Skip link, keyboard menu/dialog focus and restoration, distinct
  accessible control names, heading/landmark order, and clear errors/status.
  Real NVDA/VoiceOver/TalkBack or authorized device checks remain outstanding;
  simulated browser geometry is not assistive-technology certification.

Existing coverage: `e2e/mobile-layout.spec.js`, `e2e/accessibility.spec.js`,
`e2e/catalog-semantics.spec.js`, `e2e/confirmed-practice-motion.spec.js`,
`e2e/course-preview-lifecycle.spec.js`,
`e2e/auth-password-accessibility.spec.js`. The mobile QA workflow runs
Android Chromium/iPhone WebKit simulations, not physical-device acceptance.

## 5. Owner/admin operations and commercial gate (P0)
- [ ] Disposable admin/staff/student fixtures verify role and assignment limits,
  correct order amounts, homework queues, order status, safe catalog changes,
  consented waitlist, and audit/operational status without secret exposure.
  Pausing individual sales preserves valid existing access/bundles.
- [ ] Confirm independent backup and isolated restore/rollback; no reset of
  live data. Public indexing stays disabled until separately approved.
- [ ] Owner records the intended offer: the observed Wix and Worker prices,
  access periods, Guru feedback duration/capacity and certificate terms differed.
  Reconcile them, curriculum mapping, approved current promo scope, seller,
  support/contact, refund/privacy/terms, and actual media/performer/soundtrack
  rights. Do not silently copy terms or move ad destinations.
- [ ] Select a legitimate paid-video host with owner-authorized originals,
  budget and privacy review. Signed access is not guaranteed copy prevention.
  [YouTube Developer Policies](https://developers.google.com/youtube/terms/developer-policies)
  restrict charging for embedded playback; do not assume ownership of footage
  overrides platform rules.
- [ ] Confirm actual payment provider, test-mode reconciliation/callbacks,
  email delivery and support/refund procedures before any explicit commercial
  activation. These decisions and live activation are separate.

Existing coverage: `test/security-audit.test.js`, `test/operations.test.js`,
`test/lesson-sales.test.js`, `test/release-readiness.test.js`,
`e2e/security-log-display.spec.js`, `e2e/studio-commerce.spec.js`,
`e2e/studio-homework-panel-isolation.spec.js`.

## Evidence and safety
Use synthetic records, disposable local or isolated staging accounts, and
mock payment/mail/provider responses; no actual charge, private customer
record, personal credential, production registration/order, external message,
or protected video extraction. Do not install a new provider or upload content
without approval. Never put secrets or identifying data in screenshots/logs.

1. Unit/integration and non-deploy Cloudflare build/staging checks on the exact
   SHA; record the actual run.
2. Verify workflow browser shards and mobile workflow separately. Missing
   runs/failed runs are blockers, not passes. Confirm fixture test vs real
   device status and permitted synthetic playback.
3. Production smoke and owner-approved commercial release are distinct gates:
   read-only public availability first; dedicated test account/authorized
   playback only when explicitly permitted. Report what was verified, not a
   blanket readiness claim.
