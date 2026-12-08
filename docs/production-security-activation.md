# LEGWORK — production security activation

YouTube remains the video provider. No R2, paid hosting or paid security add-on is required. The school operator continues to paste private unlisted YouTube links into the lesson editor.

## Turnstile (optional until configured)

1. In the authorized Cloudflare account, open Turnstile and create a Managed widget for the actual production hostname `legwork-school.vlasiuk-anastasiia15.workers.dev` (and any later official domain).
2. Set BOTH Worker bindings `TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY` on `legwork-school`. Use Worker secrets, not source control or build logs. Use separate staging keys for staging. Do not enable a single key alone: partial configuration intentionally rejects sign-in and registration.
3. Deploy/verify the current main revision. GET `/api/auth/challenge` should return enabled/configured true and only the public sitekey. No secret may appear in the response.
4. Test registration and sign-in on mobile/desktop, incorrect password then retry, and missing/expired challenge token rejection. Confirm existing admin MFA still works. Verify password reset and existing authenticated sessions remain usable. If legitimate logins fail, restore the previous configuration by removing both bindings and investigate. Never use Cloudflare test keys in production.

Official setup: https://developers.cloudflare.com/turnstile/get-started/
Server validation: https://developers.cloudflare.com/turnstile/get-started/server-side-validation/

## Release acceptance

- Confirm all quality, Docker, Verify and mobile QA workflows for the exact release revision; cancelled or queued jobs are not passes.
- With an anonymous browser and an account with no paid access, verify paid playback requests fail and contain no video identifier.
- With an authorized account, verify a normal clip plays, a parallel device cannot obtain a second lease, and the lease is denied after source replacement or removal of access.
- Verify the account profile device actions and password confirmation; trusted labels apply to active sessions only, not permanent device identity.
- Verify the Content protection review signal and trace lookup using a test playback code. No account is automatically banned.
- Audit remaining public/editorial fields and private backup permissions; use dummy video IDs in automated tests. Do not capture real credentials, playback response bodies or private video URLs in logs or traces.

## Known limits

YouTube embeds retain provider links and attribution. The playback reference is beside the video, not burned into the recording. Revoking a site session does not revoke a previously copied YouTube URL. When rotating a leaked link, disable the old video in YouTube Studio. The risk model is a review aid, not proof of abuse.
