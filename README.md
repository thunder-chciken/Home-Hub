# Home Hub

A marketplace covering **Texas and Oklahoma statewide** that connects homeowners with local
home-service providers, supports clearly labelled sponsored placements, and lets residents post
time-limited garage sales.

Coverage works metro by metro: 37 metros across the two states, plus a catch-all per state so a
rural address is served rather than turned away. A provider chooses the metros it sells into; a
homeowner picks where they live; matching happens inside that boundary.

> The build spec in this repository describes the original Plano-only product. Where it and
> [`IMPLEMENTATION_STATUS.md`](./IMPLEMENTATION_STATUS.md) disagree, the latter is current.

> **Status: in development.** See [`IMPLEMENTATION_STATUS.md`](./IMPLEMENTATION_STATUS.md) for
> exactly what works today and what does not. Nothing here is production-ready, and all seeded
> content is fictional demo data.

The full product and engineering brief this repository implements is
[`PLANO_HOME_HUB_BUILD_SPEC.md`](./PLANO_HOME_HUB_BUILD_SPEC.md).

---

## Quick start

Requires **Node.js 20.9+** (developed on 22.x) and npm 10+.

```bash
npm install
cp .env.example .env.local   # every value is optional for local development
npm run dev
```

The app runs at <http://localhost:3000>.

No credentials are needed to run locally. Each integration degrades to a documented local
fallback when its keys are absent — see [`docs/INTEGRATIONS.md`](./docs/INTEGRATIONS.md).

---

## Scripts

| Script                     | What it does                                                      |
| -------------------------- | ----------------------------------------------------------------- |
| `npm run dev`              | Development server (Turbopack) on port 3000                       |
| `npm run build`            | Production build                                                  |
| `npm start`                | Serve the production build                                        |
| `npm run typecheck`        | Regenerate route types, then `tsc --noEmit` in strict mode        |
| `npm run lint`             | ESLint (flat config, `eslint-config-next`)                        |
| `npm run format`           | Prettier write, including Tailwind class sorting                  |
| `npm run format:check`     | Prettier check — used by `verify`                                 |
| `npm test`                 | Vitest unit + integration suites                                  |
| `npm run test:watch`       | Vitest in watch mode                                              |
| `npm run test:e2e`         | Playwright end-to-end suite                                       |
| `npm run verify`           | format check → lint → typecheck → tests → build. **Run this before every commit.** |

---

## Architecture

| Area          | Choice                                                        |
| ------------- | ------------------------------------------------------------- |
| Framework     | Next.js 16 (App Router, Turbopack) + React 19                 |
| Language      | TypeScript, `strict` plus `noUncheckedIndexedAccess`          |
| Styling       | Tailwind CSS v4 with a CSS-variable token layer               |
| Components    | Local primitives built on `class-variance-authority`          |
| Icons         | `lucide-react`                                                |
| Validation    | Zod v4 (client **and** server for every input)                |
| Testing       | Vitest + Testing Library (unit/integration), Playwright (e2e) |
| Database      | PostgreSQL via Supabase                                       |
| Payments      | Stripe test mode — _wiring lands in Milestone 6_              |
| Email         | Resend — _wiring lands in Milestone 3_                        |

### Directory layout

```text
app/                    routes (App Router); server components by default
components/
  ui/                   presentational primitives (Button, Card, Badge, Container,
                        Section, EmptyState, PageHeader, Breadcrumbs, PolicyPage)
  layout/               header, footer, navigation, demo banner
  services/             category cards and icon mapping
  providers/            provider cards and directory filters
  garage-sales/         sale cards and browsing filters
  forms/                interactive form components
lib/
  config/               site identity, navigation, states and ZIP rules
  data/                 domain accessors reading the narrow public_* views
  matching/             deterministic provider eligibility; payment is not an input
  requests/             service-request actions, queries and admin workflow
  env/                  Zod-validated environment; client.ts is browser-safe,
                        server.ts is guarded by the `server-only` package
  types.ts              public-facing domain types (private fields live elsewhere)
  utils.ts              cn(), slugify(), money and timezone formatting
tests/
  unit/                 pure logic and component tests
  integration/          authorization and workflow boundaries
  e2e/                  Playwright specs
docs/                   privacy model, authorization matrix, integrations, admin guide
```

### Engineering rules

These come from the build spec and are enforced in review:

- Server components by default; `"use client"` only where interaction requires it.
- Privileged database work stays server-side. `lib/env/server.ts` imports `server-only`, so
  leaking it into a client bundle is a build error rather than a runtime surprise.
- Validate every input with Zod on both the client and the server.
- Row Level Security is the real authorization boundary for user-owned data — never a hidden
  UI button.
- Money is stored in **integer cents**; timestamps are stored in **UTC** and rendered in the
  market's timezone (Central for both states today).
- Geography is two levels: a **state** is the outer boundary, a **market** is the metro a business
  actually sells into. A ZIP proves the state; the market is the membership test.
- Integrations sit behind small adapters so they can be swapped or stubbed.
- Never commit real credentials. `.env.example` holds placeholders only.

### Design tokens

All colour, radius, shadow and font decisions live in one place:
[`app/globals.css`](./app/globals.css). Brand primitives are defined in the Tailwind `@theme`
block, semantic roles (`--surface`, `--ink-muted`, `--accent`, …) in `:root`, and components
reference only the semantic utilities (`bg-surface`, `text-ink-muted`, `border-line`). Changing
the palette means editing that file and nothing else.

Contrast is checked against WCAG 2.2 AA. Warm gold is an accent colour only — it never carries
text; `--highlight-ink` is its accessible text partner.

---

## Content and claims policy

The product makes narrow, verifiable statements and no marketing claims it cannot support.
When adding copy:

- Do not write "best", "top-rated", "fully verified", "licensed and insured" or similar unless
  a stored review status supports that exact wording.
- Sponsored placements must always be labelled and must never look organic.
- Never publish a homeowner's request, address or contact details.
- Never create fake reviews, testimonials, provider credentials or realistic-looking resident
  addresses. Demo data is labelled as fictional and shown behind `NEXT_PUBLIC_DEMO_MODE`.

---

## Deployment

Target platform is Vercel. Deployment is not yet configured; the production checklist lives in
`docs/LAUNCH_CHECKLIST.md` (written in Milestone 7). Legal pages are **drafts** and require
review by a qualified Texas attorney before any public launch.
