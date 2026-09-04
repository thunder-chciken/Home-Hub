# Implementation status

Tracks progress against the milestones in `PLANO_HOME_HUB_BUILD_SPEC.md` §26.
Updated at the end of each milestone.

> **Scope change, 3 September 2026.** The product was specified for Plano only. It now covers
> **Texas and Oklahoma statewide**, working metro by metro. The spec document still describes the
> single-city version; where the two disagree, this file is current. See *Statewide expansion*
> below.

**Last updated:** 3 September 2026 — live map and detail-page locations.

---

## Where the build actually is

| Milestone                                  | State          |
| ------------------------------------------ | -------------- |
| 0 — Repository and architecture            | ✅ Complete    |
| 1 — Public marketplace shell               | ✅ Complete    |
| 2 — Database and authentication            | ✅ Complete    |
| 3 — Service-request workflow               | ✅ Complete    |
| 4 — Provider onboarding                    | ✅ Complete    |
| 5 — Garage sales                           | ⬜ Not started |
| 6 — Payments and sponsored inventory       | ⬜ Not started |
| 7 — Reviews, reports, and launch hardening | ⬜ Not started |

**The core loop works.** A homeowner can submit a request, confirm it by email, have an
administrator approve and assign it, and a provider can see and progress that lead — and only that
lead. Provider applications, garage-sale posting, payments and reviews are still placeholders.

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

## Milestone 2 — Database and authentication ✅

**Exit criteria: private data boundaries are proven by tests.** Met — 45 integration assertions run
against the live project through the same PostgREST + JWT path a browser uses.

### Schema and authorization

- [x] Seven migrations: 30 tables, 23 enum types, 70 row policies, 14 storage policies over four
      private buckets, 21 triggers. RLS is enabled on every table in the same migration that
      creates it, so the window before policies land is closed rather than open.
- [x] Anonymous reads of providers and garage sales go through narrow views that do not contain the
      private columns at all — a stray `select *` has nothing to leak.
- [x] Address reveal and sale expiry are decided in SQL, so a caller cannot get the timing wrong.
- [x] Business rules as triggers, binding even on the service role: max three active providers per
      request, a provider cannot approve or publish itself, cannot sponsor a category it does not
      work in, five-slot cap, review eligibility, Plano-only ZIP validation.
- [x] Transactional migration runner that refuses edits to already-applied files.
- [x] Seed script importing the canonical TypeScript reference data, so there is one source of
      truth rather than a SQL copy that drifts.

### Two security holes the tests found

Both were in code that looked correct and was covered by no failing test until these were written.

1. **Profile role escalation.** RLS grants a user `UPDATE` on their own profile row so they can edit
   a display name; Postgres RLS has no column-level `WITH CHECK`, so
   `update profiles set role = 'admin' where id = auth.uid()` was permitted — and `role` is what
   every `is_admin()` policy trusts. Fixed by trigger in `0005`.
2. **A privilege check that disabled every guard.** Each guard trigger opened with
   `if is_admin() or is_privileged_connection()`, and that helper tested `current_user`. Inside a
   `SECURITY DEFINER` function `current_user` is the function owner, so it returned true for
   anonymous visitors and ordinary users alike, and every guard — including the fix above —
   returned early without checking anything. Confirmed with a probe, then fixed in `0006` by judging
   callers on the JWT role claim and `session_user`, and dropping `SECURITY DEFINER` from the guards
   entirely.

### Authentication

- [x] `proxy.ts` (Next.js 16's replacement for `middleware.ts`) refreshes the Supabase session and
      makes an optimistic redirect away from `/dashboard`. It is explicitly not the boundary.
- [x] `lib/auth/session.ts` — the data access layer. `getCurrentUser` is `cache()`-wrapped,
      revalidates the token with the auth server rather than trusting the cookie, and treats a
      suspended account as signed out.
- [x] Sign-in and sign-up with Zod validation on both sides, generic credential errors that do not
      reveal whether an account exists, and accessible inline error wiring.
- [x] Safe redirect allowlist for `?next=` — only single-slash site-relative paths survive.
- [x] Sign-out as a form POST, not a GET link.
- [x] Role-aware `/dashboard` routing and thirteen role-gated pages.

### The public site now reads from the database

Milestone 1 rendered providers and garage sales from in-repo fixtures while the same records also
sat in the database. That second source of truth is gone: the fixtures are deleted, demo content
lives in the database labelled `is_demo`, and the public pages read `public_provider_directory` and
`public_garage_sale_listings`.

Reference data (categories, plans, the Plano locality) deliberately stays canonical in TypeScript —
it is configuration, needed at build time — and an integration test asserts the database agrees, so
the two cannot drift quietly.

Public pages read through a cookie-free client, so they stay statically rendered; only the
dashboards are dynamic.

### Verification

| Check                  | Result                                    |
| ---------------------- | ----------------------------------------- |
| `npm run format:check` | Pass                                      |
| `npm run lint`         | Pass, 0 problems                          |
| `npm run typecheck`    | Pass                                      |
| `npm test`             | Pass — 90 tests (45 unit, 45 integration) |
| `npm run build`        | Pass — 53 routes                          |

Checked in a browser: anonymous `/dashboard` redirects to sign-in; the demo admin signs in and lands
on the admin dashboard; the demo homeowner lands on theirs and is bounced back from both
`/dashboard/admin` and `/dashboard/provider/leads`; category pages render database-backed sponsored
and organic listings with no console errors.

## Milestone 3 — Service-request workflow ✅

**Exit criteria: the end-to-end request flow works without exposing private requests.** Met, and
walked through in a browser as well as asserted in tests.

This is the vertical slice the spec asks for in §30: public category page → homeowner request →
admin approval → assignment to an approved provider → provider lead view.

### The flow

- [x] Three-step request form. One `<form>` across all three steps, so nothing typed is lost on a
      step change, the browser can autofill across steps, and it still submits as a single POST
      without JavaScript. Hidden steps use the `hidden` attribute, which also removes them from the
      accessibility tree, and focus moves to each new step heading.
- [x] Zod validation shared by browser and server; the database re-checks the ZIP independently.
- [x] Email verification for anonymous submissions. Until the link is clicked the request is not
      reviewed and is not shared — the confirmation page says exactly that. Signed-in users skip it,
      because their address is already verified.
- [x] Tokens are stored as SHA-256 hashes and are single-use; a second click says "already
      confirmed" rather than erroring. Consumption is a conditional update, so two simultaneous
      clicks cannot both succeed.
- [x] Admin moderation queue showing the request, the homeowner's details, and the recorded consent
      — including which wording version was agreed to — next to the buttons that act on it.
- [x] Deterministic eligibility list, ordered by fair rotation, then responsiveness, then
      experience. Excluded providers are counted with reasons.
- [x] Assignment capped at three, checked in the action for a clear message and enforced by trigger
      so it holds regardless.
- [x] Provider lead dashboard: assigned leads only, with status progression.
- [x] Homeowner dashboard showing which providers received the request, when, and the reason
      recorded at the time.
- [x] Transactional email for every step, with an audit entry for every privileged action.

### Decisions worth recording

**Payment is not an input to matching.** `lib/matching/eligibility.ts` does not read a plan, a
subscription or a placement. Eligibility is absolute — not approved, not published, wrong category
or wrong ZIP means absent from the list, with no score high enough to get past it.

**Fair rotation leads the ordering.** Sorting on recent lead count first is what stops the same two
businesses absorbing every request. A provider with no history sorts as if average, so one early
non-response cannot bury a new business.

**Declining frees a slot; the row stays.** The record of who was given access, and why, survives —
the homeowner is entitled to see it.

**The provider queries use the session-bound client, not the privileged one.** There is no
`provider_id` filter in the leads query at all: row-level security supplies the boundary. A
redundant filter would mask a policy regression rather than reveal it.

**Email degrades rather than blocks.** With Resend unconfigured the message — verification link
included — is written to the server log, so the whole flow is completable offline. The confirmation
page says so plainly rather than pretending an email was sent.

### Deviation

Spec §4 suggests React Email for templates. These are plain typed functions returning
subject/text/html instead: React Email earns its keep across a large template library, and there
are currently six short messages. Every template ships a text part as well as HTML. Swapping the
renderer later touches one file.

### Verification

| Check                  | Result                                      |
| ---------------------- | ------------------------------------------- |
| `npm run format:check` | Pass                                        |
| `npm run lint`         | Pass, 0 problems                            |
| `npm run typecheck`    | Pass                                        |
| `npm test`             | Pass — 121 tests (66 unit, 55 integration)  |
| `npm run build`        | Pass — 56 routes                            |

Walked through in a browser: an anonymous request was submitted, the verification link was read
from the server log and used, a second click reported "already confirmed", an administrator
approved and assigned it, and the provider saw that lead and accepted it — while **not** seeing a
second request in a category they do not work in.

## Statewide expansion — Texas and Oklahoma

The build spec describes a Plano-only product, and Milestones 0–3 delivered that. The market
changed: coverage is now both states in full.

### What the geography model became

One level became two:

| Level      | What it is                                                   | Where it is enforced                      |
| ---------- | ------------------------------------------------------------ | ----------------------------------------- |
| **State**  | TX and OK. The outer boundary.                                 | `zip_state()` range check, on write        |
| **Market** | 37 metros and cities — the unit providers sell into.           | `markets`, `provider_markets`, FK + trigger |

Every state also has a catch-all market (*Elsewhere in Texas*, *Elsewhere in Oklahoma*), so a rural
address is served rather than turned away. Statewide means statewide.

ZIP codes stay on the record, but they are no longer the membership test — the market is. A ZIP now
proves which *state* an address is in, and a trigger refuses a record whose ZIP and market disagree
(a Tulsa market with a Plano ZIP is a data-entry bug, and is now impossible to store).

### Why markets rather than ZIPs, counties or a radius

A provider used to tick seven Plano ZIP codes. Across two states that list is ~3,300 entries, which
is not a picker anyone can use. Counties are precise but people do not know theirs. A radius needs a
geocoder, which is not configured. A metro is what a trade business actually sells into and what a
homeowner says about themselves — "I'm in Tulsa", not "I'm in 74103".

### Sponsored inventory is now per metro

The five-slot cap became five **per category, per metro** — the unique index is
`(category, market, slot)`. Five slots for the whole of Texas would be simultaneously unsellable and
irrelevant: a Tulsa homeowner should not see a Houston sponsor. A new trigger check also refuses a
placement in a metro the provider does not serve, so paying for Houston cannot put a business in
front of somebody in Tulsa.

### Garage sales are scoped to a market

A statewide weekend list is useless — the product is inherently "drive over on Saturday". Browsing
filters by metro, and the listing view carries its market.

### The copy changed, not just the place name

Some claims were true of one city and are not true of two states, so several pages were rewritten
rather than find-and-replaced:

- The About page previously argued *for* the one-city constraint as the differentiator. The honest
  version now says what actually produces six phone calls is the pay-per-lead business model, not
  the size of the map — and is explicit that "a person reads every request" is a commitment at
  current volume rather than a law of nature, with a promise to say so here if that changes.
- Category copy moved from North-Texas specifics to what is genuinely true across both states, and
  anything narrower (a city's permit rules, a utility's watering restrictions) is phrased as "check
  yours" rather than asserted.
- Consent wording changed, so `SHARE_CONSENT_VERSION` was bumped to `2026-09-03-r2`. A stored
  consent record must never point at text nobody agreed to.

### The product name

Every reference now reads from `NEXT_PUBLIC_APP_NAME`; nothing is hard-coded in a component. The
placeholder is **Home Hub** — "Plano Home Hub" no longer describes the product. Renaming is one
environment variable and a redeploy.

### Migrations

| Migration                     | What it does                                              |
| ----------------------------- | --------------------------------------------------------- |
| `0008_statewide_markets.sql`  | States, markets, provider markets, location trigger, per-metro sponsored cap, migrates the Plano data into Dallas–Fort Worth |
| `0009_directory_markets.sql`  | Public directory and garage-sale views carry markets       |

Nothing was dropped. The old `localities` tables are marked deprecated and retained for one release
so a rollback does not lose the Plano ZIP list.

### What did not change

The three-provider cap, the consent model, credential rules, and every row-level security policy are
untouched. Expanding the map relaxed no guarantee — the authorization suite still passes unmodified
except for fixtures that now need a market.

### Verification

| Check                  | Result                                     |
| ---------------------- | ------------------------------------------ |
| `npm run format:check` | Pass                                       |
| `npm run lint`         | Pass, 0 problems                           |
| `npm run typecheck`    | Pass                                       |
| `npm test`             | Pass — 131 tests (68 unit, 63 integration) |
| `npm run build`        | Pass                                       |

New tests cover the ZIP-to-state boundaries (including El Paso's 885xx block and the two Austin ZIPs
that sit inside Oklahoma's numeric range), that the TypeScript and SQL copies of that rule agree,
that a ZIP/market state mismatch is refused, that the sponsored cap is per metro rather than per
category, and that a provider cannot sponsor a metro it does not serve.

## ZIP lookup and per-metro pages

Two things, pulling the same direction: a homeowner should be able to type a ZIP and see who covers
them, and coverage will not stop at two states.

### ZIP resolution is data, not code

`zip_prefixes` maps a ZIP3 prefix to a state and a metro. ~69 rows for two states rather than the
~3,300 individual ZIPs, because the first three digits of a ZIP already correspond closely to
metropolitan areas — which is exactly the resolution needed.

The previous `zip_state()` hard-coded numeric ranges in SQL, and `lib/config/geography.ts`
hard-coded them again in TypeScript. Both are gone. **Adding a state is now three INSERTs** — the
state, its markets, its prefixes — with no deploy, and an integration test proves it by adding a
fake state, resolving a ZIP in it, deactivating it, and watching resolution stop.

`resolve_zip()` returns state, market and an honest `confidence`: `metro` when the prefix maps to a
named metro, `state` when it falls through to the catch-all. The interface shows that difference
rather than hiding it — a catch-all match is labelled *Approximate* with an invitation to pick a
nearer metro.

Client-side validation no longer decides coverage. It checks ZIP *shape* only; which states are
active is a database fact, and duplicating it into a browser bundle is how a third state ends up
rejected by a stale copy of the rules.

### Category × metro landing pages

`/services/[category]/[market]` — "Plumbers in Dallas–Fort Worth". This is the page local search
actually wants, and the gap the statewide pivot opened: one national category page ranks for
nothing. 350 combinations, prerendered.

Spec §18 warns against doorway pages, and the guard here is real rather than a note: **a page with
no providers in that metro is served `noindex`, and is excluded from the sitemap.** It still exists
and is still useful to a person who navigates to it — it explains the situation and offers the
request form — but it is not offered to a search engine as an answer, because it is not one yet.
Pages earn indexing by having something on them. Today that is 11 of 350.

The category index links to every metro, with a marker on the ones that actually have providers, so
internal links point at pages with content rather than spraying at empty ones.

### Also

- ZIP search on the homepage hero, the providers page and every category page.
- States gained `display_order`, because `coverageLabel()` was sorting alphabetically ("Oklahoma and
  Texas") while the config constant said "Texas and Oklahoma". Ordering should reflect where the
  business operates, which is a judgement rather than a sort.

### Verification

| Check                  | Result                                      |
| ---------------------- | ------------------------------------------- |
| `npm run format:check` | Pass                                        |
| `npm run lint`         | Pass, 0 problems                            |
| `npm run typecheck`    | Pass                                        |
| `npm test`             | Pass — 134 tests (73 unit, 61 integration)  |
| `npm run build`        | Pass — 401 pages                            |

Checked in a browser: `75074` resolves to Dallas–Fort Worth, `74103` to Tulsa, `73942` to *Elsewhere
in Oklahoma* labelled approximate, and `90210` to an honest "we could not place that". A populated
metro page is indexable; an empty one is `noindex, follow` and absent from the sitemap.

## Milestone 4 — Provider onboarding ✅

**Exit criteria: a provider can apply, be reviewed and publish, without public access to private
documents.** Met, and walked end to end in a browser.

### The flow

- [x] Draftable application. One long form rather than a wizard — an applicant is working from
      business records, often across sittings, and a wizard makes it harder to jump to the field you
      have the answer for. Draft-saving requires only a business name, so nothing is lost for want of
      a detail you have not looked up.
- [x] Two schemas, not one flag: a draft holds half-finished work, a submission has to be
      reviewable.
- [x] Credential uploads to the private bucket, with server-side type and size validation and a
      server-generated filename — a client-supplied path is never trusted (spec §12).
- [x] Admin review of the business and each document separately.
- [x] Publishing kept separate from approval.
- [x] Credential expiry reminders and an expiry sweep, on an authenticated cron endpoint.

### A trigger that was blocking the applicant

`guard_provider_privileged_columns` refused *any* change to `application_status` by a non-admin.
Correct for approval — a business must not approve itself — but it also blocked the one transition
an applicant must be able to make: handing a finished draft over for review. Without the fix, an
application could be filled in and never submitted.

`0012` opens exactly two edges for an owner or manager — `draft → pending_review` and
`changes_requested → pending_review` — and nothing else. The reverse is closed too: an application
cannot be pulled back out of review to be edited quietly while a reviewer is looking at it.

### The public wording is validated, not just documented

The credential label is the one place the product makes a claim about a business. Spec §29 says we
must never call a provider licensed, insured, bonded, background-checked or verified unless the
stored review status supports that exact statement — and we do not run those checks.

So the reviewer writes the sentence by hand, and the schema **refuses** wording that overclaims:
"verified", "fully insured", "background-checked", "licensed and insured", "vetted", "guaranteed",
"certified by us", "endorsed". A template was considered and rejected — it would produce a sentence
nobody read before it was published, and the whole point is that a person opened a document and said
what they saw.

Marking a credential anything other than `reviewed` clears the label, so a rejected or expired
document cannot leave a claim standing. The expiry sweep does the same: a sentence saying "reviewed
through June 2027" stops being displayed once that date passes, because it has stopped being true.

### A UI bug the browser walkthrough caught

Entering deliberately overclaiming wording was correctly refused by the server — nothing was stored
— but the reviewer saw **nothing at all**. `ActionForm` rendered `error` and `success` and silently
dropped `fieldErrors`. A silent refusal reads exactly like a silent success, which for credential
wording would leave a reviewer believing they had published a claim they had not. Fixed, and the
message now appears inline.

Worth noting the tests did not catch this: they asserted the schema refuses the wording, which it
did. The gap was between a correct refusal and a person being told about it, and only using the
thing found it.

### Verification

| Check                  | Result                                       |
| ---------------------- | -------------------------------------------- |
| `npm run format:check` | Pass                                         |
| `npm run lint`         | Pass, 0 problems                             |
| `npm run typecheck`    | Pass                                         |
| `npm test`             | Pass — 166 tests (90 unit, 76 integration)   |
| `npm run build`        | Pass                                         |

Walked through in a browser: a pending application appeared in the queue with its agreement record;
overclaiming credential wording was refused with a visible explanation; accurate wording was
accepted; approve-and-publish worked and wrote an audit entry; and the business then appeared on the
public Houston roofing page — which had been `noindex` while empty and became indexable once it had
a provider — and in the ZIP lookup for 77002.

## Live map

A map at `/map` showing garage sales and providers, filterable by ZIP, metro, service and type.

### Providers are opt-in, and that is the whole design

The application form says, in as many words, **"Business address (never published)"**. The privacy
doc commits to it and an integration test enforces it. Plotting every provider would have broken
that promise to every business that had already applied — and a great many trades are run from a
home address, so it would have been publishing people's homes.

So:

| | Where the pin sits | Address shown |
| --- | --- | --- |
| Default (opted out) | Centre of each metro the business serves | None |
| Opted in | The business's own address | Yes |

The opt-in is a checkbox on the application, off unless ticked, with copy that tells a sole trader
to leave it alone. Opting back out **erases** the stored coordinates by trigger rather than merely
hiding them — a latitude sitting in a row we "do not display" is still a stored home address.

Garage sales needed no new privacy work: they already carried rounded public coordinates and exact
private ones, and the view already chose between them by reveal time. The map just draws what that
view returns, so a pin is approximate before reveal and disappears entirely when the sale ends.

### Choices worth recording

**Leaflet and OpenStreetMap, not Mapbox.** No API key, so the map works today rather than waiting on
a plan being bought. `MAP_PROVIDER` remains the switch, and the geocoder already prefers Mapbox when
a token exists.

**The list is the interface; the map is the enhancement.** Spec §17 requires map information to also
be available as a list. Here the list always renders, carries the same pins, and reaches every
destination — and the canvas is `aria-hidden`, because exposing an unusable canvas to a screen
reader is worse than exposing nothing. It also happens to be what a visitor sees first, since
Leaflet cannot render on the server.

**Realtime refreshes rather than patching.** A change event says a row changed, not what its *public
projection* now is — and the projection is where every privacy rule lives. Applying a raw row on the
client would bypass all of them; re-asking the server cannot. Debounced, so a moderator approving
five listings causes one refresh.

**Geocoding degrades rather than blocks.** Nominatim by default (rate-limited and identified per its
usage policy), Mapbox when configured, and null otherwise — in which case the business simply keeps
its metro pin. A slow geocoder must never hold up an approval.

### Verification

| Check                  | Result                                     |
| ---------------------- | ------------------------------------------ |
| `npm run format:check` | Pass                                       |
| `npm run lint`         | Pass, 0 problems                           |
| `npm run typecheck`    | Pass                                       |
| `npm test`             | Pass — 174 tests (90 unit, 84 integration) |
| `npm run build`        | Pass                                       |

Checked in a browser: real OpenStreetMap tiles, 7 pins, no console errors, sales marked
*Approximate* before reveal and providers reading "Serves Dallas–Fort Worth" rather than an address.

### Locations on detail pages

Clicking through to a garage sale or a provider now shows that one location on its own map.

The sale page fetches its pin from the map projection rather than from
`GarageSaleSummary` — that type deliberately has no coordinate field, and a unit test enforces it.
Keeping the structural guarantee was worth more than saving a query, and the view resolves
rounded-versus-exact in SQL, so a detail page cannot show a precise pin early even if it tried. Zoom
follows suit: close in once the address is real, deliberately wide while it is not, so the map does
not imply precision the pin does not have.

A provider that published its address gets one exact pin. One that did not gets a pin at the centre
of **each** metro it serves — which on a profile reads as coverage rather than a precise dot in the
wrong place — with a caption saying so. The demo mechanical business shows two, in Dallas–Fort Worth
and Oklahoma City.

Neither map is the accessible version of anything: the surrounding page already states the location
in words (the "Where" card on a sale, "Areas served" on a profile), so the canvas is `aria-hidden`
and carries a caption explaining what the pin actually means.

## Next up — Milestone 5: garage sales

1. Submission with verification, mirroring the service-request flow.
2. Admin moderation before publication.
3. Address-reveal controls in the poster's hands.
4. Automatic expiry, already enforced on read and by the scheduled job.

## Known limitations and blockers

- **Photo uploads are not wired into the request form.** The private bucket and its policies
  exist and are tested, but an anonymous submitter has no session for RLS to check against, so the
  upload path needs the request to exist first. Deliberately deferred rather than half-built.
- **`/garage-sales/post`, `/report` and `/contact`** are still explicit placeholders, not working
  forms. Milestones 5-7.
- **Credential documents are reviewed outside the app.** The review UI records the outcome, but a
  reviewer currently opens the file through Supabase storage rather than an in-page viewer. The
  signed-URL helper exists; wiring it into the page is a small follow-up.
- **Supabase Realtime must be enabled per table** for live map updates. Without it the map
  still works and simply needs a reload — the status line under it says which is happening.
- **Provider geocoding uses Nominatim by default**, whose usage policy suits occasional lookups at
  approval time rather than bulk work. A Mapbox token switches it automatically.
- **No cron schedule is configured.** `/api/cron/credential-expiry` works and is authenticated, but
  nothing calls it yet — that needs a `vercel.json` cron entry and `CRON_SECRET` set in Vercel.
- **Rate limiting is modest.** A database-backed count per email address per hour, which stops
  casual abuse but not a distributed flood — that belongs at the edge and is a launch task.
- **No email.** Resend is unconfigured, so verification links have nowhere to go yet. The adapter
  will log them locally so flows can be completed without an email account.
- **No payments.** Stripe is unconfigured; `/advertise` shows plans with checkout disabled.
- **Legal pages are unreviewed drafts** and carry a visible banner saying so.
- **Password reset is not built.** Sign-in has no "forgot password" flow yet.
- **Storage uploads are not wired up.** The buckets and their policies exist and are tested; no UI
  writes to them yet.
- **No end-to-end tests.** Playwright is installed but no specs are written — they need real
  workflows first. `npx playwright install` is required before `npm run test:e2e`.
- **No automated accessibility check.** Manual keyboard and accessibility-tree review has been done;
  an axe-based check should land in Milestone 7.
- **`NEXT_PUBLIC_DEMO_MODE=false` is untested.** It should hide the demo banner and leave honest
  empty states; worth verifying before launch.
- **Market coverage is a judgement call.** 37 metros is a reasonable launch set, but it is not
  every city worth naming. Adding one is an admin action, not a deploy.
- **ZIP-to-state is a range check, not a database.** It rejects out-of-region addresses reliably
  but cannot know whether a given five digits were ever assigned. Spec §14 calls for a geocoder;
  this is the documented fallback until one is configured.
- **ZIP resolution is prefix-level, not address-level.** A ZIP3 that straddles a metro boundary
  resolves to the larger side. The interface shows its answer back so it can be corrected, and a
  geocoder would improve it — spec §14 already calls for one.
- **Metro pages have thin content until providers exist.** They are `noindex` and sitemap-excluded
  while empty, which is the honest handling, but the SEO benefit only arrives with supply.

## Documentation deliverables (spec §28)

| File                           | State           |
| ------------------------------ | --------------- |
| `README.md`                    | ✅ Written      |
| `IMPLEMENTATION_STATUS.md`     | ✅ This file    |
| `.env.example`                 | ✅ Written      |
| `docs/INTEGRATIONS.md`         | ✅ Written      |
| `docs/PRIVACY_MODEL.md`        | ✅ Written      |
| `docs/AUTHORIZATION_MATRIX.md` | ✅ Written      |
| `docs/ADMIN_GUIDE.md`          | ⬜ Milestone 4  |
| `docs/LAUNCH_CHECKLIST.md`     | ⬜ Milestone 7  |
| Database migrations            | ✅ Seven applied |
| Seed script                    | ✅ Written      |
