# LEGWORK — Visual implementation against the supplied wireframes

The following files are the primary acceptance source:
- 1. Главная — обо мне.pdf
- 2. Курс Legwork Lab (шаблон).pdf
- 3. Shop.pdf
- 4. Mentorship — разбор видео.pdf
- 5. Личный кабинет.pdf
- ТЗ для дизайнера: сайт онлайн-школы Svetlana Yurchak.pdf
- Созвон Светлана × Анастасия — сайт онлайн-курсов, лояльность, бренд.pdf

The separate **Blitz Tattoo Studio Dresden** document belongs to another
project and is intentionally not applied to LEGWORK.

## Completed design implementation (24 November 2026)

Shared: white/black/bright-red palette, compact sticky header, condensed
high-weight display typography, course dropdown, EN/ES switch, cart, user
account and mobile navigation. The former sepia/serif override remains in
the source for reference, but the final \`reference-2026.css\` layer restores
the visual language shown in the wireframes.

1. **About:** full-width stage/approved-background-video hero, five-step story,
   four reason cards, large Legwork Lab flagship, smaller Wave/Split coming-soon
   cards, achievements/tabs, actual published galleries/reviews only,
   red free-introduction CTA. The home page does not duplicate a dedicated
   Shop or Mentorship promo block.
2. **Legwork Lab:** original course promise with scalable LIKE A BOSS logo,
   four-audience cards, outcomes, author, four learning steps, entire
   server-side class program displayed four across on desktop,
   grid/scrolling-carousel mode, gated free introduction, two
   server-priced tiers, realistic certificate pathway, related active bundles
   and FAQ.
3. **Classes:** existing searchable, filterable direction shelves,
   preparation/warm-up/elements, active bundles, mobile filter drawer,
   buyable cards, sticky sidebar, full lesson detail with accurate equipment
   and access controls, related practice and course upsell.
4. **Mentorship:** Basic and Deep cards, personal coaching evidence,
   four-stage request overview, package buttons, conditional Deep
   questionnaire, real signed-in name/email, saved mentorship request and
   account response. **Only HTTPS video links can currently be submitted**.
5. **Personal cabinet:** real progress, resume learning, purchased courses and
   classes, reviews, achievements, password/profile controls and separate
   admin review queue. Existing order/payment/account security systems remain
   protected by the unchanged backend.

## Content and feature prerequisites (not falsely advertised)

- **Video/photo assets:** available only when owner-approved and published in
  the CMS. Empty assets use deliberate neutral placeholders, not fake imagery.
  There are no invented testimonials or imaginary class previews.
- **Public promotions:** buy-three-get-one-free and completion bonuses are
  draft ideas in the brief, **not** active offers.
- **Mentorship pricing and file upload:** package amounts/response-time
  promises are not yet approved; directly uploading large video files requires
  a separate secure video-storage design. Currently only HTTPS links work.
- **Course certificates:** existing teacher and access checks remain required.
  No certificate is granted simply by clicking the course landing page.
- **YouTube protection:** only the current server-side entitlement gating is
  enforceable. Browser users who can watch videos may inspect network
  requests or record the screen; the requested total copy/screen-capture
  prevention cannot be promised with unlisted YouTube embeds.
- **Checkout:** keep provider disabled until actual merchant configuration,
  reconciliation and callback verification are approved.

## Release verification

Browser regression tests validate reference composition, responsive widths,
course grid/carousel, dropdown, Mentor Basic/Deep state and class privacy.
They complement existing security tests, Node API tests, Docker smoke tests and
Cloudflare smoke tests. CI passing does not by itself confirm an actual
Cloudflare redeploy or owner approval of the final creative.

## Motor interaction refinement

The approved visual identity is unchanged. Cart redraws preserve scroll position, promo input and the nearest remaining removal action; toast messages never intercept pointer input. The live-search debounce cannot replace the page or steal focus after a user moves to another control. Common account and recovery forms prevent duplicate in-flight submissions and release controls on failure. Small mobile controls and interactive FAQ rows receive 44px minimum hit heights. Network errors are translated into actionable messages. These changes are covered by browser regressions and still require deployed-device verification.

## Personal practice library

Device-local saved classes, recently viewed public classes, recently opened authorized lessons and a personal repeat list work without new instructor content or hosting. Lists are bounded, store only lesson IDs, and are partitioned by account (guest separate). They are not synchronized across devices and are never used to decide access, course completion or certificates. Catalog and owned-library rendering only uses currently available/authorized lesson metadata.

## Independent practice toolkit

A collapsible lesson tool provides 30/60/120/180-second timers with a three-second preparation countdown, pause/resume/reset, manual repetition counter and optional personal notes (1000 characters per lesson, at most 100 lessons). Timers pause when hidden or collapsed; neither timers nor repetitions count toward certificates or verified progress. Notes are explicitly saved locally per account and are not synced, exported to the teacher, or submitted as homework. No new content or provider is required.
