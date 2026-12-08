# Product cleanup and asynchronous mentorship (stage 11)

The commercial product scope is recorded courses, recorded individual lessons, bundles and asynchronous review. Staff delegation, loyalty, referrals and newsletter campaigns are intentionally deferred. No data or earned promo codes are removed.

Explicit runtime flags (all false by default): STAFF_DELEGATION_ENABLED, LOYALTY_ENABLED, REFERRALS_ENABLED, MARKETING_CAMPAIGNS_ENABLED. Only literal true enables a server capability. Owner and existing student MFA are retained; staff work is blocked. Old referral links permit normal registration without attribution. Restoring admin UI for deferred modules requires a separate approved change. Do not enable these flags until an approved release.

Mentorship requests use existing Basic/Deep price snapshots. Admin-only draft records are separate from published feedback. Payment verification and reconciliation checks apply to saving and sending; recommendations do not grant access. Existing video links open in a new tab only if HTTPS; no CSP relaxation. The settings modal edits existing price, turnaround and publication fields, not new commercial terms. The original public description remains managed through existing website/editorial tools.

CI should check unauthorized and paused routes, draft privacy and revision conflict, existing payment verification and regression of recorded lessons. Production payment and mail credentials remain unchanged. No test sales are created on production.
