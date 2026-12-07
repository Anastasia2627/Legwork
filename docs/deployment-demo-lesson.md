# Selected free demo: Legwork LaB lesson 8

The separate free demo exposes only the approved main tutorial for **Leg Throw Over the Pole** to signed-in learners; it is not a public teaser clip. Do not copy preparation, homework, closing clips, the private import file, or the paid lesson row. The original and existing Prestart demo remain as they are.

On the deployed **legwork-school** Worker, add the encrypted **Secret** binding `LEGWORK_DEMO_LESSON_8` through the authorized Cloudflare account. Use the privately staged JSON value for the one tutorial (never put it in Git, public assets, logs, or a plaintext variable). This is the expected shape; replace the placeholder before use:

```json
{"schema":"legwork-demo-lesson-v1","stage":"production","course_slug":"legwork-lab","lesson_number":8,"source_title":"Leg Throw Over the Pole","tutorial_url":"APPROVED_HTTPS_YOUTUBE_TUTORIAL_URL"}
```

Boot the worker via `/health`. The operation only inserts one new lesson/content pair; re-boots do not duplicate it. An inactive course, wrong stage, invalid URL, or failed write is rejected without preventing a healthy boot. A same-title existing row is never overwritten or promoted. No other binding is used or modified by this operation.

Verify that the homepage free-class link and course CTA lead to Lesson 8, which asks the guest to sign in, not pay. As a normal learner without a purchase, confirm the demo tutorial plays and a paid lesson is still locked; verify that `/api/lessons` lists both this demo and existing Prestart, without a video source. Remove only `LEGWORK_DEMO_LESSON_8` after verification; this one-time runtime input is no longer needed. The demo remains in the database and removing the binding does not unpublish it.
