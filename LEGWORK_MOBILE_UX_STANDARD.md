# LEGWORK Mobile UX Standard

Based on LEGWORK_DESIGN_SYSTEM.md and the approved Mobile UX brief. The standalone SAAS_DESIGN_KNOWLEDGE_BASE_v1.1.md was not present in the inspected tree; this document does not reconstruct its contents.

## Responsive contract
- Canonical tokens: public/css/tokens.css. Mobile gutter 12–20px, touch target 44px, section gap 24px, nominal header 58px. 44px is a project target, not a WCAG 2.5.8 minimum (24 CSS px with exceptions).
- Use existing component CSS ownership; mobile.css owns shared responsive rules, admin-workspace.css owns Studio-specific adaptations. Mobile public/workspace rules at <=760px; Studio at <=850px; existing 820px catalog breakpoint. At <=380px prioritize legible single-column content. Landscape short screens release nonessential fixed UI.
- DM Sans 14–16px interface, 24–28px workspace headings; retain editorial display type and the approved home layout. Form entry text 16px on phones; visible label and focus. Preserve zoom and native input semantics.
- Safe areas: viewport-fit=cover with env() offsets. Use dvh for overlays, svh for minimum layouts. No blanket document overflow suppression. Local horizontal scrolling for data tables and heat maps.
- Public header: compact logo, menu, language, cart and account. Account bottom navigation stays four labeled destinations; secondary links remain accessible. Study has a dedicated header; keep private playback restrictions.
- Studio: compact disclosure navigation on mobile, desktop sidebar unchanged. Select existing sections with existing leave guards. Review workflows return to queue before selecting another record; no duplicated business logic. Preserve server authorization.
- Mobile cart and filters full width, visible close, existing focus traps. Native dialogs retain keyboard behavior and guards; scroll internally only as needed. Form submit and purchase actions retain meaningful text; local SVG icons for familiar controls.
- Keep actual USD product prices, existing enrollment and Guru certificate rules, secure checkout and request idempotency. No production payment, secret or database changes.
- Performance targets: LCP <=2.5s, INP <=200ms, CLS <=0.1 at p75 when field data available; never claim compliance without measurements. Preserve existing lazy preview/visibility and reduced-motion behavior.
- Validate 320 CSS px reflow, touch and keyboard, EN/ES/UK, portrait/landscape, reduced motion, role-specific fixtures, local overflow and real-device constraints. Emulation is not actual iOS Safari/WebView verification.

## Phone readability refinement (2026-12-13)
- Catalog card titles 16px, metadata 14px, primary controls at least 44px. Use neutral surfaces; remove unnecessary card hover borders on phone layouts.
- At 430px and below, the student video library uses compact horizontal rows rather than small two-column tiles. Keep thumbnails, bookmark actions, status and full titles. Access tabs use a white selected surface on a neutral track; 44px controls. Progress uses a flat divider instead of a nested card.
- Study action and resource tab labels at least 14px. Browser and production verification remain separate from code changes.

## Phone purchase and mentorship refinement
- Present order summary and actual total before payment confirmation in DOM and visual order. Keep terms, price calculation, payment availability and authorization unchanged.
- Phone cart has readable titles, metadata and prices; removal sits beside the price with a 44px hit target. Checkout uses a flat single column, mentorship uses compact package cards and numbered process rows, and the student profile removes its outer decorative card. No paid service or new feature dependency.

## Phone media performance refinement
- When a decorative promotional video has a valid approved image poster, phones render the poster rather than starting a background player. Existing data-saver/reduced-motion behavior remains; user-initiated promotional and authenticated lesson video playback stays intact. Keep video where no poster exists under normal network settings.
- Carousel scroll and resize updates are coalesced by animation frame; unchanged labels and button states are not rewritten. No measured performance gains claimed until browser/device measurements are available.

## Deferred student practice tools
- Daily practice and review map modules are imported only when the student expands Practice tools. The account overview, progress, library and payment data remain independent. Loading, errors and retry are local to the disclosure. Late results are discarded after navigation. Collection module URL is shared with practice storage to avoid evaluating the same source twice.

## Clean Minimal / Premium App — student cabinet (2026-12-13)
- Student mobile navigation is a floating white rounded bar with four destinations. Active destination is dark with icon and readable label, inactive destinations are icons with full accessible names. Minimum tap target 44px; safe-area, keyboard and landscape behavior retained. Public header and Studio navigation remain independent.
- Student overview emphasizes a single resume card, real cover, rounded primary CTA, quiet stats and disclosure for optional practice tools. White surface, neutral gray, brand red for the primary learning action. No extra features, fake data, or business logic changes.

## Clean Minimal / Premium App — catalog and library
- Phone catalog and student library use one horizontal row per product or lesson, a rounded square cover and title-first information. Real metadata, prices, unavailable and completed states are retained. Student bookmark sits beside status, not over artwork; access, purchase and saving behavior are unchanged. Neutral pill navigation, comfortable search and filter controls, no heavy decoration. Desktop card grid retained; bookmark moves to footer for all widths.

## Editorial library revision
- Phone search collapses to a header icon; text tabs replace filled pills. Progress is calculated only from purchased/enrolled lessons and omitted when none are purchased. Mobile list removes card borders, retains accessible statuses, adds a completion mark, keeps bookmark target 44px, and retains group headings to distinguish paid and free content. Desktop keeps inline search and visible textual status.

## Editorial classroom revision
- Primary completion and lesson navigation precede the resource tabs on all widths; mobile uses quiet circular arrow controls and a readable completion button. White canvas, video first, compact course progress, text-underlined resource tabs and flat content. No change to playback, permissions, homework or progress persistence.

## Utility-first editorial design rule
Before adding or retaining a visible element, identify the user's current task, the practical benefit of the element, and whether the same information or action is already available in a more appropriate place. Remove redundant decoration and duplicated indicators from markup and styles rather than hiding them under new layers. Keep essential access, price, error, progress, safety, and accessibility information where it is useful. Secondary actions should be disclosed on demand when discoverable; do not trade readability, keyboard access or touch targets for visual density. No extra badges, cards, headings or progress indicators just to fill space. For classroom, the lesson title sits beside a right-aligned position such as 5 / 10; course completion progress remains in the syllabus and library, not duplicated below the video.

## Editorial mentorship
- Show actual published package price and turnaround while choosing, not only on final review. Keep package differences, mentor credentials, the real review example if supplied, and FAQ. Remove decorative package kickers, duplicate step numerals and explanatory placeholders without real media; retain clear payment/privacy conditions. On student requests show a real feedback block only after feedback arrives; request status remains visible. Mobile forms stay readable with 48px controls and concise stage navigation.

## Editorial profile
- Account, Learning and Privacy groups use plain full-row actions. One personal-info action, no duplicate edit control. Email preferences and privacy/data actions open existing-style dialogs, preserving verification, consent, export and account closure. Active sessions remain independently accessible. Purchases, mentorship, homework and certificates are shortcuts to existing destinations (certificates in achievements), not new features. Keep language selection and sign-out obvious. No changes to authorization or account mutations.
