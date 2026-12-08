# LEGWORK — production security activation

YouTube remains the video provider. No R2, paid hosting or paid security add-on is required. The school operator continues to paste private unlisted YouTube links into the lesson editor.

## Scope

No CAPTCHA or Turnstile integration is used. Existing authentication and video-access checks remain in place. Focus on protecting private lesson video references.

## Release acceptance

- Confirm all quality, Docker, Verify and mobile QA workflows for the exact release revision; cancelled or queued jobs are not passes.
- With an anonymous browser and an account with no paid access, verify paid playback requests fail and contain no video identifier.
- With an authorized account, verify a normal clip plays, a parallel device cannot obtain a second lease, and the lease is denied after source replacement or removal of access.
- Verify the account profile device actions and password confirmation; trusted labels apply to active sessions only, not permanent device identity.
- Verify the Content protection review signal and trace lookup using a test playback code. No account is automatically banned.
- Audit remaining public/editorial fields and private backup permissions; use dummy video IDs in automated tests. Do not capture real credentials, playback response bodies or private video URLs in logs or traces.

## Known limits

YouTube embeds retain provider links and attribution. The playback reference is beside the video, not burned into the recording. Revoking a site session does not revoke a previously copied YouTube URL. When rotating a leaked link, disable the old video in YouTube Studio. The risk model is a review aid, not proof of abuse.
