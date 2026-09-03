# Integrations

Every third-party service is optional. The app is designed to boot, build and be navigated with
an empty `.env.local`, so a new contributor can be productive before any account exists.

Configuration is validated once at startup by `lib/env/client.ts` and `lib/env/server.ts`. Both
treat an empty string in a `.env` file as "not set", so a variable left blank behaves exactly
like a variable that was never written. Invalid configuration fails loudly at startup rather
than producing confusing behaviour later.

## Deciding whether something is configured

Never read `process.env` directly outside `lib/env/`. Branch on the `features` object exported
from `lib/env/server.ts`:

```ts
import { features } from "@/lib/env/server";

if (!features.email) {
  // fall back to the local behaviour documented below
}
```

| Feature flag       | True when                                                  |
| ------------------ | ---------------------------------------------------------- |
| `database`         | Supabase URL **and** anon key are set                      |
| `databaseAdmin`    | Supabase URL **and** service-role key are set              |
| `payments`         | Stripe secret key **and** publishable key are set          |
| `paymentWebhooks`  | Stripe secret key **and** webhook signing secret are set   |
| `email`            | Resend API key **and** a `EMAIL_FROM` sender are set       |
| `maps`             | `MAP_PROVIDER=mapbox` with a token, or `MAP_PROVIDER=google` |
| `scheduledJobs`    | `CRON_SECRET` is set (minimum 16 characters)               |

---

## Supabase — database, auth and storage

**Variables:** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (public);
`SUPABASE_SERVICE_ROLE_KEY` (server-only).

**When absent:** data-backed pages render an explicit "not configured" state instead of
crashing, and authentication routes are disabled. Milestone 1 renders from in-repo demo fixtures
and therefore needs no database at all.

**Security notes**

- The anon key is designed to be public. Row Level Security is the real authorization boundary,
  not the key.
- The service-role key **bypasses RLS**. It may only be used in server-side code reached through
  an explicit admin or scheduled-job authorization check, and must never appear in a client
  bundle. `lib/env/server.ts` imports `server-only` so an accidental client import is a build
  error.
- Storage buckets are split by sensitivity (spec §12). Credential documents and service-request
  images are private and are only ever served through short-lived signed URLs.

**Status:** not yet wired up. Lands in Milestone 2.

---

## Stripe — subscriptions and sponsored placements

**Variables:** `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` (server-only);
`NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` (public).

**When absent:** `/advertise` still lists the plans, but checkout buttons render disabled with
an explanation rather than failing on click. The webhook route rejects every request.

**Rules**

- Test mode only during development — use `sk_test_…` and `pk_test_…` keys.
- Card details are never collected by this application. Use Stripe Checkout and the Billing
  Portal.
- Webhook signatures are verified on every request, and processing is idempotent: each
  `stripe_event_id` is recorded in `stripe_webhook_events` and replays are no-ops.
- **A successful payment never publishes an unapproved provider.** Subscription state controls
  *eligibility* for a sponsored slot; admin approval remains a separate, required gate.

Local webhook forwarding:

```bash
stripe listen --forward-to localhost:3000/api/stripe/webhook
```

**Status:** not yet wired up. Lands in Milestone 6.

---

## Resend — transactional email

**Variables:** `RESEND_API_KEY`, `EMAIL_FROM` (both server-only).

**When absent:** emails are still composed and are written to the server log instead of being
sent, including any verification link. Local flows — including email verification — can
therefore be completed end to end with no email account.

**Rules**

- Transactional consent is not marketing consent. Marketing email requires its own separate,
  unchecked opt-in and its own unsubscribe handling.
- Recipient addresses and verification tokens are redacted from production logs.

**Status:** not yet wired up. Lands in Milestone 3.

---

## Maps and geocoding

**Variables:** `MAP_PROVIDER` (`mapbox` | `google` | `none`, server-only);
`NEXT_PUBLIC_MAPBOX_TOKEN` (public).

**When absent (`none`, the default):**

- The garage-sale map is replaced by the equivalent accessible list view. The list is always
  rendered regardless of provider, because map information must also be available as a list
  (spec §17) — the map is an enhancement, never the only route to the data.
- Address validation falls back to the seeded Plano ZIP allowlist. Entries that cannot be
  confidently resolved are flagged for admin review rather than silently accepted or rejected
  (spec §14).

**Privacy note:** exact garage-sale coordinates are stored privately. Public map output uses
rounded coordinates until the poster's configured reveal time, and the exact address is removed
from public output once the sale expires.

**Status:** adapter interface not yet written. Lands in Milestone 5.

---

## Scheduled jobs

**Variable:** `CRON_SECRET` (server-only, minimum 16 characters).

**When absent:** every `/api/cron/*` endpoint refuses all requests. Nothing expires
automatically, which is acceptable locally but must be configured before launch.

Generate a secret with:

```bash
openssl rand -hex 32
```

Jobs must be **idempotent** and **authenticated** — running one twice must be indistinguishable
from running it once. Planned jobs (spec §22): expiring garage sales and stripping their exact
addresses, activating and expiring sponsored placements, sending credential-expiration
reminders, cleaning abandoned verification tokens, and optional retention cleanup.

**Status:** not yet wired up. Lands in Milestone 5.

---

## Analytics and monitoring

For the MVP, events are written to a first-party `ad_events` table. There is no third-party
analytics script and no fingerprinting. Raw form content is never copied into analytics events,
and impression or click data is never manufactured. An external analytics adapter and an
optional Sentry adapter may be added later behind the same pattern used above.
