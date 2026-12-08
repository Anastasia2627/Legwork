# LEGWORK Mobile QA Report — implementation batch 1

## Scope and evidence
Inspected current main: design tokens, existing responsive rules, public page/header styles, account, study and Studio markup/styles, cart/filter and authorization code, current Playwright fixtures. No production credentials used. No local checkout or browser run available in this session (container cannot reach GitHub); GitHub connector used for source edits. Tests added but NOT executed here.

## Findings and changes
| Area | Source-level finding | Change | Verification |
|---|---|---|---|
| Header | compact rules shrink controls and wrap logo | safe-area-aware header, icon account, touch targets | pending browser |
| Cart/filter | narrow desktop-like drawer, competing spacing | full-width mobile overlay, sticky close, safe-area padding | pending |
| Forms | workspace overrides can reduce input text | 16px mobile fields and scroll margin, optional MFA disclosure | pending |
| Auth | configuration message exposes internal details | map known 503 message to generic user-facing error; underlying deployment unchanged | pending |
| Catalog | compact card action stacked unnecessarily | compact horizontal controls, adaptive checkout grid | pending |
| Student | bottom nav/toast conflict and tiny heat map targets | spacing, toast offset, local heat-map scrolling, medal layout | pending |
| Study | wide titles, tabs and short-screen controls | compact headings, local overflow, landscape adjustments | pending |
| Studio | horizontal navigation and review queue split | mobile menu, sequential review, local table scroll, compact form and drawer | pending |

## Automated tests
Extended public route viewport matrix (320–1440px), short screen and landscape, OTP disclosure, cart dimensions and focus return. Existing role-specific and network tests retained. CI run results need read-back. No screenshots, browser execution, real-device testing, performance measurements, WCAG certification or production rollout asserted.

## Remaining
- Run all browser tests including authenticated student and admin fixtures; adapt existing navigation tests to explicit mobile disclosure where necessary.
- Verify actual 320/360/375/390/393/412/430/480/768/820/1024/1280/1440 sizes, WebKit and Chromium, real iOS Safari/Android/Instagram WebView, keyboard/rotation, slow/offline and role matrix.
- Finish course editing sequential navigation, media player fullscreen, contextual back, overlay history, file upload and payment return, detailed localization and accessibility checks, performance profiling. Verify production secrets issue separately with authorized deployment access; generic error does not restore service.
- No real payments, emails, or production account creation used. No changes to business logic, prices, access or home composition intended.

## Follow-up batch
Course editing now opens the structure first at mobile width, with a separate editor and Back to content control. Existing leave guard is reused; list scroll/focus restored. Owner Settings routes into Studio instead of the learner profile. Settings selection awaits confirmation before closing mobile navigation. Added a dedicated Studio mobile-menu fixture. Automated results remain pending; real-device and performance testing remain outstanding.

## Mobile follow-up — browser QA and viewport behavior
The previous commit 17e0b1e9 passed quality checks, Docker Smoke, node syntax and npm tests. The full browser job was still executing; its live logs were not available (GitHub log endpoint returned 404). A dedicated mobile QA workflow now runs isolated Chromium (Pixel 7) and WebKit (iPhone 13) emulation in separate jobs and saves screenshots/traces. Real iOS/Android/Instagram WebView and actual on-screen keyboard remain unverified. The keyboard-sized viewport test simulates geometry only. Implemented actual visual viewport detection to avoid moving fixed student navigation into the page on focus; corrected cart scroll restoration to use #cartBody; curriculum opens before content with a visible close action. Expanded matrix to all requested dimensions. Adjusted stale owner login fixture to expect direct Admin Studio. No live payments or changes to pricing, entitlements or credentials. New CI evidence is pending.

## Regression read-back
The d69a6fa7 browser and mobile workflows failed before running any scenario: duplicate title for the two 375px viewports. The follow-up uses width × height in titles and adds 1920×1080. Unit tests and Docker smoke on d69a6fa7 passed. This does not establish browser correctness; fresh results are required.
