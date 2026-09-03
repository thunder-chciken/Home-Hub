# Authorization matrix

Who may do what, to which entity. This is the specification the Row Level
Security policies in `supabase/migrations/0002_rls_policies.sql` implement, and
the behaviour `tests/integration/authorization.test.ts` proves against the real
database.

**Reading this table is not sufficient.** A row here is a claim; the test suite
is the evidence. If you change a policy, change the test.

## Roles

| Role              | Who                                                              |
| ----------------- | ---------------------------------------------------------------- |
| `anon`            | A logged-out visitor.                                             |
| `homeowner`       | A signed-in resident. The default for every new account.          |
| `provider_member` | A signed-in user linked to one or more businesses via `provider_members`. |
| `admin`           | Staff. Set only by another admin or by a direct database connection. |
| service role      | Server-side code holding `SUPABASE_SERVICE_ROLE_KEY`. Bypasses RLS. |

Two things about the service role are worth stating plainly. It bypasses row
policies but **not** triggers or check constraints, so the business rules in
`0003_business_rules.sql` still hold for it. And it is not an authorization
mechanism: every call site that uses it must do its own check first.

## Legend

| Symbol | Meaning                                        |
| ------ | ---------------------------------------------- |
| ✅     | Allowed                                        |
| ⛔     | Denied                                         |
| 🔸     | Allowed, but only for rows the actor owns      |
| 🔑     | Allowed only through an explicit lead assignment |

---

## Service requests — the strictest boundary

| Action                                  | anon | homeowner | provider_member | admin |
| --------------------------------------- | ---- | --------- | --------------- | ----- |
| Read a request                          | ⛔   | 🔸 own    | 🔑 assigned only | ✅    |
| Read the full address and contact details | ⛔   | 🔸 own    | 🔑 assigned only | ✅    |
| Read the attached photos                | ⛔   | 🔸 own    | 🔑 assigned only | ✅    |
| List all requests                       | ⛔   | 🔸 own    | 🔑 assigned only | ✅    |
| Create a request                        | ⛔¹  | 🔸 own    | 🔸 own          | ✅    |
| Edit / cancel a request                 | ⛔   | 🔸 own    | ⛔              | ✅    |
| Approve or reject a request             | ⛔   | ⛔        | ⛔              | ✅    |
| Assign it to a provider                 | ⛔   | ⛔        | ⛔              | ✅    |

¹ An anonymous visitor submits through a server action that writes with the
service role after email verification, not by writing to the table directly.

**There is no policy anywhere that gives a provider access to the queue.** The
only path is `has_lead_access()`, which requires a row in `lead_assignments`
naming that provider. Revoking the assignment revokes access to the request and
its photos in the same instant.

## Providers

| Action                                   | anon | homeowner | provider_member | admin |
| ---------------------------------------- | ---- | --------- | --------------- | ----- |
| Read a published profile                 | ✅²  | ✅²       | ✅²             | ✅    |
| Read the base `providers` table          | ⛔   | ⛔        | 🔸 own          | ✅    |
| Read legal name / private business address | ⛔   | ⛔        | 🔸 own          | ✅    |
| Edit ordinary profile fields             | ⛔   | ⛔        | 🔸 own          | ✅    |
| Change `application_status`              | ⛔   | ⛔        | ⛔              | ✅    |
| Change `publication_status`              | ⛔   | ⛔        | ⛔              | ✅    |
| Lift a suspension                        | ⛔   | ⛔        | ⛔              | ✅    |
| Change the slug                          | ⛔   | ⛔        | ⛔              | ✅    |
| Add or remove a member                   | ⛔   | ⛔        | ⛔              | ✅    |

² Through the `public_providers` view, which does not contain the legal name,
the private address, or moderation state. The base table has no anonymous
policy at all, so this is structural rather than a matter of which columns the
application happens to select.

## Provider credentials

| Action                                        | anon | homeowner | provider_member | admin |
| --------------------------------------------- | ---- | --------- | --------------- | ----- |
| Read the public "reviewed" sentence            | ✅³  | ✅³       | ✅³             | ✅    |
| Read the credential row                        | ⛔   | ⛔        | 🔸 own          | ✅    |
| Read the identifier / licence number           | ⛔   | ⛔        | 🔸 own          | ✅    |
| Download the document                          | ⛔   | ⛔        | 🔸 own          | ✅    |
| Upload a document                              | ⛔   | ⛔        | 🔸 own          | ✅    |
| Set `review_status` or write the public label  | ⛔   | ⛔        | ⛔              | ✅    |

³ Through `public_provider_credentials`, which exposes only
`(provider_id, credential_type, public_label, expires_at)` for credentials an
admin actually reviewed. There is no path — none — by which a credential
document becomes publicly readable. Approval publishes a sentence, never a file.

## Lead assignments

| Action                                    | anon | homeowner  | provider_member | admin |
| ----------------------------------------- | ---- | ---------- | --------------- | ----- |
| See who received a request                | ⛔   | 🔸 own request | 🔸 own rows | ✅    |
| Create an assignment                      | ⛔   | ⛔         | ⛔              | ✅    |
| Update status / notes                     | ⛔   | ⛔         | 🔸 own rows     | ✅    |
| Change `request_id` or `provider_id`      | ⛔   | ⛔         | ⛔              | ✅    |

At most **three** providers may hold an active assignment on one request. The
cap is a trigger, so it binds the service role too. Declined, lost and closed
assignments release the slot; the row is never deleted, so the record of who
was given access — and the reason — survives.

## Garage sales

| Action                                  | anon | homeowner | provider_member | admin |
| --------------------------------------- | ---- | --------- | --------------- | ----- |
| Read a published, unfinished sale       | ✅⁴  | ✅⁴       | ✅⁴             | ✅    |
| Read the exact address before reveal    | ⛔   | 🔸 own    | ⛔              | ✅    |
| Read the exact address after reveal     | ✅   | ✅        | ✅              | ✅    |
| Read anything about an expired sale     | ⛔   | 🔸 own    | ⛔              | ✅    |
| Create a sale                           | ⛔   | 🔸 own    | 🔸 own          | ✅    |
| Edit / cancel a sale                    | ⛔   | 🔸 own    | ⛔              | ✅    |
| Approve, reject or unpublish            | ⛔   | ⛔        | ⛔              | ✅    |

⁴ Through `public_garage_sales`. The view returns rounded coordinates and a null
address until `address_reveal_at`, and the whole row disappears the moment
`end_at` passes. That decision is made in SQL, not in application code, so a
caller cannot get it wrong.

## Reviews

| Action                        | anon | homeowner            | provider_member    | admin |
| ----------------------------- | ---- | -------------------- | ------------------ | ----- |
| Read published reviews        | ✅   | ✅                   | ✅                 | ✅    |
| Read pending / hidden reviews | ⛔   | 🔸 own               | 🔸 about own business | ✅ |
| Write a review                | ⛔   | 🔸 own, if eligible⁵ | ⛔                 | ✅    |
| Edit a review                 | ⛔   | 🔸 own, while pending | ⛔                | ✅    |
| Post one response             | ⛔   | ⛔                   | 🔸 about own business | ✅ |
| Publish / hide a review       | ⛔   | ⛔                   | ⛔                 | ✅    |

⁵ Eligibility is a trigger, not a convention: a review requires a **completed**
request that this homeowner owned and this provider was assigned to. One review
per (request, provider, homeowner).

## Advertising

| Action                          | anon | homeowner | provider_member | admin |
| ------------------------------- | ---- | --------- | --------------- | ----- |
| Read active plans               | ✅   | ✅        | ✅              | ✅    |
| Read active sponsored placements | ✅  | ✅        | ✅              | ✅    |
| Read own subscription           | ⛔   | ⛔        | 🔸 own          | ✅    |
| Create / activate a placement   | ⛔   | ⛔        | ⛔              | ✅    |
| Record an ad event              | ✅   | ✅        | ✅              | ✅    |
| Read ad events                  | ⛔   | ⛔        | ⛔              | ✅    |

A placement can only become active if the provider is approved **and**
published **and** already offers that category, and only if fewer than five are
active in it. All four conditions are triggers plus a partial unique index, so
two concurrent transactions cannot both claim slot three.

## Operations

| Action                              | anon | homeowner | provider_member | admin |
| ----------------------------------- | ---- | --------- | --------------- | ----- |
| File a report                       | ✅   | ✅        | ✅              | ✅    |
| Read reports                        | ⛔   | 🔸 own    | 🔸 own          | ✅    |
| Resolve a report                    | ⛔   | ⛔        | ⛔              | ✅    |
| Read own notifications              | ⛔   | 🔸 own    | 🔸 own          | ✅    |
| Read the audit log                  | ⛔   | ⛔        | ⛔              | ✅    |
| Read verification tokens            | ⛔   | ⛔        | ⛔              | ⛔⁶   |
| Read Stripe webhook events          | ⛔   | ⛔        | ⛔              | ⛔⁶   |
| Read another user's profile         | ⛔   | ⛔        | ⛔              | ✅    |
| Change own `role` or `status`       | ⛔   | ⛔        | ⛔              | ✅    |

⁶ These two tables have RLS enabled and **no policies at all**, so they are
unreachable for every browser role including an administrator's. Only the
service role touches them.

---

## The guard that holds all of this up

Almost every ✅ in the admin column is gated on `public.is_admin()`, which reads
`profiles.role`. That makes `profiles.role` the most security-sensitive column
in the schema: whoever can write it can grant themselves everything above.

RLS gives a user `UPDATE` on their own profile row so they can edit their
display name — and Postgres RLS has no column-level `WITH CHECK`, so the row
policy cannot express "except this column". A trigger does it instead
(`0005_profile_role_guard.sql`), covering `role`, `status`, `email` and the
verification timestamps.

That trigger was itself broken on first write, and the integration suite caught
it. Every guard began with `if is_admin() or is_privileged_connection()`, and
`is_privileged_connection()` tested `current_user` — which, inside a
`SECURITY DEFINER` function, is the function's *owner*, not the caller. It
returned true for everyone, so every guard returned early without checking
anything. `0006_fix_privileged_connection_check.sql` judges the caller by the
request's JWT role claim and `session_user`, neither of which `SECURITY DEFINER`
rewrites, and drops `SECURITY DEFINER` from the guards entirely.

The lesson generalises: **do not use `current_user` for authorization inside a
`SECURITY DEFINER` function.** The tests are what turned that from an assumption
into a fact.

## Verifying

```bash
npm run test:integration
```

32 assertions covering every requirement in spec §13. They run against the
configured Supabase project and skip — loudly — when none is set, because a
silently-skipped authorization test is worse than no test.
