# Implementation status

Tracks progress against the milestones in `PLANO_HOME_HUB_BUILD_SPEC.md` §26.
Updated at the end of each milestone.

**Last updated:** 2 September 2026 — end of Milestone 0.

---

## Where the build actually is

| Milestone                                   | State          |
| ------------------------------------------- | -------------- |
| 0 — Repository and architecture             | ✅ Complete    |
| 1 — Public marketplace shell                | ⬜ Not started |
| 2 — Database and authentication             | ⬜ Not started |
| 3 — Service-request workflow                | ⬜ Not started |
| 4 — Provider onboarding                     | ⬜ Not started |
| 5 — Garage sales                            | ⬜ Not started |
| 6 — Payments and sponsored inventory        | ⬜ Not started |
| 7 — Reviews, reports, and launch hardening  | ⬜ Not started |

Nothing in this repository is production-ready. There is no database, no authentication, no
payment processing and no real content.

---

## Existing architecture

The repository started as an empty directory containing only the build specification, so there
was no prior codebase to preserve. The stack follows the spec's recommendation (§4) at current
stable versions:

- **Next.js 16.3.4** (App Router, Turbopack) with **React 19.2.8**
- **TypeScript 5** in `strict` mode, plus `noUncheckedIndexedAccess`, `noImplicitOverride` and
  `noFallthroughCasesInSwitch`
- **Tailwind CSS v4** — CSS-first configuration; there is no `tailwind.config.ts`
- **Zod 4** for validation, **Vitest 3** + Testing Library for tests, **Playwright** installed
  for end-to-end tests

### Deviations from the specification

| Spec says                          | Built as                                                  | Why                                                                                                       |
| ---------------------------------- | --------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| "shadcn/ui or Radix UI" primitives | Local primitives on `class-variance-authority`             | Only four primitives are needed so far. Radix will be added when a real dialog/combobox/date picker lands.  |
| `middleware.ts`                    | `proxy.ts` (when needed)                                   | Next.js 16 renamed the convention; `middleware` is deprecated.                                              |
| `MAP_PROVIDER=mapbox` default      | `MAP_PROVIDER=none` default                                | Local development has no map token, and the spec requires graceful degradation to a list view.              |

---

## Milestone 0 — Repository and architecture ✅

**Exit criteria: local development and production build both run successfully.** Met.

Delivered:

- [x] Next.js + TypeScript project initialised; strict compiler settings
- [x] ESLint (flat config) and Prettier with Tailwind class sorting
- [x] Vitest configured for unit and integration suites, jsdom + Testing Library, `@/` path
      alias; Playwright installed with an empty `tests/e2e` directory
- [x] Zod-validated environment split into `lib/env/client.ts` (browser-safe) and
      `lib/env/server.ts` (guarded by `server-only`), with a `features` object describing which
      integrations are configured
- [x] `.env.example` documenting every variable, whether it is public or server-only, and the
      fallback behaviour when it is absent
- [x] Design tokens as CSS variables in `app/globals.css` — brand primitives, semantic roles,
      radii, shadows, focus ring, reduced-motion and forced-colours support
- [x] Base layout: skip link, demo banner, sticky header with accessible mobile disclosure nav,
      footer with policy navigation and the standing advertising disclosure
- [x] UI primitives: `Button`, `Card`, `Badge` (including the `sponsored` tone), `Container`
- [x] `not-found` and route-level `error` boundaries that never leak server error detail
- [x] `README.md`, this file, and `docs/INTEGRATIONS.md`
- [x] 14 unit tests covering class merging, money formatting, timezone rendering, environment
      defaults, and button keyboard/disabled behaviour

Verification run at the end of the milestone:

| Check                | Result                                      |
| -------------------- | ------------------------------------------- |
| `npm run format:check` | Pass                                      |
| `npm run lint`         | Pass, 0 problems                          |
| `npm run typecheck`    | Pass                                      |
| `npm test`             | Pass — 14 tests, 3 files                  |
| `npm run build`        | Pass — 2 static routes                    |

The homepage, mobile navigation and footer were also checked in a browser: no console errors,
and the accessibility tree exposes correct landmarks, named regions and `aria-current`.

---

## Next up — Milestone 1: public marketplace shell

Planned scope:

1. Ten seeded service categories with slugs, descriptions, icons and SEO fields (spec §6).
2. `/services` index and `/services/[category-slug]` landing pages.
3. Full homepage per spec §8, including the sponsored region, garage-sale teaser and honest
   empty states.
4. Provider directory and profile UI backed by clearly fictional demo data.
5. Garage-sale list and detail UI backed by demo data.
6. Policy and informational pages as labelled drafts.
7. `sitemap.xml`, `robots.txt`, canonical URLs and per-route metadata.

---

## Known limitations and blockers

- **No database.** Nothing persists. Milestone 1 renders from typed in-repo demo fixtures; real
  tables and Row Level Security arrive in Milestone 2.
- **No authentication.** `/sign-in` and every `/dashboard/*` route are unbuilt.
- **Legal pages are unwritten**, and when written will be clearly labelled drafts requiring
  review by a qualified Texas attorney (spec §29).
- **No credentials are configured** for Supabase, Stripe, Resend or Mapbox. The app is designed
  to run without them; see `docs/INTEGRATIONS.md` for what each absence changes.
- **Playwright browsers are not installed** in this environment. `npx playwright install` is
  required before `npm run test:e2e` will run.

---

## Documentation deliverables (spec §28)

| File                          | State                                 |
| ----------------------------- | ------------------------------------- |
| `README.md`                   | ✅ Written                            |
| `IMPLEMENTATION_STATUS.md`    | ✅ This file                          |
| `.env.example`                | ✅ Written                            |
| `docs/INTEGRATIONS.md`        | ✅ Written                            |
| `docs/PRIVACY_MODEL.md`       | ⬜ Milestone 2                        |
| `docs/AUTHORIZATION_MATRIX.md`| ⬜ Milestone 2                        |
| `docs/ADMIN_GUIDE.md`         | ⬜ Milestone 4                        |
| `docs/LAUNCH_CHECKLIST.md`    | ⬜ Milestone 7                        |
| Database migrations           | ⬜ Milestone 2                        |
| Seed script                   | ⬜ Milestone 2                        |
