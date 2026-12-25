# Legwork: functional status and remaining release requirements

Verified against the application source and integration/browser tests. This is a feature inventory, **not** proof that a production merchant, mail provider or media host is configured.

| Feature | Code status | Live prerequisite / limitation |
| --- | --- | --- |
| Registration, login, password rotation and password reset | Implemented | Production registration/reset emails require verified SMTP and a valid HTTPS origin |
| EN/ES navigation and common interface copy | Implemented | Custom lessons, reviews, content edits and some UI messages are not automatically translated |
| About, course, shop, mentorship, student/admin dashboards | Implemented | Owner-approved media and final editorial copy still required |
| Course/lesson creation, pricing and teacher attributes | Implemented | Populate the actual lesson videos, course inventory and packages |
| Access checks, learning player, progress, homework links and Guru review | Implemented | Homework is submitted by URL; lessons use validated YouTube URLs; screen capture, extracted URLs and DRM cannot be prevented with YouTube |
| Admin-approved Guru certificates and verification links | Implemented | Owner must verify actual homework and approve certificates |
| Individual lessons, editable bundles and mixed cart | Implemented | Confirm real offer prices before launch |
| Self-service pending order cancellation | Implemented | Blocked once payment starts or approval is complete to avoid lost payments |
| Pending mentorship cancellation | Implemented | Cancels linked order atomically; blocked during pending/reconciliation provider payments |
| WayForPay hosted checkout, payment attempts, signed webhook and entitlements | Implemented, **disabled by default** | Requires merchant identity, merchant secrets, HTTPS production hosting, fixed USD→UAH rate and real provider test |
| Admin order approval | Implemented | Requires independent payment verification and now refuses approval when a WayForPay attempt is pending/requires review |
| Mentorship Basic/Deep requests, owner-published prices, immutable quotes, manual/WayForPay confirmation and private feedback | Implemented, payments disabled by default | Owner must approve package price/deadline, merchant credentials, service terms, refund policy and live signed webhook |
| Transactional email queue, email verification and receipts | Implemented, **disabled without SMTP** | SMTP credentials, sender DNS records, session secret and server origin required |
| Newsletter, free-lesson and book signups | Implemented separately | Consent is saved, receipt sent when mail works, customer can unsubscribe through their email link; no bulk newsletter campaign composer |
| Free introductory lesson entry | Implemented | A student account is required to watch the free lesson; video must be supplied by the teacher |
| Home/course/shop/mentorship/account media URL library | Implemented | Admin can swap approved public HTTPS images/video links; no direct binary upload and no rights verification |
| Reviews/masterclass galleries | Interactive gallery implemented | Genuine, authorized review/gallery assets must be supplied; placeholders are not testimonials |
| SEO fallback metadata/robots/sitemap | Implemented for public routes | Hash routing/full SEO and structured data still limited, keep indexing disabled until final content |
| Refund/dispute processing, tax invoices | Not automated | Owner policy, accounting/provider integration required; existing cases are flagged for manual review |
| Internal “3+1” bundles | Owner-controlled publication | Four recorded lessons; server calculates the price and checks eligibility before publishing |
| GDPR-style retention/deletion/export policies | Not fully implemented | Requires lawful retention policy, database/backups and payment-record handling approved before launching |
| Private video binary uploads and DRM | Not implemented by design | School uses YouTube links; paid player links remain extractable to authorized viewers, even with site access protection |
| Final legal pages and terms | Not supplied | Owner/legal reviewer must provide privacy, terms, refund policy and consent text |

## Where staff finish setup

- **Admin Studio → Public Media Library:** paste a public HTTPS URL, alt text and optional attribution. Leaving a slot blank preserves the placeholder. Lesson-specific images still live under Edit Full Lesson Details.
- **Admin Studio → Edit Courses / Edit Lessons / Lesson Bundles:** maintain actual prices and course inventory. Lesson creation and editing include a live, unsaved preview of the cover, title, duration, price and video-link status. Owners may upload a JPEG/PNG/WebP cover directly; the browser re-encodes it to WebP on Save. The preview does not upload images or play videos automatically. It does not verify YouTube availability or video rights.
- **Admin Studio → Lesson sequence:** editors are grouped by course and ordered by `sort_order` (with lesson ID as a tie-breaker). Staff can move a lesson earlier/later inside the same course, or set a validated sequence rank (0–1,000,000). Every move normalizes that course's ranks atomically, and updates the public catalog and authorized student syllabus without changing ownership, price or video access. The checklist counts missing assets but does not automatically certify a course for publication.
- **Admin Studio → Purchase requests / Mentorship reviews:** confirm external payments before granting access or giving paid feedback.
- **Admin Studio → Waitlist Signups:** see each consent separately; unsubscribed records are excluded.
- **Admin Studio → Email Delivery Health:** see whether SMTP is ready and whether queue entries have failed.

## Safety invariants

No browser redirect can grant purchased access. Provider payment status is validated server-side. A student can cancel only an unpaid order with no active payment attempt; admins cannot approve an order under reconciliation. An admin-editable image is intentionally **public**, so customer videos and private class recordings must never be inserted into media slots.

## Release gate

Before charging real clients: verify deployed SMTP flows and a real provider-supported test payment end-to-end, provide original licensed imagery and lesson video URLs, approve final course/package prices and legal documents, establish backup and privacy-retention procedures, and finish the outstanding integrations. Never treat a successful mock webhook test as live merchant approval.


## Additional working functionality

- Administrators can upload JPEG, PNG and WebP images directly into persistent local storage instead of manually hosting them. The server resizes, re-encodes and strips metadata. Only assigned files are publicly served; unassigned images expire after 48 hours.
- Students can download a JSON export of their own account data: profile, orders, progress, homework links, mentorship, certificates and marketing preferences. Other users' data and paid video URLs are excluded.
- Students may request account closure after password confirmation. Staff receive a queue of requests and can mark one under review. This is NOT automated deletion; legal and payment retention requirements need a documented process first.

## YouTube links and account security

Lesson video URLs are accepted only from valid HTTPS YouTube addresses. Catalog pages do not disclose them; a student must have a signed-in session and proper entitlement to receive a paid video link from the learning API. A maximum of four sessions per account are retained; Profile includes the option to invalidate other devices after password confirmation. Login has a stricter rate limit. These changes **do not** stop an authorized person extracting the YouTube video ID or filming their screen. YouTube Unlisted links can be forwarded. Review YouTube's commercial and embed policies before charging students. See [YouTube security](youtube-security.md).


## Privileged activity monitoring

The app records an access-controlled, limited-retention activity trail for administrator changes, manual enrollment, payment approval, session revocation, relevant account operations, login successes and known-account failures, and provider callbacks accepted by the payment API. Staff see the latest events under Admin Studio → Security Activity; paginated results are also available to authorized admins. Event entries include only safe identifiers, result/status and allowlisted context — never raw request bodies, password fields, session cookies or private YouTube URLs. Default retention is 180 days (configurable from 30 to 730). This is a best-effort **application log**, not tamper-proof audit infrastructure or a substitute for production alerting and independent payment reconciliation. See [security operations](security-operations.md).


## Cloudflare operations (24 Nov 2026)

Cloudflare SQLite Durable Object PITR checkpoints can be recorded by a signed-in
administrator after re-entering their password. This covers SQL and stored
WebP images within the provider's up-to-30-day history; it is **not an
independent backup** and there is deliberately no public restore endpoint.
The mail outbox also supports admin-only retry of up to ten failed messages
once the SMTP or Resend sending configuration is corrected. Resend requests
carry stable per-event idempotency keys. Live provider delivery and an inbox
verification flow must still be tested by the owner before public registration.

## Course publication workflow

- New courses created through Admin Studio are drafts (`active=0`). Drafts and their lesson listings are excluded from public course/lesson APIs; ordinary learners cannot watch draft lessons, update progress, or add them to a published bundle.
- The administrator must save the course description, prices, and approve at least one lesson. Each approved lesson requires a syntactically valid YouTube URL and public cover URL before the explicit course Publish action is accepted. Unapproved lesson drafts remain hidden. The server checks these requirements again inside the publication transaction.
- Published courses can now be archived for sales and restored without revoking owned access. Individual lesson withdrawal remains outside this workflow. Legacy API callers that omit the explicit draft flag retain their previous creation behavior.
- The public Legwork Lab landing page remains specific to Legwork Lab. Other published courses receive generic data-driven pages; separate editorial landing pages are not required for basic sales.
- Publication checks URL format, not actual playback, file existence, licensing, legal approval, mail delivery, or real payment readiness. Do not treat publication as approval to charge customers.

## Independent lesson drafts

New lessons created through Admin Studio use the explicit draft flag and start with `published=0`. The additive SQLite migration defaults existing rows to 1, preserving previous public listings and student access. Legacy admin API callers that omit the draft flag retain their previous behavior.

Save the details, then choose Publish Lesson and confirm. The server validates the saved price, duration, YouTube URL and cover URL; these are format checks, not confirmation of licensing or playback. In a draft course this action approves a lesson for later course publication; an approved lesson in a published course becomes visible immediately. Unapproved lessons are excluded from public catalog responses, student syllabus, progress and certificate requirements, private materials, homework operations, and new lesson/bundle purchases. Admins can preview and attach materials to draft lessons.

Publication is one-way; already published lessons are not withdrawn. Publishing a new lesson expands the current syllabus and completion requirements for students who have not received a certificate. Existing issued certificates are not revoked; the existing certificate-lock policy remains unchanged. Reversible publication, versioned curricula and post-certificate assignment policies require a separate design.


## Course sales archive

- Course status uses the existing integer `active` column: 0 = draft, 1 = published/on sale, 2 = archived. Existing records are unchanged. Archive Sales and Restore Sales require an explicit administrator confirmation.
- Archiving removes the course, its individual lessons and related bundles from public sales APIs. New purchase requests and admin grants are rejected. Previously purchased full courses and individual/bundle lessons remain in the authenticated account library; playback, study notes, homework, progress and certificates retain their ownership checks. Free previews are no longer available to users without purchased/granted access.
- Pending course, lesson and bundle orders or unresolved provider attempts block archiving. Staff must reconcile these rather than silently cancelling or deleting purchases. Archiving and the pending-order check occur in one transaction. Signed paid callbacks are unchanged.
- Restore Sales reopens the previous offer and eligible active bundles; this does not revalidate media rights or payment configuration. Draft courses still require their ordinary publication checks. New lesson approval is blocked during archival; staff can save drafts. There is no permanent deletion or frozen curriculum snapshot.
- The private account dashboard returns archived lesson metadata only for the current student's entitlements and never includes video URLs. Course cards open the student's next lesson rather than a storefront page.


## Dynamic course pages

Published courses are automatically listed at `/#/courses`, with course-specific pages at `/#/course/<slug>`. Legwork Lab keeps its dedicated page at `/#/course`. Published course editors link directly to their public pages. Each generic page displays its own description, public lesson cover, ordered lesson program, duration, free preview (when available), Independent/Guru prices in USD, and checkout request for the actual course ID. The existing account/payment entitlement system remains authoritative. Draft and archived courses have no public purchase page. Lesson details link to the correct parent course.

Generic pages share existing course styles and EN/ES interface labels; custom course descriptions remain in their stored language. Per-course editorial sections, hero asset management and full server-rendered SEO are not implemented. Dynamic pages use hash routes; they are not added to the sitemap. Header navigation and the home course section now use the same published catalog.


## Dynamic course navigation

The header course dropdown, homepage course cards, course directory, footer and store entry links use the published catalog. Legwork Lab remains the flagship when available; otherwise the first published course is featured. With one course, primary calls to action open that course; with multiple or no courses, they open the course directory. Draft and archived courses are not advertised. Static Wave Lab / Split Lab coming-soon placeholders were removed rather than presenting archived courses as upcoming releases.

The admin publication, archive, restore and course edit actions refresh public catalog state and update navigation immediately in that browser. Other open sessions receive the new catalog on page reload; this is not a live push subscription. Menu controls use explicit click/keyboard state, and scrollable lists accommodate multiple courses on desktop and mobile.

## Bulk lesson editing

Admin Studio supports selecting up to 50 visible lessons, including across course groups. Filters deselect hidden rows; blank input fields leave saved data unchanged, while a price of 0 is an explicit price update. Editable batch fields are category, type, level, equipment, teacher, focus, tags and integer USD-cent price. Titles, ordering, media, free status, course ownership and student entitlements are excluded. A confirmation precedes the operation; unsaved individual edits should be saved first.

The protected bulk endpoint validates the entire selection and allowlisted changes, then performs metadata updates and optional draft publication in one database transaction. If any selected draft is incomplete or belongs to an archived course, none of the requested changes are saved. Existing approved lessons are not unpublished. Previously created order amounts are not rewritten. Changes and the selected count appear in the privileged activity audit (without raw request contents).

After a successful edit the public catalog and admin editor refresh, preserving the search and status filter but clearing selection. Publication checks saved media URL format only, not availability or rights. Integration and browser regression tests cover authorization, invalid input, all-or-nothing behavior, filtered selection, and zero-price edits.

## Account lifecycle hardening

Registration and recovery use the same email format checks; registration rejects non-string input and oversize names rather than truncating them. New user and initial verification token/outbox records are created in one database transaction when delivery is available. Locally suppressed mail does not invalidate an existing usable recovery link. The authenticated resend endpoint reports an unavailable address without disclosing suppression details to anonymous callers. Forgot-password continues to give a generic response for valid addresses.

Changing a password invalidates all sessions and outstanding password-reset tokens; existing email verification links remain usable. Resetting through a valid recovery token revokes all sessions and unused tokens. Profile changes preserve omitted optional fields and return normalized data. The browser clears private state on logout, credential changes or an expired session; stale account responses are ignored. The password-change form requires confirmation.

Account closure remains a password-confirmed, manually reviewed request, not automatic erasure: purchase records and course access are retained pending the school's approved retention/closure policy. Added an account lifecycle integration test using the local test outbox. Actual email delivery and production account flows remain release checks.

## Purchase and payment safety

New hosted invoices and resumed payments reject overlapping purchases (course/tier, individual lesson, bundle component or identical mentorship request), including related attempts awaiting payment or manual reconciliation. Manual order approval also checks overlapping active provider attempts. If a previously declined attempt is subsequently verified as paid, its order can be granted once and conflicting pending attempts are held for review. A subsequent callback on an already approved order is acknowledged and flagged for reconciliation instead of granting the same order twice.

Bundle contents are immutable once a pending or approved order exists; administrators can create a new bundle version. Free lessons count as already available when assessing whether a bundle unlocks anything new. Unknown order plans and invalid item identifiers are rejected. Existing quoted amounts remain unchanged. Zero-price requests continue to require the existing manual workflow; no new automatic free grant or Guru upgrade discount was introduced.

Payment history includes associated order IDs; the account disables repeated checkout for orders with pending/review-required attempts, hides expired resume actions, and refreshes after the user declines the hosted-payment handoff. Related-order conflicts are enforced by the server. Reconciliation requires staff review and provider records; no automatic refund, release of reconciliation holds or real provider transaction was introduced. Regression scenarios are in `test/payment-conflicts.test.js`; execution against SQLite and WayForPay sandbox/live configuration remains outstanding.

## Daily student workspace

The learning dashboard prioritizes unfinished enrolled and individually purchased lessons, then free previews. Completed libraries show a revisit action instead of an incorrect continue label. Lessons are grouped by course in saved syllabus order. The My Lessons tab filters locally by course, completion, purchases and previews, without fetching the account APIs again. The dashboard highlights completed Guru lessons that still need homework, recent instructor feedback with approval status, and issued non-revoked certificates. Existing payment, profile, privacy and admin tools remain available. No video-position tracking or unread-feedback status is implied. Browser and full API integration checks remain necessary.

## Performance pass

Account routes request only the data used by the selected tab: overview 7 requests, lessons 1, reviews 2, achievements 2, profile 2; Admin Studio no longer requests unrelated student dashboard endpoints. These counts exclude initial public bootstrap and admin-specific requests. Loading skeletons respect reduced motion, and failed student tab loads retain navigation and offer retry. Local library filters still make no network requests. Initial public bootstrap requests 6 rather than 8 endpoints, deferring mentorship offers and registration configuration. Study and editorial editor modules load on demand.

The Google Fonts imports are consolidated in one stylesheet link with early connection hints; existing families are retained. Actual first-screen hero imagery is prioritized; gallery and class card images remain lazy. Successfully assigned WebP media can be cached in the browser for up to five minutes; unassigned images, errors, health and API responses remain uncached by the Worker. No paid image service, shared CDN cache or change to private material access was introduced. Six database indexes support common catalog and payment queries. The learning API resolves the entire syllabus with at most four queries, and payment history fetches related order IDs in a single bounded query. Six mocked learning authorization/query-count scenarios passed; the new browser regression spec is not executed. Real Lighthouse/field metrics, full integration testing and production deployment remain unverified.

## Mobile layout pass

A final responsive stylesheet adjusts header navigation, course dropdown, public landing pages, shop cards and search, purchase controls, student and admin forms, library and study controls down to 320px. Existing desktop styles remain in place. Mobile fields use 16px text to reduce focus zoom on iOS, controls have larger touch targets, and drawers account for dynamic viewport height and safe areas. The cart and mobile filter drawer isolate background interaction, prevent background scrolling, trap keyboard focus, and release the background on dismissal/navigation. Filter state is cleared when switching to desktop; the classroom curriculum exposes expanded state and supports keyboard dismissal. Added Playwright coverage for public pages at 320, 390 and 768px and modal interactions. Source syntax and stylesheet attachment were checked; actual browser/device layout and deployment are not verified.


## Owner self-service tools (December 6)
Student directory searches all student accounts in pages of 25 and opens a bounded detail view of courses/progress, individual access, recent orders, certificates and session count. Staff-only revision-checked notes and existing manual course grants are available. No automatic deletion or entitlement revocation. Notes must contain only necessary school information and be included in the approved retention/access policy.
Business analytics reports student counts, activity, approved order value and confirmed online payment amounts separately. The approved order value is NOT net cash revenue. Orders are grouped by creation date; online payments by latest status-update date. No invented conversion metrics or accounting statements.
Promo codes support fixed USD-per-eligible-item or percentage discounts, product-kind scopes, expiry and total/per-account usage limits. Codes start disabled. One code per course purchase or shop bag; the server quotes and revalidates the exact amount in the same transaction that reserves pending orders. Pending and approved reservations count toward limits; fully cancelled reservations release automatically. Existing orders keep their price even if the code is later disabled or expires. At least one cent per discounted item remains; no automatic free grants, mentorship discounts, stacking, 3+1, points, referrals or campaign email sends. Owner must explicitly activate an approved code. No code is seeded or activated.

The FAQ and policy editor adds revision-checked bilingual FAQ overrides for Home, Legwork Lab, Shop and Mentorship, plus privacy, purchase terms and refund policy documents. Drafts are private, publication is explicit; the existing public content or approved external legal link is used until an override is published. Plain-text validation and escaped rendering prevent arbitrary markup. No legal language has been invented or prepublished. Staff can grant an existing Independent student Guru access explicitly without downgrading existing Guru entitlements.

## Owner offer builder and payment review
A fixed 3+1 package can be created by choosing exactly four published, non-free classes with positive prices. The server calculates the current catalog total minus the cheapest class, rejects stale price confirmation and saves a hidden bundle. The existing bundle editor controls publication. This deliberately does not implement automatic arbitrary-cart promotions: a single bundle avoids partial-cancellation abuse and keeps the existing order and access workflow. Promo codes can be generated locally with random bytes and remain disabled until activated. Payment review cases are separate internal tasks for refund requests, disputes and discrepancies, with searchable-by-status paginated lists, revision-checked notes and explicit closure. They never charge, refund, alter the financial ledger or revoke purchased access. Provider-side reconciliation remains necessary.

## Referral program
Disabled initially. The owner configures percentage (1–50%), minimum first approved order value and reward expiry; existing invitations snapshot terms when a new account registers with a valid referral code. A student may generate a random invitation link after email verification. No reward for registration alone; the first approved school product order must meet the threshold and have no pending or review-required provider attempt. A staff member verifies actual settlement and confirms eligibility before a single-use, account-bound percentage promo is generated in a transaction. No cash, automatic payout, retroactive attribution, or generalized points balance. Disable the program to stop new invitations; previously earned codes keep their terms. Refunds or abuse after reward issuance require manual review and code disablement. Defaults are inactive proposals, not agreed commercial terms.

## Prospective Guru terms and reviewed loyalty points
Guru submission days are configurable per course (zero default; no retroactive shortening). New course order requests snapshot the current policy; expiry starts only when access is granted. Existing Guru access and old pending orders stay unlimited. The student sees the period before purchase and the deadline in the lesson. After expiry, new/changed nonempty homework links and new private uploads are rejected; existing videos, homework, reviews, and certificate paths are not revoked. Existing submissions can still be reviewed, and students may delete their private attachments. Staff can extend a time-limited enrollment. Days are fixed 24-hour intervals, not calendar months. No automatic capacity limit yet.
Loyalty points use a staff-reviewed append-only ledger. Approved purchase and approved homework sources award at most once; adjustments require explicit reason. Staff can convert points to a private one-use percentage promo in a transaction, with balance validation and no cash value. No automatic rate, automatic refund clawback, or redemption promise. Points and terms are included in personal data export. Existing balances start at zero; no rewards or new Guru limits are activated automatically.

## Newsletter campaigns
Admin drafts and plain-text preview; chosen EN or ES content is sent to the entire consented newsletter audience (no per-language segmentation yet). Existing free-class or book-only signups do not qualify. The owner must confirm the exact saved revision and current recipient count; one campaign queues once and is initially bounded to 100 eligible recipients. Disabled mail blocks queueing. Suppression and consent are checked at queue and again immediately before dispatch. Each recipient gets a unique unsubscribe token bound to the specific consent record; resubscribing invalidates old campaign tokens. The usual encrypted outbox tracks pending, provider-accepted, failed and cancelled messages. Provider acceptance is not proof of delivery. No campaigns are seeded or sent by this change. Production sender configuration, actual consent validity, applicable marketing rules and controlled delivery tests remain launch prerequisites.

## Delegated staff workspace
The owner may grant an already email-verified student account one course-specific Mentor or Editor assignment, confirmed with the owner password. Assignment changes revoke target sessions. Staff keep ordinary student authorization and never become administrators. Their separate workspace requires TOTP MFA; sign-in uses the existing authenticator/recovery flow. Mentors see submitted homework for the assigned course, may add initial feedback to externally linked work, and cannot approve homework, access private attachments, modify existing feedback, or issue certificates. Editors may change title and duration of unpublished lessons only, with a stale-write check. Neither role can access pricing, purchases, backups, owner settings, full content, or publishing. Revocation is immediate; existing MFA continues protecting the account. No staff accounts or assignments are created automatically. This is a deliberately limited first delegation model, not a general permissions editor.

Staff write actions and assignment changes enter the existing security audit log (no feedback bodies, passwords or MFA secrets recorded). A revoked staff member retains login MFA and can manage their own authenticator in the workspace tab; disabling it revokes sessions. Active staff must enable it again before delegated work. No staff can manage other accounts' authenticators.

## Existing-function reliability pass
Admin overview totals now count all records, independent of bounded recent lists. The section finder jumps without discarding form data. School tool forms suppress repeated concurrent submissions, retain their original mount and explicitly map to their navigation group. Promo lookup is paginated and searchable; status and private-account scope are visible. All outbox messages recheck suppression immediately before dispatch. Staff feedback requires the exact current homework link to prevent stale reviews. No commercial configuration or live student records are modified by these changes.

## Focused Admin Studio navigation
The owner lands on Overview and can switch between Courses & classes, Students & feedback, Orders & business, Website & media, and System & security. The selected section is remembered per account in the current browser session. All tools remains an explicit overview of all sections. Switching sections preserves mounted forms, files and filters; the global tool finder opens the corresponding group before moving focus. Existing data refresh after a save may still rebuild the workspace; true lazy loading and individual tool routes are deferred. Dashboard quick actions navigate to the relevant section. No backend authorization or commercial data is changed.

## Global owner search
Admin-only, bounded search across students, courses, classes and order records. Search uses parameterized SQL, returns no credentials or private lesson videos, and supports exact IDs and partial text. Search opens mounted course or lesson editors and student profiles without destroying other forms. Order hits open the associated student profile (not a standalone order editor). Search runs only on explicit submission, with stale-response protection. No public endpoints or payment permissions changed.

## Creation draft recovery
New course and lesson forms automatically save allowlisted basic metadata in per-owner session storage. Drafts survive reloads in the same tab, and are removed after successful creation, explicit discard, or account logout. Private video/cover URLs, file contents, credentials and student records are excluded. Other editors remain mounted across section changes but are not yet recoverable across reloads. Drafts are local only, not cross-device or server-side.

## Owner attention center
A private live aggregate of purchase requests, homework review and approval queues, paid mentorship, payment reconciliation, open cases, privacy requests and failed email deliveries. Counts are from complete database queues rather than the bounded overview. Only the owner can fetch them; no identities, private links or automatic commercial actions. An explicit refresh rechecks all counts and a failed request does not display an all-clear. Clicking an item opens the relevant tool. These are current workload indicators, not an event history or read/unread notification service; no background push/email alerts are sent.

## Editor safeguards and prioritized admin loading
Existing course/lesson editors detect changed fields and selected files; new lesson creation warns for video/cover links and attachments excluded from session drafts. The UI indicates unsaved edits, asks before leaving or rebuilding the workspace, and uses the browser's unload warning. A canceled refresh retains the old forms and displays a stale-data warning. Successful saves mark the submitted snapshot clean; existing course/lesson writes reject concurrent duplicate submissions. This is not server-side optimistic locking or autosave of existing editors. Other tool forms are not covered by this guard. Admin loading remains sequential to prevent concurrent DOM insertion; the current section is prioritized at every panel boundary, and rebuilds are serialized per mount. Remaining panels still load afterward, so this is not full lazy loading.

## Publication review and catalog history
Single-course and single-lesson publication buttons now fetch saved metadata and checks from an admin-only endpoint, show prices, visibility, counts and missing materials, and require a separate confirmation. Unsaved editor fields block the preview. A keyed revision prevents publication after reviewed saved data changes; existing API clients that omit the revision retain their existing explicit-confirmation contract. The current legacy URL validation rules are unchanged; valid URL format is not playback verification. Catalog history filters successful course/lesson actions from the existing retained security log, including newly distinguished creation, publication, archive, restore and reorder actions. It shows current titles, not historical field snapshots, and does not support restoration. Bulk publication keeps its original workflow.


## Pause individual lesson sales

A published paid lesson has an independent sale flag. Admin Studio can pause and restore standalone sales and affected bundles. New individual orders, checkout batches, promo quotes, recommendations, and pending-order eligibility checks respect the flag. Course purchases, published curriculum, study access, existing enrollments, certificate requirements, and approved orders are unchanged. Bundles are automatically listed again only when every component is eligible.

The operation is reversible and requires explicit administrator confirmation. Pending individual or related bundle orders and unresolved provider attempts must be reconciled before sales can be paused. Free previews are managed separately. The migration defaults every existing lesson to available for sale and preserves all existing data. Changes appear in the catalog activity history.

The isolated SQLite regression test checks confirmation, draft/free rejection, pending orders, provider review, restoration, and preservation of purchased access. Full integration, browser, and staging verification remain necessary.
