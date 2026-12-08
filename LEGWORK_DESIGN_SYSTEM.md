# LEGWORK design system
Editorial Identity × Premium Commerce × Soft Workspace. Stage 12 foundation, based on approved brief and SAAS_DESIGN_KNOWLEDGE_BASE_v1.1 principles (product profiles, hierarchy, states, accessibility, definition of done).

## Tokens
Canonical source: public/css/tokens.css. Brand #CF003C; text #202124; secondary #73757C; white #FFFFFF; canvas #F5F5F7; selection #FCE9EF; border #E5E5E8. Use readable secondary #62646B for small text. Success #287649 on #E8F4EC, warning #805014 on #FFF3DF, error #A30B32 on #FCE9EF, info #245D85 on #E8F2FA. Status needs meaningful text or icon, not color alone.
## Type and geometry
DM Sans for interfaces; Archivo Black for marketing display; preserve existing logo and approved home hero type. Interface 12 caption, 14 body, 20 section, 28 page. Editorial responsive display 35–92. Spacing 4/8/12/16/20/24/32. Controls 6px radius, surfaces 10px; public 44–48px, workspace 36–40px. Visible focus, adequate touch targets.
## Profiles
Editorial: real imagery, asymmetric layouts, contrasting surfaces, no template card grids. Commerce: consistent covers, prices, compact filters and clear purchase actions. Soft Workspace: neutral canvas, white surfaces, compact controls, pink selected states, functional icons. Keep approved Studio layout and navigation.
## Components
Reuse .btn variants, .field, native select/checkbox/radio, .pill, tabs, segmented controls, .card, lesson-card, studio tables/status chips, progress-bar, dialog, drawer, toast, skeleton and existing empty/error components. Define default, hover, focus-visible, active, disabled, loading, success, error, empty, no results and permission states where applicable. Preserve native semantics, dialog focus return, keyboard navigation, unsaved-change guards. SVG icons: consistent stroke, localized accessible names.
## CSS ownership
tokens.css owns global tokens; core.css base typography/navigation; components.css shared media/product patterns; pages/ and learning.css own layout; mobile.css responsive exceptions. Legacy styles.css, premium.css and reference-2026.css still contain overlapping component rules; their global token declarations have been removed. Consolidate remaining rules progressively in the original owner; no final override layer.
## UX
Clear primary action, progressive disclosure, real data, preserve context and recover from errors. No redundant subtitles, decorative gradients, nested cards or invented reviews/metrics. No business logic changes.
## Acceptance
Check canonical token ownership, desktop/mobile 360/768/1440, focus, reduced motion, contrast, EN/ES/UK, long labels, empty/loading/error states, checkout/auth/learning/Studio scenarios. Compare home composition against baseline. CI alone does not establish visual or WCAG compliance.

## Stage 24 polish
Studio uses compact named icon controls for pagination, header and page actions. Shared SVG paths are vendored from Lucide with the original license. Catalog reporting uses stored USD minor units; provider reconciliation retains actual settlement currency, amounts and signatures. Settings categories group existing controls; do not invent school configuration or claim production readiness.

Mobile account navigation: Overview, My library, Achievements and Profile are anchored at the bottom. Homework, mentorship, purchases and permitted owner tools remain accessible in the compact contextual row. Payment handoff and certificate decisions use modal confirmation; the native unsaved-edit guard remains until all synchronous navigation consumers are migrated together.

Settings: the approved two-column navigation and form use a separate responsive workspace. General edits the actual owner account name and browser interface language, with the fixed school brand and public HTTPS contact link explicitly read-only (contact editing uses Website). No school-wide default-language or arbitrary email setting is implied. Security, mail, backups and system diagnostics remain server-backed.

Settings navigation revision: Settings is an expandable family in the main Studio sidebar, not a second navigation column. Operational payment review cases belong in Sales / Payments. Backups and system diagnostics are consolidated into Maintenance; technical diagnostics are collapsed. Owner-facing Settings displays USD catalog currency, not provider settlement configuration. Actual settlement and reconciliation remain unchanged.

## Global visual refinement — batch 1
Public editorial composition remains intact. Shared form controls use semantic control border, radius and body type; focus is owned by accessibility.css and uses the semantic focus-ring token. Canonical spacing now includes 40/48/64px. Primary commerce actions (including Add to cart) retain a visible label; the same local SVG can accompany the label. Icon-only controls are reserved for familiar secondary operations. Working-interface fields use 14px text, with 16px mobile entry text. Preserve native semantics and all business/authorization rules. The standalone SAAS_DESIGN_KNOWLEDGE_BASE_v1.1.md was not found in this tree.
