# Implementation status

Tracks progress against the milestones in `PLANO_HOME_HUB_BUILD_SPEC.md` §26.
Updated at the end of each milestone.

**Last updated:** 2 September 2026 — end of Milestone 1.

---

## Where the build actually is

| Milestone                                  | State          |
| ------------------------------------------ | -------------- |
| 0 — Repository and architecture            | ✅ Complete    |
| 1 — Public marketplace shell               | ✅ Complete    |
| 2 — Database and authentication            | ⬜ Not started |
| 3 — Service-request workflow               | ⬜ Not started |
| 4 — Provider onboarding                    | ⬜ Not started |
| 5 — Garage sales                           | ⬜ Not started |
| 6 — Payments and sponsored inventory       | ⬜ Not started |
| 7 — Reviews, reports, and launch hardening | ⬜ Not started |

The site can be browsed end to end, but **nothing can be submitted yet**. There is no database, no
authentication, no payment processing and no real content. Every provider and garage sale on the
site is a labelled demo fixture.

---

## Existing architecture

The repository started as an empty directory containing only the build specification, so there was
no prior codebase to preserve. The stack follows the spec's recommendation (§4) at current stable
versions:

- **Next.js 16.3.4** (App Router, Turbopack) with **React 19.2.8**
- **TypeScript 5** in `strict` mode, plus `noUncheckedIndexedAccess`, `noImplicitOverride` and
  `noFallthroughCasesInSwitch`
- **Tailwind CSS v4** — CSS-first configuration; there is no `tailwind.config.ts`
- **Zod 4** for validation, **Vitest 3** + Testing Library for tests, **Playwright** installed for
  end-to-end tests

### Deviations from the specification

| Spec says                          | Built as                                       | Why                                                                                                       |
| ---------------------------------- | ---------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| "shadcn/ui or Radix UI" primitives | Local primitives on `class-variance-authority`  | Only a handful of primitives are needed so far. Radix arrives when a real dialog/combobox/date picker does. |
| `middleware.ts`                    | `proxy.ts` (when needed)                        | Next.js 16 renamed the convention; `middleware` is deprecated.                                              |
| `MAP_PROVIDER=mapbox` default      | `MAP_PROVIDER=none` default                     | Local development has no map token, and the spec requires graceful degradation to a list view.              |
| Sponsored results kept separate    | Separate region **and** included in the full list | Removing sponsored providers from the organic list understated category coverage — a category could read "no providers yet" with a paid card directly above it. They now appear in both, in their ordinary organic position. |

---

## Milestone 0 — Repository and architecture ✅

**Exit criteria: local development and production build both run successfully.** Met.

- [x] Next.js + TypeScript project; strict compiler settings
- [x] ESLint (flat config) and Prettier with Tailwind class sorting
- [x] Vitest for unit/integration, jsdom + Testing Library, `@/` path alias; Playwright installed
- [x] Zod-validated environment split into `lib/env/client.ts` (browser-safe) and
      `lib/env/server.ts` (guarded by `server-only`), with a `features` object describing which
      integrations are configured
- [x] `.env.example` documenting every variable and its absent-behaviour
- [x] Design tokens as CSS variables in `app/globals.css` — three layers, focus ring,
      reduced-motion and forced-colours support
- [x] Base layout: skip link, demo banner, sticky header with accessible mobile disclosure nav,
      footer with policy navigation and the standing advertising disclosure
- [x] UI primitives: `Button`, `Card`, `Badge` (including the `sponsored` tone), `Container`
- [x] `not-found` and route-level `error` boundaries that never leak server error detail
- [x] `README.md`, this file, and `docs/INTEGRATIONS.md`

---

## Milestone 1 — Public marketplace shell ✅

**Exit criteria: complete responsive public browsing experience with honest empty/demo states.**
Met.

### Content and data

- [x] Ten seeded service categories with slug, short and long description, icon key, display order,
      SEO title/description and per-category "before you hire" FAQs
- [x] Plano locality configuration: seven residential ZIPs, two PO-box-only ZIPs (valid for a
      provider's mailing address, never for a service request), and a neighbourhood list
- [x] Three fictional provider fixtures, one demo sponsored placement, two future garage sales —
      all labelled, using the 555-01xx fiction phone block and the reserved `example.com` domain
- [x] Three plans (Free / Professional $79 / Featured Sponsor $199 per category) with money stored
      as integer cents
- [x] Data accessors are already `async` and filter-shaped, so Milestone 2 swaps the fixture source
      for database queries without touching the UI

### Routes (38 total)

- [x] `/`, `/services`, `/services/[slug]` × 10
- [x] `/providers`, `/providers/[slug]`, `/providers/apply`
- [x] `/garage-sales`, `/garage-sales/[slug]`, `/garage-sales/post`
- [x] `/advertise`, `/how-it-works`, `/trust-and-safety`, `/about`, `/contact`, `/report`
- [x] `/privacy`, `/terms`, `/advertising-disclosure`, `/provider-agreement`, `/garage-sale-rules`
- [x] `/request-service`, `/sign-in`
- [x] `sitemap.xml`, `robots.txt`

Routes whose workflow is not built yet render an explicit "not built, planned for Milestone N"
panel rather than a form that would silently discard a submission.

### Behaviour worth calling out

- **Sponsored placement** is confined to a separately headed region, carries a visible "Sponsored"
  badge, a distinct border, and announces itself in its accessible name. The five-slot cap is
  applied in the data layer, not just in the view.
- **Garage-sale privacy** is structural: the public `GarageSaleSummary` type has no street-address
  or coordinate field at all, so an exact address cannot leak before reveal time even by mistake.
  Expiry is computed on read, so a finished sale cannot linger because a job failed to run.
- **Time-sensitive pages are not frozen.** Garage-sale detail pages are `force-dynamic`; the
  homepage revalidates every 15 minutes because of its "this weekend" section.
- **The sitemap never advertises a `noindex` URL.** Demo fixtures are served `noindex` and are
  excluded from the sitemap; expired sales drop out automatically.
- **Filters work without JavaScript.** Both the provider and garage-sale filter panels are plain
  GET forms, so results are shareable as URLs and operable with JS disabled.
- **Empty states are honest.** No invented reviews, ratings or padded listings anywhere. Every
  provider fixture has `rating: null`.

### Accessibility

- [x] Landmarks, skip link, one visible focus ring, `aria-current` navigation
- [x] Every `<section>` is named via `aria-labelledby` — no unnamed regions
- [x] Breadcrumbs emit `BreadcrumbList` JSON-LD generated from the same array that is rendered
- [x] Status is never colour-only; badges always carry text
- [x] Map information is always also available as a list

### SEO

- [x] Unique title and description per route; canonical URLs throughout
- [x] `FAQPage` JSON-LD on category pages, `LocalBusiness` on real provider profiles (suppressed
      for demo fixtures, and no `aggregateRating` since there are no verified reviews)
- [x] `robots.txt` disallows `/dashboard/`, `/api/` and `/sign-in`

### Verification

| Check                  | Result                          |
| ---------------------- | ------------------------------- |
| `npm run format:check` | Pass                            |
| `npm run lint`         | Pass, 0 problems                |
| `npm run typecheck`    | Pass                            |
| `npm test`             | Pass — 60 tests, 6 files        |
| `npm run build`        | Pass — 38 routes                |

Also checked in a browser with no console errors: homepage, a category page (sponsored region
separated from organic, FAQs rendering), the provider directory with a category filter applied, the
garage-sale list with the map-unavailable fallback and address-reveal notices, `robots.txt`, and
`sitemap.xml` (28 URLs, zero demo entries).

---

## Next up — Milestone 2: database and authentication

Planned scope:

1. Supabase project, migrations for the full schema in spec §11, and Row Level Security on every
   exposed table.
2. Supabase Auth with the three roles, and role-aware dashboard routing.
3. Storage buckets split by sensitivity, with signed URLs for private objects.
4. A repeatable seed script replacing the in-repo fixtures.
5. Authorization tests proving the boundaries in spec §13 — starting with "a provider cannot read
   an unassigned service request".
6. `docs/PRIVACY_MODEL.md` and `docs/AUTHORIZATION_MATRIX.md`.

---

## Known limitations and blockers

- **No database, no authentication, no payments, no email.** Milestones 2, 3 and 6.
- **Nothing can be submitted.** `/request-service`, `/providers/apply`, `/garage-sales/post`,
  `/report` and `/contact` are explicit placeholders, not working forms.
- **Legal pages are unreviewed drafts** and carry a visible banner saying so. They must be
  replaced by a qualified Texas attorney before launch (spec §29).
- **No credentials are configured** for Supabase, Stripe, Resend or Mapbox. The app runs without
  them; `docs/INTEGRATIONS.md` records what each absence changes.
- **Playwright browsers are not installed** in this environment. Run `npx playwright install`
  before `npm run test:e2e`. No end-to-end specs are written yet — they need real workflows first.
- **No automated accessibility check yet.** Manual keyboard and accessibility-tree review has been
  done; an axe-based check should be added in Milestone 7.
- **The neighbourhood list is a working set**, not an authoritative list of Plano neighbourhoods.
  It is configuration (`lib/config/locality.ts`) and should be reviewed before launch.

---

## Documentation deliverables (spec §28)

| File                           | State           |
| ------------------------------ | --------------- |
| `README.md`                    | ✅ Written      |
| `IMPLEMENTATION_STATUS.md`     | ✅ This file    |
| `.env.example`                 | ✅ Written      |
| `docs/INTEGRATIONS.md`         | ✅ Written      |
| `docs/PRIVACY_MODEL.md`        | ⬜ Milestone 2  |
| `docs/AUTHORIZATION_MATRIX.md` | ⬜ Milestone 2  |
| `docs/ADMIN_GUIDE.md`          | ⬜ Milestone 4  |
| `docs/LAUNCH_CHECKLIST.md`     | ⬜ Milestone 7  |
| Database migrations            | ⬜ Milestone 2  |
| Seed script                    | ⬜ Milestone 2  |
