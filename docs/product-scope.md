# LEGWORK product scope (stage 10)

LEGWORK sells recorded courses, individual recorded video lessons (including the Classes catalog), bundles, and asynchronous video-review mentorship. The platform does not provide live classes, appointments, teacher availability, or meeting booking.

The inspected server routes, mentorship commerce module, dependency manifest and database-facing modules did not contain a live lesson or booking implementation. Do not add these features. The former device-local future training planner has been physically removed from the UI, its store actions, planner-specific CSS and obsolete test scenarios. Collection writes preserve existing opaque device-local fields; no local plans are converted into completions. Retrospective learning activity, progress, streaks, review maps and personal collections remain intact.

The inspected code contained no Shopify integration; obsolete references to a proposed external promotion have been removed from current product and launch documentation. Keep internal recorded-lesson sales, checkout, promotions and bundles.

Mentorship remains asynchronous: student material, payment verification, teacher feedback and recommendations. Existing payment and access logic, submission deadlines and historical data are unchanged. No database drops or destructive migrations.

Verification: regression tests assert the planner is absent and old device data survive collection changes. Existing learning and mentorship integration/browser suites remain applicable; release requires successful CI and integration of preceding Studio branches.
