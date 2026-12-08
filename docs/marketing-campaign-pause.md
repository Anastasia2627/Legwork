# Marketing campaign pause (Studio stage 9)

Default: MARKETING_CAMPAIGNS_ENABLED is off unless explicitly set to the string true in the server or Worker environment. Do not enable without owner approval.

- Campaign queue requests are rejected while paused. Direct notification enqueue, dispatch, retries, and Cloudflare alarm scheduling exclude newsletter events while paused.
- Existing pending records, encrypted payloads, attempts, campaign drafts and recipient/consent history remain unchanged. Transactional messages, consent confirmations and unsubscribe links remain available.
- Before a future approved resume, review pending campaigns, audience, provider, consent and age of content; do not enable the flag until that review is complete. Dispatch still checks the current consent hash and suppression list. Existing already-accepted provider deliveries cannot be recalled.
- No automatic loyalty coefficients, expiry or invitation-send tracking were introduced. Waitlist conversion/notification metrics are not inferred from registration or mail acceptance. Bundle and referral revenue labels refer to USD order snapshots linked to approved online transactions, not UAH settlement.
