# LEGWORK — UX/UI roadmap

Last updated: 2026-12-07. This is the single operational backlog for the research list of 150 ideas. Work in ascending order within a phase, with dependencies and release gates taking precedence. No teacher content, ongoing moderation, new paid service, or owner action is required for the approved core scope. Do not invent lesson content, outcomes, reviews, ratings or discounts. Keep the established white/black/red editorial identity and EN/ES UI.

## Status and release rules

- [x] = implemented in main; **not** a claim of production deployment or end-to-end verification.
- [ ] = not done. `BLOCKED` = requires a separate technical/terms/privacy decision; `DEFERRED` = outside the approved no-owner-work scope.
- Each task must include acceptance criteria, responsive EN/ES behavior, keyboard and touch support, empty/error/loading states as applicable, and tests. No extra permission requests for ordinary work inside this scope.
- Prefer one coherent, small batch per commit; run unit, browser, security and production smoke checks. Do not repeatedly cancel the full suite by stacking unchecked commits. Fix regressions before starting another batch. Record commit and workflow links; production verification is independent of CI.
- Do not weaken authorization, payment reconciliation, MFA, playback leases, CSP or privacy for cosmetic features. Local preferences are not evidence of skill, payment, completion or eligibility for certificates. Do not collect camera/video/voice data or personal analytics without privacy design.
- Device-local data must be account-separated, bounded, safely parsed and explicitly labelled; private text must never go to the instructor or logs. Add sync only with account-scoped authorization, deletion/export and migration tests.
- Reference research: original idea IDs in the discussion map to the groups below. Inspiration: STEEZY, Coursera, edX, LinkedIn Learning, Skillshare, MasterClass, Duolingo, Khan Academy, Peloton, Onform, Yousician; Baymard e-learning UX research, NN/g usability heuristics, motor learning and distributed practice. These are design hypotheses, not proven Legwork outcomes.

## Phase 0 — foundations (existing, keep regression tests)

- [x] F00 Mobile hit areas, cart input/focus preservation, non-blocking toast, network errors, duplicate form submission protection. Acceptance: 320–1280 px; keyboard and touch; no unexpected re-render. Commit d1bfa2fa61dc8cb938f536ad66508770ee9c16b1 (Verify and Docker passed).
- [x] F01 In-place lesson completion and actual course progress; no video restart on ordinary progress update. Same commit.
- [x] F02 Catalog filters for focus, duration, equipment and level, live search, sorting; verify existing rather than rebuild (68–70, 111).
- [x] F03 Existing purchase requests, safe payment states, saved cart after login, Self/Guru plans, owned lesson library and certificate requirements (72, 83, 84, 43: partial; improve presentation below).

## Phase 1 — personal practice, zero new owner work

- [x] P01 Saved lessons, public recently viewed, recently opened authorized lessons, repeat queue and personal library filters (45, 49, 58, 63, 75, 76). Commit 07ac5c5d71789adbe996e96f89dd42e89da89115. Device-local, account-separated.
- [x] P02 Collapsible practice toolkit: 3s preparation, 30–180s timer, pause/resume/reset, manual reps, personal notes (23, 26, 29, 50). Commit a1502225f12af959fd824a4329797b502545da3e. Manual inputs, no verified claims.
- [x] P03 Three-option self-assessment, clear selection, difficulty filter, update saved shelf in place (44, 49, 104). Acceptance: survives reload, isolated by account, does not change completion, updates all visible save buttons without loss of focus. Commit fe12b3d62ee7c1100898b05d9535239dcd8a32b4; quality/Docker/availability passed, Verify 47702191602 passed.
- [x] P04 Practice mode: large controls, no distractions, optional screen wake lock when supported; no overlays or altered YouTube controls (15, 21, 34, 35). Acceptance: user explicitly enables, release on exit/background, keyboard alternative. Implemented in P04 commit; wake lock is optional, unsupported/denied browsers show an explanation, no automatic reacquire, no video player changes.
- [x] P05 Personal notes autosave with clear saved/error/unsaved state, bounded data and no teacher sharing (106). Acceptance: recover draft after reload, no false saved indicator, explicit clear. Debounced autosave, flush on blur/pagehide/background/route cleanup, explicit manual retry and clear/undo; no writes when untouched. Storage errors are visible.
- [x] P06 Personal daily practice plan from accessible lessons, time budget, repeat queue, user-selected goals (36, 52–55, 57, 61–64). Acceptance: explain selection, no unsupported technique ranking; empty library directs to free/owned lessons. Local preferences (10/20/40/60 min; continue, review, balanced). At most three authorized classes, listed duration within budget; longer/unknown duration clearly separate. No new server writes.
- [x] P07 Activity calendar and weekly recap, separate opened/completed/manual practice, no mandatory streak or inflated minutes (40–42, 47, 56). Acceptance: local timezone, no invented history, no shame copy. Implemented 28-day device-local calendar, rolling seven-day unique opened/marked-complete classes and finished manual timers (not minutes); bounded per-account records, no server changes or historical backfill.
- [x] P08 Personal collections and training calendar (59, 147). Acceptance: rename/delete, local isolation, accessible lessons only for practice. Collections and dated plans up to 90 days ahead; private device-local storage, no completion changes.
- [x] P09 Optional rhythm aid/metronome and eight-count (24, 25); explicit start, 40–180 BPM, independent visual count, opt-in sound with volume control, stop on collapse/background/navigation. No claims about soundtrack BPM. Candidate pending verification.
- [x] P10 Review progress map based on real completion and clearly labelled self-assessment (37–39, 45, 46, 48). Group accessible classes by course; filter all, unfinished, completed or review; separate account completion and device-local reflection. Candidate pending verification and merge. No inferred skill percentage.

## Phase 2 — video experience (dependency gate)

- [ ] V01 BLOCKED pending technical review: YouTube official IFrame Player API feasibility, CSP and commercial-policy compatibility, no third-party script trust changes without review. Preserve current lease lifecycle, entitlement and standard player UI; do not use undocumented postMessage or scrape iframe.
- [ ] V02 Actual current position/duration and remaining time, accessible external read-only progress indicator (1, 14). Requires V01. No pretend time estimate, no player overlay. Browser test against mock and real provider.
- [ ] V03 Explicit resume position per clip, progress on lesson card based on known clips, separate watched vs completed; no video IDs in local storage, avoid stale clip mappings (3–5). Requires V02 and identity/version design. No treating seek position as watched.
- [ ] V04 Speed controls, previous 5/10 seconds, keyboard shortcuts, opt-in settings persistence (7, 8, 17, 117). Respect provider-supported rates and controls, do not hijack text inputs.
- [ ] V05 Repeat A–B, bookmarks/timestamped notes and personal difficult moments (6, 11, 12, 20). Requires V02/V04, explicit user start/stop, no persistence of provider URLs.
- [ ] V06 Section-level progress based on existing structured lesson clips, not invented chapter timestamps (2, 28, 79). Requires V02; real metadata only.
- [ ] V07 Suggest next available clip after completion (19). No autoplay without consent, no auto-completion.
- [ ] V08 DEFERRED: interactive transcript, practice-only edits, multiple angles, mirrored/pokeframe playback, mini-player, voice playback control (9, 10, 13, 16, 18, 27, 32, 148). Content/provider/accessibility/permission constraints; no teacher work unless separately approved.

## Phase 3 — catalog and purchase UX

- [x] C01 Added-to-bag state, owned/free badge when server confirms, consistent action across duplicate cards, undo removal without creating order (74, 105). Acceptance: no duplicates; no client-only ownership; promo preserved. Integrated and verified in 1ed1727621c3f0dc9a63751ea01592e2eff2eb52.
- [x] C02 Restore search/scroll after returning from lesson detail; stable filter state, mobile results count (108, 111, 113). Acceptance: back/forward and refresh, no jump when changing focus. Catalog navigation and reload browser coverage passed in 14b2f993a61b535e56dd467100749460fd133405.
- [ ] C03 Card metadata and clear purchase information; free, price, level, duration, equipment; accurate plan comparison (65–72, 82). Use existing metadata/approved teaser only, no invented outcome.
- [x] C04 Bundle suggestion and savings based on current server prices, exclude overlaps and owned items (73). No auto-add, no fake discount. Current catalog comparison and overlap/ownership exclusions verified in 86576a9eafb4a65dec2b46654517fb13b5004280 (Verify, quality and Docker passed).
- [ ] C05 Quick preview using available public teaser, no extra video request (65–67, 112). Keep normal detail link, native player, keyboard/mobile fallback.
- [ ] C06 Course finder and time/skill filters using existing published metadata, no unsupported results (68–70, 81, 64).
- [ ] C07 Clear order timeline and next step after confirmed payment, link to first accessible lesson (84, 85). Server status only; manual request is not payment.
- [ ] C08 Free introduction path from existing free lessons, no extra content (80).
- [ ] C09 Mobile sticky purchase action if it does not obscure content; bottom action panels, undo, reduced-motion microinteractions (101, 103, 109, 110, 114, 119, 120).
- [ ] C10 DEFERRED: new testimonials, level-tagged reviews, student gallery or previews that do not already exist (65, 66, 77, 78). No fake content or teacher work.

## Phase 4 — student account and polish

- [ ] A01 Meaningful certificate requirements checklist from server (43), not a cosmetic score.
- [ ] A02 Skeleton/empty/error states, inline feedback, clear current section and retained state (102, 107, 113, 115, 119).
- [ ] A03 Accessible subtle completion and bag animations, honor reduced motion (101, 114). No required animation delays.
- [ ] A04 Upload progress for existing private files (118). Preserve limits, role checks, error/retry and progress semantics.
- [ ] A05 Study theme option only if every contrast/state tested (116); do not redesign public site.
- [ ] A06 PWA install and offline shell only, not cached private lessons or account data (146). Security review, no stale auth.
- [ ] A07 Optional user-controlled reminders (60): browser/local first; no marketing enrollment, no owner work.
- [ ] A08 Personal achievement/share cards and yearly recap using actual data (143–145, 150), opt-in and no private data by default.

## Phase 5 — existing mentorship workflow and owner dashboard

- [ ] M01 Better status of existing feedback, deadline only from approved package, clear student history (95, 96, 98). No new teacher workflow.
- [ ] M02 Optional student self-description in existing form only if already supported by schema (97); no required extra action.
- [ ] M03 DEFERRED: timestamped teacher annotations, drawing, audio/video reply, attempt review, criteria, clarification, public gallery, assigned recommendations (86–94, 99, 100). Adds teacher work/moderation/storage.
- [ ] O01 Aggregate existing progress/order stats, free-to-paid funnel and course completion (123, 125–127, 130, 133, 134). Verify event semantics and actual data; no invented metrics.
- [ ] O02 DEFERRED until privacy + V02: watch heatmap, exits, difficult movement aggregation, search queries, wishlist, segmentation and retention (121, 122, 124, 128, 129, 131, 132). Minimize collection and retention; opt-in where required.

## Explicitly outside the current zero-owner-work scope

- [ ] X01 DEFERRED: camera mirror, recording/split comparison, pose analysis, visual anatomy, AI assistant, skill dictionary/atlas, choreography builder (22, 30, 31, 33, 135–140, 149). Needs separate privacy/hosting/content/accuracy review.
- [ ] X02 DEFERRED: social training, challenges and peer publishing (141, 142); moderation, safety and ongoing workload.
- [ ] X03 DEFERRED: teacher-created milestones, structured new clips, exact segment metadata or content production that does not already exist (2, 10, 13, 27, 79).
- [ ] X04 DEFERRED: cross-device sync of personal practice data; requires backend auth, export/delete, privacy and migration testing, no automatic migration of guest data across accounts.

## Verification log

| Batch | Commit | Evidence |
|---|---|---|
| Motor UX and in-place study progress | d1bfa2fa61dc8cb938f536ad66508770ee9c16b1 | Verify 47700672090, quality 47700672126, Docker 47700672104, availability 47700672130 — success |
| Personal practice lists | 07ac5c5d71789adbe996e96f89dd42e89da89115 | quality 47701608771, Docker 47701608731, availability 47701608774 — success; full Verify superseded |
| Practice toolkit | a1502225f12af959fd824a4329797b502545da3e | quality 47701835069, Docker 47701835013, availability 47701835126 — success; Verify 47701835083 success |
| Self-assessment + saved shelf | fe12b3d62ee7c1100898b05d9535239dcd8a32b4 | quality 47702191594, Docker 47702191666, availability 47702191685, Verify 47702191602 — success |
| Focused practice mode | 632d58ea012eec91bdb577fada5be18e9a2d4cf4 | Verify 47702522123, Docker 47702522040, main Verify 47703025252 — success |
| Notes autosave | 4ba6a3598389d794f5b3a4174d7c6c1c5639d762 | Docker 47702727638, Verify 47702727586 — success |
| Daily practice plan | 62bd9902a47b1c2f8219646d3d154fdf729cbae7 | Verify 47702988688, Docker 47702988585 — success |
| P01–P06 consolidation | 05610eb85a6692034cb272939628d4255435000e + 1af52dc85f98f92b816cc9353c95577a2635b88e | quality 47703740615, Docker 47703740571 — success; Verify 47703740629 success |
| Notes failure recovery | a4bd8d19f73a084c61f63592ad55943531dcb7d9 | Verify 47704210856, availability 47704210831, Docker 47704210791, quality 47704210787 — success |
| Study navigation and shelf controls audit | 87d7d7c0dd73784da7247a22599a5e6418e0922a | Verify 47705384445, Docker 47705384556, quality 47705384458, availability 47705384433 — success |
| Progress and homework action separation | b549e617b67c6a69d3e4ff84e953541bc763ef73 | Docker 47706884847 and availability 47706884764 passed; Verify 47706884878 failed on old toast assertion; quality 47706884857 failed on admin login fixture (401) |
| Final audit test corrections | 06e1a4371aad5e83e6755b1bea10d7fa94ec6098 | Verify 47707571833, Docker 47707571770, quality 47707571644 — success |
| P07 practice activity | 450c3500eee803b6e98248bd352e61209b87ea3d | Verify 47708544479, quality 47708544488, Docker 47708544464, availability 47708544457 — success |
| P08 collections and training calendar | bfc100aad7b653fd08517fd317fca2b495abb206 | branch Verify 47761744210 and Docker 47761744223 — success; combined main CI pending |

## Next action

P01–P06 final audit green, including homework and security integration. P07 CI green; P08 branch verified and integrated; verify combined main before release. V01 is a parallel research gate, not permission to weaken the policy. Update checkboxes and evidence in this file in the same commit as each completed batch. Keep deferred ideas visible instead of silently dropping them.

### P01–P06 consolidation audit

- Preserve temporary list/plan changes if browser writes fail; show honest persistence feedback, enforce bounded lists without silently discarding old favorites, clear in-memory account references on sign-out. Show all saved/repeat items rather than only the first six; restore empty catalog copy.
- Preserve toolkit and syllabus state across focus-mode exit; timer uses a quiet accessible timer and avoids redundant DOM writes. Notes clarify shared-device visibility; exact text persists until explicit clear.
- Balanced practice selects a fitting new/review pair when possible. Storage failures shown separately; goal focus action uses a real button instead of navigation. No new teacher work or features.

- Follow-up audit: retain failed note edits in the current account's in-memory store during route changes, prevent stale-tab writes using the last known saved value, explicitly allow reverting to the saved version. Drafts do not survive refresh/sign-out when storage is unavailable; the UI warns about this. Pause practice timer on pagehide as well as visibility change.

- Navigation audit: invalidate pending study renders when navigation, account or language changes; ignore late errors; show a loading state instead of stale study content; idempotent cleanup; rebind saved shelf controls without duplicate listeners or IDs. Browser regression covers leaving and returning to the same lesson with a delayed response.

- Progress audit: separate partial completion and homework writes in the authorized endpoint; completion never submits unsaved homework or removes an existing private attachment, and homework submission preserves completion. Return actual persisted fields, reject invalid updates, retain certificate/entitlement/expiry checks. Ignore stale completion messages on navigation. Added regression coverage for attachment preservation and unsaved homework text.

- Final audit gate remains closed until full verification succeeds. Align browser assertion with the intentional homework-specific success message and verify the submitted link after reload. An intermittent audit-test admin login failure occurred in one CI run while the other integration job passed; eliminate the free-port selection race in that test using an OS-assigned listening port and the actual child startup message. Authentication, permissions and password checks remain unchanged.

### P07 activity

- Local calendar dates at noon for date arithmetic; 28 rolling days, seven-day unique lesson counts, manual timer completions only, no time inferred. Undo removes completion markers from retained history. Device-local storage/account separation and bounded data, safe temporary fallback. Browser tests check empty and recorded activity; no new teacher workflow.

### P08 collections and planning

- Collapsible student library collections and overview training plans, current accessible classes only. Bounded per-account local storage (20 collections, 50 classes per collection, 100 dated plans), duplicate prevention, local date validation, visible storage errors. Removing plans or collections does not affect completion. Unavailable classes may be removed but not opened. EN/ES labels, native keyboard/touch controls, unit and browser regression coverage. No backend or owner workflow changes.

### P09 rhythm aid

- Independent, muted-by-default count from 1 to 8. User sets tempo; elapsed-time visual count does not accrue drift from missed interval callbacks. Optional synthesized clicks (accent on beat one), no video/audio analysis or synchronization, no new permissions or server data. Stop on collapse, document hide, navigation and cleanup. Audio unavailable falls back to visual count. Unit and browser tests cover count, explicit start/stop and collapse.

### P10 review map candidate

- Collapsible overview map, grouped by accessible course and existing syllabus order. Completion counts use actual account progress; repeat marks and self-assessments are separate device-local information, not skill scores. Review includes explicit repeat marks and difficult/needs-practice reflections without double-counting. Filtered rows retain the full available-course denominator. No backend writes, new personal tracking or access changes. EN/ES, native controls and keyboard links. Unit and browser regressions; verify after P09 before release.

### C03 / C08 / C09 and A02 existing-flow polish (candidate)

- Paid lesson purchase is the primary action. Confirmed unowned students are not shown a misleading watch button; guests and unknown-access states retain a sign-in/check-access action. Free and owned lessons prioritize watching. Mobile jump focuses the primary action. Missing equipment metadata is explicitly unknown.
- Free lesson login and registration name the selected class and state that no payment is required. Password reset has independent reveal controls, a back-to-login link and clears stale errors on edit. No new entitlements, pricing, payment or email features. Full acceptance remains subject to CI and deployed checks.

- Follow-up to C03/C09: comparison table shows current catalog prices alongside existing features; the pricing introduction explains the common library and Guru difference, and both purchase choices specify their actual plan. The prior branch run (47917136256) failed four old browser assertions expecting the former watch label and focus; updated these to verify the new guest sign-in label and primary purchase focus. Added a comparison regression test. Full verification remains pending.

### Owner requested visual polish (8 December)

- Reduce classroom header height, group practice controls, explain and distinguish during/after practice tools. Keep existing timer, repeat, rhythm and notes behavior. Profile separates personal information, password, sessions and privacy. Admin Studio uses clearer section hierarchy and compact navigation. Replace account View all text visually with a red diagonal arrow, retaining the accessible text. Omit the repeated Svitlana Yurchak byline on lesson cards. Rename only the default seeded admin to Sveta, preserving any custom name. Full browser checks and production deployment still required.

- Admin-only quick draft creation on Classes: native accessible modal, course, title, description, YouTube URL, duration, level, category, type, price in USD, sequence, free option and cover URL. Description is validated and saved atomically as lesson introduction. The existing server authorization and draft publication gate remain in effect; no automatic retry of creation. 

- Ukrainian interface phase 1: EN → ES → UA → EN, `uk` locale persists, primary navigation, catalog, sign-in, account, study tools and basic admin labels translated. Untranslated strings, author-written material, legal documents and email templates keep existing English fallback. Partial localization, with no changes to internal IDs, prices or provider language codes.

### Approved Admin Studio foundation — 8 December

- Main branch: semantic palette and sizing from owner reference, grouped Education/Sales navigation with separate actual tool destinations, active pink state, old school/business URLs retained for lessons/orders. New student table calculates completed / purchased-access published lessons from server data; email verification shown instead of inferred activity or invented invitation states. Right native dialog retains list filters, guards note edits and restores focus. Compact create-lesson dialog has core fields, explicit price/free selection, collapsible optional settings, Cancel and Create lesson; creation remains a draft. Existing contextual editing entry points continue to use authorized APIs. No sample data in production.
- Remaining acceptance: full browser regression suite, visual before/after captures, 390/768/1280/1440 layout, unified all legacy editor controls and drawers, full translation coverage. No invitation UI until real invitation workflow is supported.

### Stage 2 — Premium Business Dashboard

- Replace greeting and Quick actions with Overview, period selector, shared KPI strip, confirmed revenue chart, product ranking, recent order table and independent attention queue. Dashboard uses real `/admin/studio-overview` read-only admin data; inclusive UTC dates, previous equal calendar span. Confirmed UAH online payment amounts only, manual approvals excluded. Product attribution uses the captured USD item share of the confirmed UAH checkout, rounded by product. Orders/average approved order value are USD, not cash receipts. Completion and students are cumulative. New registrations and refund metrics are not exposed because historical registration/refund settlement data are not supported. Preferences are per admin and browser, saved locally; keyboard reordering is supported alongside drag. Recent orders use a read-only drawer. All testing and release remain pending until CI verification.
