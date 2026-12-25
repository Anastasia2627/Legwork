# Legwork frontend — design and maintenance

This project is a **single Express / SQLite application**, not a collection of static GitHub Pages mocks. The storefront has five priority views: About, Legwork Lab, Classes, Mentorship and Account.

## Stylesheet organization

The shared HTML entry point (`public/index.html`) is the source of truth for stylesheet order. Public SSR pages reuse this template. The current cascade is:

1. `public/css/tokens.css`: canonical design tokens and compatibility aliases.
2. `public/styles.css`: original functional and layout styles. Existing form, drawer, study and admin behaviors rely on these selectors. Treat as **legacy**; migrate rules carefully rather than removing without testing.
3. `public/learning.css`, `public/accessibility.css`: protected learning view and accessibility.
4. `public/css/core.css`, `public/css/components.css`: shared typography, navigation, controls, containers and reusable cards/media.
5. `public/css/pages/home.css`, `course.css`, `shop.css`, `mentorship.css`, `account.css`, `admin-workspace.css`: page-owned compositions.
6. `public/css/premium.css`, `reference-2026.css`, `mobile.css`: existing design and responsive overrides. Check these later rules before deduplicating earlier styles.
7. `public/css/action-icons.css`, `skeletons.css`, `practice-motion.css`, `workspace-header.css`, `studio-soft-workspace.css`, `forms.css`, `brand-logo.css`: feature-specific, final cascade layers.

Keep the cascade order unless a separately tested migration proves equivalence. When adjacent selectors in the same media query share identical declarations, a comma-separated selector list preserves each selector's own specificity. Do not use `:is()` as a mechanical replacement because it can increase specificity.

When changing an element, edit its owning stylesheet. Do not append another general 'design override' file. Avoid !important except for documented legacy compatibility.

**Rounded minimalism:** use the canonical tokens in `public/css/tokens.css`: 8 px for compact UI, 12 px for inputs, buttons and tabs, 16 px for cards, media and panels, 20 px for dialogs and drawers, and the pill token for status pills and grips. Keep circular avatars, progress indicators, checkmarks, joined edges and brand/certificate artwork intentional. Prefer white surfaces, the neutral workspace canvas, understated borders and the existing LEGWORK red accent. Use the same tokens in public, student and Studio interfaces; update stylesheet cache versions when changing them.

**Typography:** preserve the existing Archivo Black display, DM Sans interface/body and Barlow Condensed logo/editorial roles. The Google Fonts stylesheet is loaded once from `public/index.html`; page styles reference those families without separate remote `@import` rules. The entry point also currently requests Instrument Serif; do not add new webfonts casually. Use the existing typography scale and keep section headings subordinate to the hero headline.

## Real photo handling

`public/media.js` is a centralized registry for approved photos and credits. The current portrait and archival performance image are external, credited **development preview** references from PoleCon and TSN. Images being publicly visible does not confer commercial reuse rights. Before public deployment, obtain approved original high-resolution photos and rights/permission; replace the two registry URLs with licensed files served from the same host or a media CDN. Avoid hotlinking third-party editorial sites in production.

The public `lessons.cover_url` field stores an HTTPS image URL for each lesson. The admin editor supports editing the field, and the storefront prefers it over a branded typographic fallback. `cover_url` must be a public image, **never** an unlisted course video link. Do not mix lesson access and thumbnails.

To update lesson images: sign in as admin → Admin Studio → Edit Full Lesson Details → Public cover image URL → Save Lesson. A missing URL uses the simple branded cover, not a fake photo.

To add first-party video/GIF previews later, create a dedicated public preview field and use small poster/MP4 files; do not expose private lesson video URLs through public API responses.

## Functionality and deployment notes

Express runs public pages and API together on localhost:3000. `server.js` uses an idempotent SQLite migration for `lessons.cover_url`; existing local data remains intact. Payment processing, email and video distribution have independent setup and should be verified before public release. Admin forms and student access should be regression tested after any page work.

## Verification

Run `npm test` and `npm run test:e2e` (after installing the Playwright browser with `npx playwright install chromium`) from your project directory. Inspect home, course, shop, mentorship and account at desktop and mobile widths. Confirm the Network tab loads every CSS file with HTTP 200. Check the browser console for JavaScript and CSP errors. External photos may be blocked by their hosting sites; test with properly licensed local assets before release.

## Admin-editable media URLs

The public media registry is backed by the `site_media` SQLite table and `GET /api/media`. An authenticated school administrator edits the allowed photo/video URL slots in **Admin Studio → Public Media Library**. The site loads them for the home hero (public video/poster), timeline, workshops, approved reviews, course hero/preview, mentorship photo/example, shop bundle cover, and student course thumbnail. Lesson covers remain in `lessons.cover_url` and can be set separately.

This feature stores **public HTTPS URLs, alternative text and optional attribution**, not binary files. It does not establish licensing rights or validate remote-file content. Only use material you control or are permitted to publish. The school must never put private homework videos, private student footage or paid lesson recordings in these public slots. If a URL is empty, the original placeholder is retained.


## Native image upload workflow

Administrators can upload JPEG/PNG/WebP files in Public Media Library and the Full Lesson Details editor. The browser sends binary bytes to the authenticated image-upload API; the server converts the image to metadata-free WebP, stores it on persistent disk and returns a relative media URL. Saving the media slot or lesson attaches that URL. Video sources still require an external HTTPS link, and student or paid class recordings must not be published in this media library.

## Public website / Student App / Admin Studio (2026-12-13)
Public catalog and course landing pages are acquisition and product information, not the classroom. A single published course keeps its own landing page; individual lesson URLs show descriptions and public preview media only. Full playback remains session- and entitlement-authorized. Free lesson CTA leads to registration and resumes the requested lesson. Explore is inside the student shell and shares live product records and the existing order/cart flows. The owner can open an explicitly read-only student preview from Studio, using local sample access derived from the public course list; no student API mutations or fake orders/progress. Student navigation uses deep links. Production deployment and advertising conversion instrumentation require separate verification.

Authenticated checkout reuses the student shell and keeps Explore active; returning from checkout opens Explore, and a completed purchase request navigates explicitly to Purchases. Guest lesson entry is verified against the public landing and registration return target, without creating production users. Owner checkout is not permitted from the student preview. Full browser and production deployment confirmation remain release requirements.

## Acquisition homepage
The public homepage has a photo-first editorial hero, one primary free-lesson CTA (fallback to courses if no playable free lesson is published), a separate course link for high-intent visitors, product choices, approved reviews, short teacher profile, demo and FAQ. Detailed biography, awards, existing gallery, social links and book waitlist are retained on #/about. The free demo has a non-blocking link back to Explore; no forced purchase or marketing consent. Existing public media attribution remains; image rights and legacy teaching statistics need owner approval before paid advertising. Conversion tracking is a separate integration, not enabled by this visual change.

Free and paid lesson acquisition use one landing template with a cover or approved teaser, title, context and access action. Free guests may register or sign in with the lesson destination preserved. The protected classroom has no free-demo exception for completion; existing entitlement checks and private notes apply. Guru feedback stays tier-gated. Only a quiet Explore link is added to the end of the free classroom. Paid progress in My Library is not inflated by free completion.

Legwork Lab uses a concise product landing: live course description, known duration/count, optional real media, collapsible curriculum groups, existing Independent/Guru ordering and promo logic, teacher details and approved reviews. The free class appears under its actual title without the legacy demo suffix. No placeholder media or invented prices/reviews. Course order and access checks are unchanged.

## UX audit improvements (2026-12-25)
The public catalog displays supplied class metadata, course membership, branded fallback art, relevant classes and device-local recent views. The free lesson CTA takes guests directly to registration with the existing validated study return route; returning students retain a login action. Course copy distinguishes Independent completion + school approval from Guru reviewed assignments. No invented media, durations, prices, testimonials or deadlines are published.

Library exposes Saved separately (including public saved classes not yet owned), remembers expanded product groups for the current session, and uses account-scoped collection storage with revision checks. Legacy device collections import only into an empty account; conflicts retain local data and offer an explicit account-version restore with a local backup. Collections are metadata, not lesson entitlements. The existing account view exposes practice tools, achievements and certificate progress, and mobile primary navigation now includes Homework. A completed lesson offers a link to the next authorized lesson, not automatic autoplay.

Remaining release work: owner-approved covers and video previews, actual durations, published mentorship quotes/turnaround, two-device collection and playback verification, mobile devices and a provider-approved checkout test. Optional aggregate first-party UX signals are off by default; the public footer offers opt-in/revocation, session deduplication and a 30-day aggregate report for the owner. Counts are directional events, not unique visitors or financial conversion attribution. The reminder is opt-in, device-local, and appears only in the dashboard, with no notification or email delivery. No external trackers are enabled. The school's final privacy policy, actual media chapter metadata, device-only practice ratings/preferences synchronization and background reminder delivery remain separate release work.
