# Plano Home Hub — Product and Engineering Build Specification

> **Handoff document for Codex, Claude Code, or another coding agent**
>
> Build a production-ready MVP for a Plano, Texas–only marketplace that connects homeowners with local home-service providers, supports paid sponsored placements, and lets residents post local garage sales.

---

## 1. Your Role

Act as the lead product engineer and UX designer for this project. Build the application described below, not merely a static mockup.

If an existing repository is provided:

1. Inspect the codebase, package manager, configuration, database setup, and existing conventions before changing anything.
2. Preserve working functionality and unrelated user changes.
3. Reuse the existing stack when it can support the requirements cleanly.
4. Document any material deviation from this specification.

If starting from an empty directory, use the recommended stack in this document.

Work milestone by milestone. After each milestone:

- Run linting, type checks, tests, and the production build.
- Fix errors before continuing.
- Update the project README and implementation checklist.
- Commit the work when Git is available and the environment permits it.

Do not invent business claims, provider credentials, testimonials, licenses, or endorsements. Seed content must be visibly labeled as demo content.

---

## 2. Product Summary

**Working name:** Plano Home Hub  
**Launch market:** Plano, Texas only  
**Primary audience:** Plano homeowners and local home-service providers  
**Secondary audience:** Other Plano businesses interested in local advertising

### Core promise

> Tell us what your Plano home needs, and we’ll connect you with up to three relevant local providers.

### Product pillars

1. Homeowners submit private home-service requests.
2. Approved local providers maintain public profiles and receive relevant leads.
3. Providers can purchase one of five clearly labeled sponsored positions on a service-category page.
4. Plano residents can post time-limited garage-sale listings.
5. Administrators review providers, credentials, service requests, advertisements, and garage sales.

### What this product is not

- It is not a nationwide directory.
- It is not an open social network.
- It is not a public forum or unmoderated community board.
- It does not guarantee or certify the quality of a provider’s work.
- It does not publish a homeowner’s service-request address or contact details.
- It does not sell homeowner information to unrelated businesses.

---

## 3. MVP Scope

### Required for the first working release

- Responsive public website
- Plano-only service-category directory
- Ten initial home-service categories
- Search/browse services
- Homeowner service-request form with optional images
- Email verification or secure confirmation flow for service requests
- Provider application form with credential uploads
- Admin approval and moderation workflow
- Public provider profile pages
- Five sponsored slots per category
- Free, Professional, and Featured Sponsor provider plans
- Stripe test-mode subscription/checkout foundation
- Garage-sale submission, moderation, browsing, and automatic expiration
- Homeowner, provider, and administrator dashboards
- Transactional email foundation
- Basic event/click analytics
- Privacy, terms, advertising disclosure, trust and safety, and reporting pages
- Accessible, mobile-first UI
- Demo seed data clearly marked as fictional

### Explicitly postpone until after MVP

- Public community forum or comments
- Native iOS/Android apps
- Provider bidding on leads
- Pay-per-click ad auctions
- Real background-check integrations
- Automated government-license verification
- SMS messaging unless credentials and consent language are already available
- Expansion outside Plano
- AI-generated provider rankings
- Public display of homeowner service requests

---

## 4. Recommended Technical Stack

Use current stable releases unless the existing repository requires otherwise.

| Area | Recommended choice |
|---|---|
| Application | Next.js with App Router and TypeScript |
| Styling | Tailwind CSS plus a small token-based design system |
| Components | Accessible primitives such as shadcn/ui or Radix UI |
| Database | PostgreSQL through Supabase |
| Authentication | Supabase Auth |
| File storage | Supabase Storage with private buckets where required |
| Payments | Stripe Checkout, Billing, and webhooks in test mode |
| Email | Resend with React Email templates |
| Maps | Mapbox or Google Maps behind an adapter |
| Forms | React Hook Form plus Zod validation |
| Testing | Vitest, React Testing Library, and Playwright |
| Hosting | Vercel |
| Monitoring | Structured server logs; optional Sentry adapter |
| Analytics | First-party event table for MVP; optional external analytics adapter |

### Engineering rules

- Enable TypeScript strict mode.
- Use server components by default and client components only where interaction requires them.
- Keep privileged database operations server-side.
- Validate every input on both client and server.
- Use Row Level Security for all user-owned or private data.
- Store money in integer cents.
- Store timestamps in UTC and render them in the appropriate local timezone.
- Use environment variables for secrets; include only safe placeholders in `.env.example`.
- Never commit live credentials.
- Make integrations replaceable through small service adapters.
- Use database migrations and checked-in seed scripts.

---

## 5. User Roles and Permissions

### Visitor

- Browse categories, approved provider profiles, and active garage sales.
- Search and filter public content.
- Submit a service request after verification.
- Begin provider registration.
- Submit a garage sale after verification.
- Report a listing or provider.

### Homeowner

- Manage their account and contact preferences.
- Create, view, edit, cancel, and close their own service requests.
- View which providers received a request.
- Save providers and garage sales.
- Manage their own garage-sale listings.
- Leave a review only after a completed service workflow.

### Provider member

- Manage one or more authorized business profiles.
- Select offered services and Plano service areas.
- Upload credentials and proof-of-insurance documents.
- View only leads explicitly assigned to their business.
- Update lead status.
- View plan, billing status, and basic performance analytics.
- Never see unassigned service requests.

### Administrator

- Review, approve, reject, suspend, and restore providers.
- Review credential documents without making unsupported verification claims.
- Moderate service requests and garage sales.
- Assign requests to no more than three relevant providers.
- Manage categories, plan configuration, sponsored inventory, and campaigns.
- Review reports and complaints.
- View an audit log of privileged actions.

---

## 6. Initial Service Categories

Create these ten active categories in seed data:

1. Air Conditioning & Heating
2. Electrical
3. Plumbing
4. Roofing
5. Lawn Care & Landscaping
6. Garage Doors
7. Handyman & Remodeling
8. Painting
9. Junk Removal
10. Pest Control

Each category needs:

- Name
- URL slug
- Short description
- Icon identifier
- Display order
- Active/inactive state
- SEO title and meta description fields
- Sponsor inventory capped at five active category placements

Do not create thin ZIP-code landing pages. Use one strong Plano page per category for MVP.

---

## 7. Information Architecture and Routes

Routes may be adjusted to match framework conventions, but preserve the information architecture.

### Public routes

| Route | Purpose |
|---|---|
| `/` | Homepage |
| `/services` | All service categories |
| `/services/[category-slug]` | Category landing page |
| `/request-service` | Multi-step homeowner request form |
| `/providers` | Approved provider directory |
| `/providers/[provider-slug]` | Public provider profile |
| `/providers/apply` | Provider application |
| `/garage-sales` | Active garage-sale map/list |
| `/garage-sales/[listing-slug]` | Garage-sale detail page |
| `/garage-sales/post` | Garage-sale submission |
| `/advertise` | Advertising plans and inquiry/checkout |
| `/how-it-works` | Homeowner and provider explanation |
| `/trust-and-safety` | Verification definitions and safety guidance |
| `/report` | Report provider, ad, or listing |
| `/about` | Mission and Plano-only positioning |
| `/contact` | Contact form |
| `/privacy` | Privacy policy placeholder |
| `/terms` | Terms placeholder |
| `/advertising-disclosure` | Sponsored placement disclosure |
| `/provider-agreement` | Provider agreement placeholder |
| `/garage-sale-rules` | Garage-sale posting rules |
| `/sign-in` | Authentication |

### Authenticated routes

| Route | Purpose |
|---|---|
| `/dashboard` | Role-aware dashboard redirect/overview |
| `/dashboard/homeowner/requests` | Homeowner requests |
| `/dashboard/homeowner/garage-sales` | Homeowner garage sales |
| `/dashboard/homeowner/saved` | Saved providers and sales |
| `/dashboard/provider/profile` | Provider profile editor |
| `/dashboard/provider/credentials` | Credential management |
| `/dashboard/provider/leads` | Assigned leads only |
| `/dashboard/provider/advertising` | Plan, placements, and analytics |
| `/dashboard/admin` | Operations overview |
| `/dashboard/admin/providers` | Provider approvals |
| `/dashboard/admin/requests` | Request moderation and assignment |
| `/dashboard/admin/garage-sales` | Garage-sale moderation |
| `/dashboard/admin/advertising` | Plans, subscriptions, and sponsor inventory |
| `/dashboard/admin/reports` | Complaints and reports |
| `/dashboard/admin/categories` | Category management |
| `/dashboard/admin/audit-log` | Privileged action history |

---

## 8. Homepage UX

Build the homepage in this order:

1. **Header** — logo/wordmark, Find a Service, Garage Sales, For Providers, Advertise, Sign In, and primary Request Service button.
2. **Hero** — headline “Plano’s Local Home-Service Connection,” short supporting copy, category search, Request Service CTA, and Find a Provider secondary action.
3. **Popular Services** — six prominent categories with a link to all services.
4. **How It Works** — Describe the job, connect with up to three Plano providers, choose who works for you.
5. **Featured Plano Providers** — sponsored cards labeled “Sponsored.”
6. **Garage Sales This Weekend** — upcoming cards plus map/list link.
7. **Why Plano Home Hub** — local focus, limited lead sharing, moderated profiles, and simple requests.
8. **Advertise to Plano Homeowners** — provider/local-business CTA.
9. **Recent Reviews** — only verified workflow reviews; use a demo-state placeholder until real reviews exist.
10. **Footer** — navigation, policies, contact, advertising disclosure, and copyright.

### Homepage content principles

- Use “Plano, Texas” naturally and accurately.
- Do not say “best,” “top-rated,” “fully verified,” or similar unsupported language.
- Sponsored content must never look organic.
- Show polished empty states if no real providers, reviews, or garage sales exist.
- Never publish fake reviews to make the site look populated.

---

## 9. Core Workflows

### 9.1 Homeowner service request

Use a short, mobile-friendly multi-step form.

Collect:

- Service category
- Project title
- Description
- Up to five optional photos
- Plano address or ZIP code
- Optional neighborhood
- Preferred service date or flexible timing
- Urgency: flexible, soon, urgent
- Name
- Email
- Phone
- Preferred contact method
- Consent to share the request with up to three matched providers
- Separate, unchecked marketing-consent field

Workflow:

1. User submits the request.
2. Server validates the address/ZIP as Plano-compatible.
3. User verifies email through a time-limited link or authenticated session.
4. Request enters `pending_review`.
5. Admin approves or rejects it.
6. Admin or a deterministic matching service assigns zero to three approved providers.
7. Each assigned provider receives a notification.
8. Provider can accept, decline, or mark contact progress.
9. Homeowner can close or cancel the request.
10. A completed request can unlock one review per assigned/selected provider.

Privacy requirements:

- The request is never a public page.
- Full address, name, email, phone, and images are visible only to the homeowner, authorized admins, and assigned providers as necessary.
- Record when and why each provider received access.
- Do not send a request to more than three providers.

### 9.2 Provider application

Collect:

- Legal business name
- Public business name
- Owner/primary contact
- Business phone and email
- Website and social links
- Business address
- Years in business
- Years of relevant experience
- Plano ZIP codes/neighborhoods served
- Services offered
- Hours and after-hours availability
- Payment methods
- Financing availability
- Business description
- Logo and project photos
- License numbers where applicable
- Certifications and expiration dates
- Proof-of-insurance document and expiration date
- Bonding information where relevant
- Professional associations
- References
- Warranty information
- Agreement acceptance with timestamp/version

Workflow:

1. Applicant creates or verifies an account.
2. Application can be saved as a draft.
3. Submission enters `pending_review`.
4. Admin reviews the business and individual credential records.
5. Admin marks each item using precise statuses such as `submitted`, `reviewed`, `expired`, `rejected`, or `not_provided`.
6. If approved, the public profile can be published.
7. Expiring credentials generate reminders and an admin warning.

Never expose private credential documents publicly. Public badges must state exactly what was reviewed, for example “Insurance document reviewed through June 2027.” Do not use a blanket “verified provider” badge.

### 9.3 Lead assignment

For MVP, use admin-assisted matching with a deterministic recommendation list.

Eligibility filters:

- Provider is approved and active.
- Provider offers the requested category.
- Provider serves the request ZIP code.
- Provider is allowed to receive leads under its current plan/status.
- Provider has not been suspended.

Recommended ordering can consider:

- Category match
- Service-area match
- Current lead load
- Responsiveness
- Round-robin fairness
- Active paid plan where contractually appropriate

Payment must never override basic eligibility. Sponsored placement on a public page does not guarantee lead assignment. Admin must confirm assignments, and no more than three may be active per request.

### 9.4 Garage-sale submission

Collect:

- Sale title
- Plano address
- Neighborhood
- Start/end dates
- Daily hours
- Description
- Item categories
- Up to ten photos
- Optional rain date
- Accepted payment methods
- Parking/access notes
- Optional public contact method

Workflow and privacy:

- Require verified user or verified email.
- Enter `pending_review` before publication.
- Geocode only after submission.
- Store exact coordinates privately; public map coordinates may be rounded until the configured reveal time.
- Allow the poster to choose when the exact address becomes visible, with a safe default shortly before the sale.
- Automatically mark the listing expired immediately after the end time.
- Remove exact address from public output after expiration.
- Provide report and moderation actions.

Browsing filters:

- This weekend
- Date
- Neighborhood
- Item category
- List/map view

### 9.5 Sponsored provider placements

Each category has at most five active sponsored provider slots at one time.

Rules:

- Only approved, active providers eligible for the category can occupy its sponsored slots.
- Every sponsored card must display “Sponsored.”
- Store start/end dates, billing/subscription reference, display order, and status.
- Prevent overlapping inventory beyond five active placements at the database/service layer.
- Record impressions, profile clicks, phone clicks, website clicks, and quote-request starts.
- Do not manufacture impression or click data.
- Category sponsorship affects presentation only; it does not imply endorsement.

### 9.6 Reviews

- Only allow a homeowner to review a provider after a completed request association.
- One review per homeowner/request/provider combination.
- Ratings use a 1–5 scale with written comments optional.
- Reviews enter moderation before publication.
- Providers may post one response.
- Preserve an audit record when content is hidden.
- Do not accept anonymous public reviews during MVP.

---

## 10. Provider Plans and Payments

Make plan benefits configurable in the database or application configuration. Use these as initial test-mode defaults:

### Free Listing

- Basic company information
- One service category
- Limited gallery
- Standard directory placement
- No guaranteed leads

### Professional Listing

- Suggested test price: $79/month
- Multiple categories
- Enhanced profile and larger gallery
- Lead notifications
- Reviews
- Basic analytics

### Featured Sponsor

- Suggested test price: $199/month per category
- One sponsored category position, subject to inventory
- Enhanced profile
- Lead notifications
- Performance report
- Clearly labeled Sponsored placement

Pricing is provisional. Display an “introductory pricing” or configurable label rather than hard-coding unsupported permanent promises.

Stripe requirements:

- Use test mode during development.
- Use Stripe Checkout or Billing Portal rather than collecting card data directly.
- Verify webhook signatures.
- Make webhook processing idempotent.
- Persist Stripe customer, subscription, price, and event identifiers.
- Keep application access synchronized with subscription state.
- Gracefully handle canceled, past-due, incomplete, and trialing states.
- A payment must not automatically publish an unapproved provider.

---

## 11. Data Model

Implement normalized PostgreSQL tables with UUID primary keys unless an existing convention is stronger. Include `created_at` and `updated_at` where applicable.

### Identity and authorization

#### `profiles`

- `id` — references auth user
- `display_name`
- `email`
- `phone`
- `role` — homeowner, provider_member, admin
- `email_verified_at`
- `phone_verified_at`
- `status` — active, suspended, deleted

#### `provider_members`

- `provider_id`
- `user_id`
- `member_role` — owner, manager, staff

### Providers

#### `providers`

- `id`, `slug`
- `legal_name`, `public_name`
- `primary_contact_name`
- `public_phone`, `public_email`, `website_url`
- Private business-address fields
- `years_in_business`, `years_experience`
- `description`
- `logo_path`
- `hours_json`
- `emergency_available`
- `payment_methods_json`
- `financing_available`
- `warranty_information`
- `application_status` — draft, pending_review, changes_requested, approved, rejected
- `publication_status` — draft, published, suspended, archived
- `approved_at`, `approved_by`

#### `provider_services`

- `provider_id`, `category_id`
- `description`
- `is_primary`

#### `provider_service_areas`

- `provider_id`
- `zip_code`
- Optional neighborhood/service-radius metadata

#### `provider_media`

- `provider_id`
- Private storage reference until approved
- `media_type`, `alt_text`, `display_order`, `moderation_status`

#### `provider_credentials`

- `provider_id`
- `credential_type`
- `name`, `identifier`
- `issuing_authority`
- `issued_at`, `expires_at`
- Private document storage reference
- `review_status`
- `reviewed_at`, `reviewed_by`
- Public-safe verification label

### Services and leads

#### `service_categories`

- `id`, `name`, `slug`, `short_description`
- `icon_key`, `display_order`, `is_active`
- `seo_title`, `seo_description`

#### `service_requests`

- `id`, `homeowner_id`, `category_id`
- `title`, `description`
- Private address fields, `zip_code`, optional `neighborhood`
- `preferred_date`, `urgency`
- Private contact snapshot and preferred contact method
- Consent timestamps and consent-text version
- `status` — draft, pending_verification, pending_review, approved, matched, in_progress, completed, canceled, rejected
- `verified_at`, `closed_at`

#### `service_request_media`

- `request_id`
- Private storage reference
- `media_type`, `sort_order`

#### `lead_assignments`

- `request_id`, `provider_id`
- `assigned_by`, `assigned_at`
- `status` — assigned, viewed, accepted, declined, contacted, won, lost, closed
- `first_viewed_at`, `responded_at`
- Unique constraint on request/provider
- Service-layer or database enforcement of maximum three active assignments per request

### Reviews and saved items

#### `reviews`

- `request_id`, `provider_id`, `homeowner_id`
- `rating`, `comment`
- `status` — pending, published, hidden, rejected
- `provider_response`, `provider_responded_at`
- Unique request/provider/homeowner constraint

#### `saved_providers`

- `user_id`, `provider_id`

#### `saved_garage_sales`

- `user_id`, `garage_sale_id`

### Garage sales

#### `garage_sales`

- `id`, `owner_id`, `slug`, `title`, `description`
- Private exact-address fields
- `neighborhood`
- Private exact coordinates plus public rounded coordinates
- `start_at`, `end_at`, optional `rain_date`
- `address_reveal_at`
- `payment_methods_json`, `access_notes`
- Optional public contact field
- `status` — draft, pending_review, published, rejected, canceled, expired
- `published_at`, `expired_at`

#### `garage_sale_media`

- `garage_sale_id`
- Storage reference, `alt_text`, `display_order`, `moderation_status`

#### `garage_sale_categories`

- `id`, `name`, `slug`

#### `garage_sale_category_links`

- `garage_sale_id`, `category_id`

### Advertising and billing

#### `plans`

- `id`, `name`, `slug`
- `price_cents`, `billing_interval`
- `features_json`, `is_active`
- `stripe_price_id`

#### `provider_subscriptions`

- `provider_id`, `plan_id`
- Stripe customer/subscription references
- `status`, `current_period_start`, `current_period_end`, `cancel_at_period_end`

#### `sponsored_placements`

- `provider_id`, `category_id`
- `subscription_id`
- `starts_at`, `ends_at`
- `display_order`
- `status` — reserved, active, paused, expired, canceled
- Enforce no more than five simultaneously active placements per category

#### `ad_events`

- `placement_id`
- `event_type` — impression, profile_click, phone_click, website_click, quote_start
- `occurred_at`
- Anonymous session key or privacy-safe attribution fields
- Request/user identifiers only when legally and operationally appropriate

### Moderation and operations

#### `reports`

- Reporter identity/contact where available
- `subject_type`, `subject_id`
- `reason`, `details`
- `status`, `resolved_at`, `resolved_by`

#### `notifications`

- `user_id`, `type`, `subject`, `body`
- `channel`, `status`, `sent_at`, `read_at`

#### `audit_logs`

- `actor_user_id`
- `action`
- `entity_type`, `entity_id`
- Before/after metadata with secrets and sensitive files excluded
- `created_at`

#### `stripe_webhook_events`

- `stripe_event_id` unique
- `event_type`, `processed_at`, `status`, error summary

Add indexes for slugs, public statuses, category relationships, ZIP codes, time windows, subscription states, moderation queues, and foreign keys used in dashboard queries.

---

## 12. Storage and Privacy

Create separate storage buckets or equivalent access policies:

| Bucket | Access |
|---|---|
| Provider logos/approved gallery | Public only after moderation |
| Provider credential documents | Private; provider owners and admins only |
| Service-request images | Private; homeowner, admins, and assigned providers only |
| Garage-sale images | Public only while the approved listing is active |

Requirements:

- Validate MIME type, extension, and file size.
- Generate unique server-side filenames.
- Do not trust client-provided paths.
- Use signed, expiring URLs for private content.
- Strip metadata from public images when practical.
- Provide deletion/retention hooks.
- Never expose private bucket paths in public API payloads.

---

## 13. Authorization and Security

Implement and test all of the following:

- Row Level Security policies for every exposed table.
- Server-side role checks for every dashboard and mutation.
- Object-level authorization, not merely hidden UI buttons.
- CSRF-safe server actions/routes.
- Rate limits for forms, login attempts, reports, and analytics events.
- CAPTCHA adapter for anonymous high-risk forms.
- Zod validation and output encoding.
- Parameterized database access.
- Secure upload validation.
- Signed and idempotent payment webhooks.
- Time-limited verification and password-reset links.
- Safe redirect allowlist.
- Sensitive values redacted from logs.
- Audit entries for approvals, suspensions, assignments, credential reviews, and ad changes.
- Generic authentication errors that do not reveal whether an account exists.
- Basic bot/honeypot protection.

Write authorization tests proving:

- A provider cannot read unassigned service requests.
- A homeowner cannot read another homeowner’s request.
- The public cannot access exact private addresses or credential documents.
- A provider cannot approve itself or activate its own sponsored placement.
- Non-admin users cannot access moderation queues.
- Expired garage-sale addresses are not publicly returned.

---

## 14. Locality Rules

Plano-only is a product rule, not merely marketing copy.

- Seed known Plano ZIP codes in a configurable locality table.
- Validate service requests and garage sales against the configured city/ZIP rules.
- Allow a provider’s headquarters to be outside Plano only if the business explicitly serves Plano; make this an admin-reviewed decision.
- Public copy should say “serving Plano” rather than falsely claiming every provider is physically headquartered in Plano.
- Keep locality logic configurable so future cities can be added without rewriting the data model, but do not expose other cities in MVP.

Do not rely on ZIP code alone for high-confidence address validation if a geocoding provider is configured. If maps are not configured, accept only seeded Plano ZIP codes and flag ambiguous entries for admin review.

---

## 15. Search, Filtering, and Ranking

### Provider directory

Filters:

- Service category
- Plano ZIP/neighborhood served
- Emergency availability
- Financing availability
- Approved credential types, using precise labels

Default organic ordering should be deterministic and fair. Keep sponsored results in a separate labeled region. Do not mix paid placements into organic results without labels.

### Garage sales

Filters:

- This weekend
- Selected date
- Neighborhood
- Item category
- Map/list view

Do not expose exact-address search results before the configured reveal time.

---

## 16. Design Direction

The interface should feel like a trustworthy, friendly Plano community utility—not a generic corporate directory or noisy classified-ad site.

### Visual qualities

- Clean, modern, calm, and highly legible
- Texas-local warmth without cowboy clichés
- Strong mobile experience
- Generous spacing
- Clear cards and status badges
- Restrained shadows and subtle rounded corners
- High-contrast calls to action
- Realistic placeholders/illustrations that do not imply actual listed businesses

### Suggested design tokens

Use these as an initial direction and centralize them as editable CSS variables:

- Deep navy: `#0B2742`
- Community blue: `#2367A3`
- Warm gold: `#D69A2D`
- Soft cream: `#F7F4EC`
- Fresh green: `#2F7D5B`
- Charcoal: `#202A33`
- White: `#FFFFFF`
- Error red: accessible dark red chosen to meet WCAG contrast

Use a readable sans-serif family. Avoid tiny text, low-contrast gray, excessive animation, glass effects that reduce readability, or a cluttered “classifieds” appearance.

### Required component states

Every important component needs loading, empty, error, success, disabled, pending-review, rejected, expired, and suspended states where applicable.

---

## 17. Accessibility

Target WCAG 2.2 AA.

- Semantic headings and landmarks
- Complete keyboard navigation
- Visible focus states
- Proper labels, descriptions, and error summaries
- Accessible multi-step forms
- No color-only status communication
- Contrast-compliant text and controls
- Alt text fields for uploaded public images
- Reduced-motion support
- Touch targets sized for mobile use
- Accessible dialogs and menus
- Map information also available as a list

Run automated accessibility checks and manually test keyboard flows for the homepage, request form, provider application, garage-sale submission, checkout entry, and dashboards.

---

## 18. SEO and Local Discovery

- Generate unique metadata for homepage, category pages, provider pages, and active garage-sale pages.
- Add canonical URLs.
- Create `sitemap.xml` and `robots.txt`.
- Exclude dashboards, private requests, admin routes, drafts, rejected content, and expired sales from indexing.
- Add appropriate structured data only when supported by real page content.
- Use `LocalBusiness`/service-related schema for provider pages carefully; do not make platform-wide claims on behalf of businesses.
- Add breadcrumbs to category and provider pages.
- Include useful Plano-specific category copy and FAQs.
- Avoid doorway pages and mass-generated ZIP pages.
- Garage-sale pages should be removed from the sitemap and set to noindex after expiration.

---

## 19. Notifications

Create templated transactional emails for:

- Verify service request
- Request received
- Request approved/rejected
- Provider assigned a lead
- Provider accepted/declined
- Request closed
- Review invitation
- Provider application received
- Provider application approved/changes requested/rejected
- Credential expiration reminder
- Garage sale received/approved/rejected/expiring
- Subscription activated/changed/canceled/past due
- Report received/resolved

All marketing communication requires separate consent and unsubscribe handling. Do not treat transactional consent as marketing consent.

---

## 20. Analytics and Admin Metrics

Build privacy-conscious aggregate reporting for:

- Service requests by category and status
- Percentage receiving at least one provider response
- Average provider response time
- Leads sent per provider
- Contact/win status where reported
- Provider subscription states and renewals
- Sponsored-slot occupancy by category
- Impressions and clicks by placement
- Garage-sale listings per weekend
- Returning authenticated users if available lawfully
- Complaints and resolution status

Avoid fingerprinting. Do not store raw sensitive form content in analytics events.

---

## 21. Seed Data and Demo Mode

Provide a repeatable seed command that creates:

- Ten service categories
- Plano locality/ZIP configuration
- Three fictional provider profiles with names such as “Demo Provider — Not a Real Business”
- One fictional sponsored placement clearly marked as demo
- Two fictional future garage sales using non-real or obviously placeholder addresses
- One demo homeowner, provider member, and admin only if authentication tooling supports safe local seed users
- Representative moderation states

Display a demo banner when demo data is enabled. Do not use realistic phone numbers, real resident addresses, or invented customer testimonials.

---

## 22. Scheduled Jobs

Implement secure scheduled endpoints or database jobs for:

- Expiring garage-sale listings after `end_at`
- Hiding/removing exact sale addresses after expiration
- Activating and expiring sponsored placements
- Sending credential-expiration reminders
- Cleaning abandoned verification tokens
- Optional retention cleanup for canceled requests and private uploads

Scheduled jobs must be idempotent and authenticated.

---

## 23. Testing Requirements

### Unit tests

- Form schemas and locality validation
- Sponsor inventory rules
- Maximum-three lead assignment rule
- Review eligibility
- Garage-sale reveal and expiration logic
- Plan-entitlement logic
- Analytics event validation

### Integration tests

- RLS/authorization boundaries
- Provider application and approval
- Request approval and lead assignment
- Private file access
- Stripe webhook idempotency
- Sponsored placement activation/cancellation
- Garage-sale moderation and expiration

### End-to-end tests

1. Visitor submits and verifies a service request.
2. Admin approves it and assigns two eligible providers.
3. One provider accepts and updates the lead.
4. Homeowner closes the request and submits a review.
5. Provider applies, uploads a credential, and receives admin approval.
6. Resident submits a garage sale; admin approves it; the listing later expires.
7. Approved provider begins a test checkout for a sponsor slot.
8. Unauthorized users are blocked from each private dashboard.

The application is not ready while the production build, type check, lint, or critical tests fail.

---

## 24. Environment Configuration

Create `.env.example` with documented placeholders such as:

```dotenv
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_APP_NAME="Plano Home Hub"

NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=

RESEND_API_KEY=
EMAIL_FROM=

MAP_PROVIDER=mapbox
NEXT_PUBLIC_MAPBOX_TOKEN=

CRON_SECRET=
NEXT_PUBLIC_DEMO_MODE=true
```

Explain which variables are optional, which are server-only, and how the app behaves when optional services are absent. The site should degrade gracefully for local development—for example, a list view when no map token exists and logged email previews when no email provider is configured.

---

## 25. Suggested Project Structure

Adapt as needed, but keep business logic separated from UI:

```text
app/
  (public)/
  (auth)/
  dashboard/
  api/
components/
  ui/
  forms/
  providers/
  services/
  garage-sales/
  dashboards/
lib/
  auth/
  db/
  permissions/
  validation/
  payments/
  email/
  maps/
  analytics/
  matching/
  storage/
supabase/
  migrations/
  seed.sql
emails/
tests/
  unit/
  integration/
  e2e/
public/
```

---

## 26. Implementation Milestones

### Milestone 0 — Repository and architecture

- Inspect or initialize the project.
- Configure TypeScript, formatting, linting, testing, and environment validation.
- Create design tokens and base layout.
- Add README setup instructions and an implementation checklist.

**Exit criteria:** local development and production build both run successfully.

### Milestone 1 — Public marketplace shell

- Homepage
- Services index and ten category pages
- Provider directory/profile UI with demo data
- Garage-sale list/detail UI with demo data
- Policy and informational pages
- Responsive header/footer, metadata, sitemap, robots, and accessibility baseline

**Exit criteria:** complete responsive public browsing experience with honest empty/demo states.

### Milestone 2 — Database and authentication

- Database migrations and RLS
- Authentication and role-aware dashboards
- Storage policies
- Seed data
- Authorization tests

**Exit criteria:** private data boundaries are proven by tests.

### Milestone 3 — Service-request workflow

- Multi-step form
- Verification
- Moderation queue
- Eligibility recommendations
- Maximum-three assignment workflow
- Provider lead dashboard and notifications
- Homeowner request dashboard

**Exit criteria:** end-to-end request flow works without exposing private requests.

### Milestone 4 — Provider onboarding

- Draftable application
- Services and service areas
- Credential uploads
- Admin review and precise public trust labels
- Public profile publishing
- Expiration reminders

**Exit criteria:** a provider can apply, be reviewed, and publish without public access to private documents.

### Milestone 5 — Garage sales

- Submission and verification
- Admin moderation
- Map/list and filters
- Address reveal controls
- Automatic expiration and noindex behavior

**Exit criteria:** approved active sales are discoverable; expired/private address data is protected.

### Milestone 6 — Payments and sponsored inventory

- Configurable plans
- Stripe test checkout and portal
- Webhook handling
- Five-slot category inventory
- Sponsored labels and analytics events
- Provider advertising dashboard

**Exit criteria:** test subscriptions correctly control eligible placements without bypassing provider approval.

### Milestone 7 — Reviews, reports, and launch hardening

- Verified-workflow reviews
- Reporting and moderation tools
- Admin analytics
- Rate limiting and spam defenses
- Cross-browser, mobile, accessibility, performance, and security checks
- Deployment documentation

**Exit criteria:** all acceptance criteria below pass and known limitations are documented.

---

## 27. Definition of Done / Acceptance Criteria

The MVP is complete when:

- A visitor can understand the product and find a service within seconds.
- A homeowner can submit and verify a private service request.
- An admin can approve the request and assign no more than three eligible providers.
- Only those assigned providers can access its private details.
- A provider can apply, upload private credentials, and be approved by an admin.
- An approved provider has a polished public profile with accurate trust labels.
- A resident can submit a garage sale and control address reveal timing.
- An admin can approve the sale, and it expires automatically.
- Category pages support exactly five active sponsored placements and label all of them clearly.
- Stripe test-mode subscription state can activate/deactivate eligible paid placement.
- Public, homeowner, provider, and admin authorization boundaries are tested.
- Private addresses, contact data, and documents never appear in public payloads.
- The app is responsive and keyboard accessible.
- Metadata, sitemap, canonical tags, and indexing rules are correct.
- Demo data is unmistakably fictional.
- Lint, strict type check, production build, unit tests, integration tests, and critical end-to-end tests pass.
- Setup, migrations, seeding, environment variables, scheduled jobs, deployment, and known limitations are documented.

---

## 28. Required Documentation Deliverables

Create and maintain:

- `README.md` — setup, scripts, architecture, and deployment
- `IMPLEMENTATION_STATUS.md` — milestone checklist, completed work, remaining work, and blockers
- `.env.example` — safe placeholders with explanations
- Database migration files
- Seed script and demo-data warning
- `docs/PRIVACY_MODEL.md` — data visibility and retention decisions
- `docs/AUTHORIZATION_MATRIX.md` — role/entity/action matrix
- `docs/INTEGRATIONS.md` — Stripe, email, maps, storage, and scheduled jobs
- `docs/ADMIN_GUIDE.md` — approvals, assignments, credentials, ads, and reports
- `docs/LAUNCH_CHECKLIST.md` — production readiness, legal review, content replacement, and credential setup

---

## 29. Legal and Operational Guardrails

Use clearly labeled draft placeholders for legal documents. Before a real public launch, flag these for review by a qualified Texas attorney:

- Terms of service
- Privacy policy
- Provider agreement
- Advertising disclosure
- Garage-sale rules
- Liability limitations
- Text/email consent language
- Document retention and deletion schedule
- Provider licensing and verification representations

The UI must communicate that Plano Home Hub is a connection platform and paid placement does not equal endorsement. Do not claim that a provider is licensed, insured, bonded, background-checked, or verified unless the stored review status and public wording support that exact statement.

---

## 30. Final Instructions to the Coding Agent

1. Begin by inspecting the repository and reporting the existing architecture in `IMPLEMENTATION_STATUS.md`.
2. Build the milestones in order unless the existing code makes a different sequence safer.
3. Prefer a smaller complete vertical slice over many disconnected screens.
4. Keep third-party integrations behind adapters and provide local-development fallbacks.
5. Never weaken authorization to make a demo work.
6. Never publish private homeowner requests or credential documents.
7. Never create fake reviews, claims, or real-looking resident data.
8. Keep Plano-only validation configurable but enforced.
9. Run verification after every milestone and fix failures immediately.
10. At handoff, provide:
    - What was built
    - How to run it
    - Test/build results
    - Required credentials and integrations
    - Remaining work and blockers
    - A prioritized next-step list

Start with Milestone 0, then implement one end-to-end vertical slice: public category page → homeowner request → admin approval → assignment to an approved provider → provider lead view. Once that flow is secure and tested, continue through the remaining milestones.

