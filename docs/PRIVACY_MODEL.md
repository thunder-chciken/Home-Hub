# Privacy model

What this product stores, who can see it, and where each boundary is actually
enforced. `docs/AUTHORIZATION_MATRIX.md` covers *who may do what*; this document
covers *what exists in the first place* and why it is shaped the way it is.

## The design rule

Wherever possible, a privacy guarantee is made **structural rather than
conditional**. A conditional guarantee is a filter someone has to remember to
apply; a structural one is a shape that has nowhere to put the secret.

Three examples, in increasing order of strength:

1. **Conditional** — "the application never selects `address_line1` for
   anonymous visitors." One careless `select *` breaks it.
2. **Policy-enforced** — "row-level security denies anonymous reads of
   `garage_sales`." Better: the database refuses. But a new policy added later
   could widen it.
3. **Structural** — "anonymous reads go through `public_garage_sales`, a view
   that does not contain `address_line1` at all." There is no column to leak,
   whatever anyone selects.

The product uses (3) for its two most sensitive public surfaces, and (2)
everywhere else.

---

## Service requests

A service request is the most sensitive object in the product: it pairs a
person's home address and phone number with a statement about their house.

**It is never a public page.** There is no route that renders one for an
anonymous visitor, and no policy that would allow it.

| Field                                   | Visible to                                        |
| --------------------------------------- | ------------------------------------------------- |
| Category, title, description            | Homeowner, admins, assigned providers             |
| Street address                          | Homeowner, admins, assigned providers             |
| ZIP code                                | Homeowner, admins, assigned providers             |
| Name, email, phone                      | Homeowner, admins, assigned providers             |
| Photos                                  | Homeowner, admins, assigned providers             |
| Consent record (text version, timestamp) | Homeowner, admins                                |
| Which providers received it, and when   | Homeowner, admins                                 |

"Assigned providers" means at most three, and means a row exists in
`lead_assignments`. Access is derived from that row, so it is granted and
revoked atomically with the assignment itself — including access to the photos
in storage, whose policy asks the same question.

### Contact details are snapshotted

`contact_name`, `contact_email` and `contact_phone` are copied onto the request
at submission rather than joined from the profile. If the homeowner later
changes their phone number, what the provider was told does not silently
change underneath them, and the record of what was actually shared stays
accurate.

### Consent is recorded, not assumed

`share_consent_at` and `share_consent_version` record that the homeowner agreed
to share with up to three providers, and which wording they agreed to. A check
constraint refuses to move a request into `approved`, `matched`, `in_progress`
or `completed` without it.

`marketing_consent_at` is a separate column, defaulting to null, collected by a
separate unchecked box. Transactional consent is never treated as marketing
consent.

---

## Garage sales

Posting a garage sale means publishing your home address to strangers. The
model treats the address as a timed release rather than a field.

Stored privately from the moment of submission:

- `address_line1`, `address_line2`
- `exact_latitude`, `exact_longitude`

Stored for public use:

- `neighborhood`, `zip_code`
- `public_latitude`, `public_longitude` — rounded to roughly a block

The public view resolves the release in SQL:

```sql
case when now() >= s.address_reveal_at then s.address_line1 else null end
```

and the whole row is filtered out once `end_at` passes. So:

- Before reveal: an approximate area, and nothing that locates a house.
- After reveal, during the sale: the exact address.
- After the sale ends: nothing at all. The listing 404s, drops out of the
  sitemap, and is `noindex`.

The poster chooses `address_reveal_at`; the default is shortly before the sale
starts, so an address is not advertised days in advance.

### Two independent expiries

`expire_finished_garage_sales()` runs on a schedule, marks finished sales
expired and **erases** the exact address and coordinates. But the public view
already excludes finished sales on its own. That redundancy is deliberate: a
missed cron run must not be able to expose an address. One mechanism is the
cleanup, the other is the guarantee.

---

## Provider credentials

A provider uploads licences, insurance certificates and bonds. These are
operational documents containing policy numbers and, often, personal details.

**No credential document is ever published.** Not after approval, not for a
verified business, not at any moderation state. Approval produces a *sentence*:

> Insurance document reviewed through June 2027

`public_provider_credentials` exposes exactly four columns —
`provider_id`, `credential_type`, `public_label`, `expires_at` — and only for
credentials an admin actually reviewed. `document_path`, `identifier` and
`review_notes` are not in the view.

A check constraint refuses a `public_label` on a credential that has not been
reviewed, and a trigger refuses to let the provider write its own review status
or label. What the public reads is therefore always an administrator's
statement about a document they opened, never a business's claim about itself.

### Why there is no "verified" badge

A single badge spanning licensing, insurance, background checks and workmanship
would assert far more than we check. `docs/` and the trust-and-safety page state
precisely what each label means and, just as importantly, what we do not check:
no criminal background checks, no verification with licensing authorities, no
confirmation that a policy is still in force today, no inspection of anyone's
work.

---

## Storage

Four buckets, all private:

| Bucket                  | Contents                | Readable by                                  |
| ----------------------- | ----------------------- | -------------------------------------------- |
| `provider-media`        | Logos, gallery images   | The owning business, admins                  |
| `provider-credentials`  | Licences, certificates  | The owning business, admins                  |
| `service-request-media` | Homeowner photos        | Homeowner, admins, assigned providers        |
| `garage-sale-media`     | Sale photos             | The poster, admins                           |

Public delivery is by short-lived signed URL, minted server-side after checking
that the object is genuinely publishable.

**Why not a public bucket for approved images?** Because two of the four rules
are conditional over time — "public only after moderation", "public only while
the listing is active" — and a public bucket cannot express a condition. A file
placed in one stays reachable at a guessable URL after the sale ends. Signed
URLs cost CDN caching and buy the ability to stop serving something.

Object ownership is derived from the path (`<entity-id>/<random>.<ext>`), read
by the policy, rather than from a column a client could set.

---

## Analytics

`ad_events` records impressions and clicks so advertisers get an honest report.

- No raw form content is ever copied into an event.
- No user identifier is stored; `session_key` is a rotating salted value that
  cannot be resolved back to a person.
- No fingerprinting.
- Impression and click data is never manufactured.

---

## Email

Transactional messages — verification, request received, provider assigned —
are part of using the service. Marketing requires its own unchecked opt-in
(`profiles.marketing_opt_in_at`) and its own unsubscribe handling. Agreeing to
one never enrols anyone in the other.

`notifications` keeps `to_email` for messages sent to an address with no account
yet, such as the verification email for an anonymous request.

---

## Audit

`audit_logs` records privileged actions: approvals, suspensions, assignments,
credential reviews, advertising changes. Before/after snapshots exclude secrets
and file contents — redaction happens in the application before the write, since
the log is itself readable by admins.

Notably, the log records **why** a provider was given access to a request
(`lead_assignments.assignment_reason`), and that record is available to the
homeowner.

---

## Retention — not yet decided

**This is an open gap, not an oversight to be discovered later.**

The product does not yet define how long it keeps:

- closed and cancelled service requests, and their photos
- credential documents for rejected or departed providers
- expired garage sales beyond the address erasure already implemented
- notification bodies
- audit log entries

A specific schedule must be set, implemented as scheduled jobs, and reviewed by
a qualified Texas attorney before launch. Until then, no retention promise is
made anywhere in the product, and the draft privacy policy says exactly that
rather than inventing a period.

---

## What we do not do

- We do not publish a homeowner's service request.
- We do not share a request with more than three providers.
- We do not sell homeowner information to unrelated businesses.
- We do not let a provider read a request that was not assigned to it.
- We do not publish credential documents.
- We do not expose an exact garage-sale address before the poster's reveal time,
  or at all after the sale ends.
- We do not create fake reviews, ratings, providers or resident addresses.

Each of these is covered by an assertion in
`tests/integration/authorization.test.ts` or `tests/unit/`, not just by this
document.
