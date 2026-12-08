# Product simplification audit — 8 December 2026

## Implemented
- One public header with Home, Courses, Video lessons and Mentorship. The existing shared student and owner variants remain.
- Single published course: navigation and legacy directory hash enter that course directly. Multiple or zero courses: the dynamic directory remains.
- Homepage: retained the original story, approved photos and video, reviews, legal links and book waitlist; removed duplicate course headings, free-lesson email gate and final repeated CTA; future course logos are grouped in one compact block.
- Course: identity-led hero; outcomes, one accordion, free lesson, plans, reviews and FAQ; no sticky purchase strip, carousel/list/grid chooser, equipment legend, duplicate plan CTA or redundant certificate section. The certificate conditions remain in the Guru plan.
- Curriculum: 6 Prestart and 17 main lessons are specified in the supplied original materials, plus a free copy of lesson 8. Existing explicit groups take priority. Author-supplied public main titles are recognized for unclassified legacy rows; warm-up/preparation is a display fallback only. Existing ordering, IDs, titles, prices and entitlement are unchanged. The demo copy is omitted from the syllabus when the paid original exists. Private video URLs and lesson bodies are never embedded in the public accordion.
- Shop: one filter panel plus direct category links; removed duplicate practice finder and unused shelf templates. Product routes, checkout and cart remain.
- Student: homework in primary navigation; purchases accessible from profile; direct account tab links, achievements, certificates and mentorship retained. No reactivation of paused experimental features.
- Studio: bulk editing behind a disclosure; USD values converted to existing integer cents only on submit; saved course slug is hidden so direct links stay stable; settings header no longer uses a path.
- Existing authorization, payment, privacy, security, legal and database mechanisms remain unchanged.

## Verification required
- Reconcile all six Prestart rows and the 17 original lessons against the actual live catalog, not the seed placeholders. The source does not name all six Prestart rows. No destructive data changes.
- Check the authorized free demo from a fresh account, original paid lesson entitlement and all media playback.
- Browser verification at 320, 360, 375, 390, 412, 430, 768 and desktop, all three languages. Capture screenshots. Check shop filters, account routes, course creation, edits and all Studio overlays.
- Further global Studio review: unify the quick and legacy lesson creation workflows, consolidate advanced settings without deleting security controls, review all contextual menus, and remove CSS only when dependency checks establish it is unused.
- No commercial term changes or new modules.
