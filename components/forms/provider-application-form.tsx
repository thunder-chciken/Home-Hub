"use client";

import { CircleAlert, CircleCheck, Save } from "lucide-react";
import Link from "next/link";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";

import { Field } from "@/components/forms/field";
import type { MarketGroup } from "@/components/forms/service-request-form-types";
import { Button } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { saveOrSubmitProviderApplication, type ProviderFormState } from "@/lib/providers/actions";
import type { ServiceCategory } from "@/lib/types";
import { PAYMENT_METHOD_OPTIONS } from "@/lib/validation/provider-application";
import { cn } from "@/lib/utils";

const initialState: ProviderFormState = { error: null };

export type ProviderDraft = {
  id: string;
  publicName: string;
  legalName: string;
  tagline: string;
  description: string;
  primaryContactName: string;
  publicPhone: string;
  publicEmail: string;
  websiteUrl: string;
  addressLine1: string;
  addressCity: string;
  addressState: string;
  addressZip: string;
  yearsInBusiness: string;
  emergencyAvailable: boolean;
  financingAvailable: boolean;
  showPublicAddress: boolean;
  warrantyInformation: string;
  categorySlugs: string[];
  marketIds: string[];
  paymentMethods: string[];
  applicationStatus: string;
  reviewNotes: string | null;
};

/**
 * Both buttons post the same form to the same action. `name="intent"` is what
 * tells them apart: the browser includes only the button that was pressed.
 */
function SaveButton() {
  const { pending } = useFormStatus();
  return (
    <Button
      type="submit"
      name="intent"
      value="save"
      variant="secondary"
      size="lg"
      disabled={pending}
    >
      <Save aria-hidden="true" />
      {pending ? "Saving…" : "Save draft"}
    </Button>
  );
}

function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" name="intent" value="submit" size="lg" disabled={pending}>
      {pending ? "Submitting…" : label}
    </Button>
  );
}

/**
 * The provider application.
 *
 * One long form rather than steps: an applicant is filling this in from
 * business records, often across more than one sitting, and a wizard makes it
 * harder to jump to the bit you have the answer for. Draft-saving is what makes
 * that workable — the form posts to a save action that requires only a business
 * name, so nothing is ever lost for want of a field you have not looked up yet.
 *
 * Two submit buttons on one form, distinguished by the `intent` they carry.
 * Save and submit validate against different schemas: a draft holds
 * half-finished work, a submission has to be reviewable.
 */
export function ProviderApplicationForm({
  draft,
  categories,
  marketGroups,
}: {
  draft: ProviderDraft;
  categories: readonly ServiceCategory[];
  marketGroups: readonly MarketGroup[];
}) {
  const [state, formAction] = useActionState(saveOrSubmitProviderApplication, initialState);
  const fieldErrors = state.fieldErrors ?? {};

  const isResubmission = draft.applicationStatus === "changes_requested";
  const isLocked = ["pending_review", "approved"].includes(draft.applicationStatus);

  return (
    <form action={formAction} className="space-y-6">
      <input type="hidden" name="providerId" value={draft.id} />

      {draft.reviewNotes && isResubmission ? (
        <div className="border-highlight/40 bg-highlight-soft rounded-card border p-4">
          <h2 className="text-highlight-ink text-sm font-semibold">What we need changed</h2>
          <p className="text-ink mt-2 text-sm leading-relaxed whitespace-pre-wrap">
            {draft.reviewNotes}
          </p>
        </div>
      ) : null}

      {isLocked ? (
        <div className="border-accent/25 bg-accent-soft rounded-card border p-4">
          <p className="text-ink text-sm leading-relaxed">
            {draft.applicationStatus === "pending_review"
              ? "This application is with our review team. You can still edit it, but changes made now may not be seen before a decision."
              : "This business is approved. Edits to your profile stay live; approval and publication are separate and are not affected."}
          </p>
        </div>
      ) : null}

      {state.error ? (
        <div
          role="alert"
          className="border-danger/30 bg-danger-tint rounded-control flex items-start gap-2.5 border p-3"
        >
          <CircleAlert aria-hidden="true" className="text-danger mt-0.5 size-5 shrink-0" />
          <p className="text-ink text-sm leading-relaxed">{state.error}</p>
        </div>
      ) : null}

      {state.success ? (
        <p role="status" className="text-green flex items-center gap-1.5 text-sm">
          <CircleCheck aria-hidden="true" className="size-4" />
          {state.success}
        </p>
      ) : null}

      {/* ------------------------------------------------------------------ */}
      <Card>
        <CardBody className="space-y-5 sm:p-8">
          <h2 className="text-xl">Your business</h2>

          <Field
            id="publicName"
            label="Business name"
            defaultValue={draft.publicName}
            required
            maxLength={160}
            hint="What homeowners will see."
            errors={fieldErrors.publicName}
          />

          <Field
            id="legalName"
            label="Legal business name"
            defaultValue={draft.legalName}
            maxLength={160}
            hint="For our records only. Never shown publicly."
            errors={fieldErrors.legalName}
          />

          <Field
            id="tagline"
            label="One-line summary"
            defaultValue={draft.tagline}
            maxLength={160}
            hint="Appears under your name on listing cards."
            errors={fieldErrors.tagline}
          />

          <div>
            <label htmlFor="description" className="text-ink-strong block text-sm font-medium">
              About your business
            </label>
            <p id="description-hint" className="text-ink-muted mt-1 text-sm">
              What you do, how long you have been doing it, and anything a homeowner should know
              before calling. Please avoid claims we cannot support — no &ldquo;best in town&rdquo;.
            </p>
            <textarea
              id="description"
              name="description"
              rows={6}
              maxLength={4000}
              defaultValue={draft.description}
              aria-describedby="description-hint"
              aria-invalid={fieldErrors.description ? true : undefined}
              className={cn(
                "bg-surface text-ink rounded-control mt-1.5 w-full border px-3 py-2 text-base",
                fieldErrors.description ? "border-danger" : "border-line-strong",
              )}
            />
            {fieldErrors.description ? (
              <p className="text-danger mt-1.5 text-sm">{fieldErrors.description.join(". ")}</p>
            ) : null}
          </div>

          <Field
            id="yearsInBusiness"
            label="Years in business"
            type="number"
            min={0}
            max={200}
            defaultValue={draft.yearsInBusiness}
            errors={fieldErrors.yearsInBusiness}
          />
        </CardBody>
      </Card>

      {/* ------------------------------------------------------------------ */}
      <Card>
        <CardBody className="space-y-5 sm:p-8">
          <h2 className="text-xl">How homeowners reach you</h2>

          <Field
            id="primaryContactName"
            label="Main contact"
            defaultValue={draft.primaryContactName}
            maxLength={120}
            errors={fieldErrors.primaryContactName}
          />
          <Field
            id="publicPhone"
            label="Public phone number"
            type="tel"
            defaultValue={draft.publicPhone}
            maxLength={40}
            errors={fieldErrors.publicPhone}
          />
          <Field
            id="publicEmail"
            label="Public email address"
            type="email"
            defaultValue={draft.publicEmail}
            errors={fieldErrors.publicEmail}
          />
          <Field
            id="websiteUrl"
            label="Website"
            type="url"
            placeholder="https://"
            defaultValue={draft.websiteUrl}
            errors={fieldErrors.websiteUrl}
          />

          <fieldset className="border-line border-t pt-5">
            <legend className="text-ink-strong text-sm font-medium">
              Business address <span className="text-ink-muted font-normal">(never published)</span>
            </legend>
            <div className="mt-2 space-y-4">
              <Field
                id="addressLine1"
                label="Street"
                defaultValue={draft.addressLine1}
                maxLength={200}
              />
              <div className="grid gap-4 sm:grid-cols-3">
                <Field
                  id="addressCity"
                  label="City"
                  defaultValue={draft.addressCity}
                  maxLength={120}
                />
                <Field
                  id="addressState"
                  label="State"
                  defaultValue={draft.addressState}
                  maxLength={2}
                  placeholder="TX"
                />
                <Field id="addressZip" label="ZIP" defaultValue={draft.addressZip} maxLength={10} />
              </div>

              {/* The one thing that changes "never published". Off unless the
                  business ticks it, and reversible — opting out erases the
                  stored coordinates rather than merely hiding them. */}
              <div className="border-line-strong bg-surface-sunken rounded-control border p-4">
                <label className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    name="showPublicAddress"
                    defaultChecked={draft.showPublicAddress}
                    className="border-line-strong text-accent mt-0.5 size-5 shrink-0 rounded"
                    aria-describedby="showPublicAddress-hint"
                  />
                  <span>
                    <span className="text-ink-strong block text-sm font-medium">
                      Publish this address and pin my business on the map
                    </span>
                    <span
                      id="showPublicAddress-hint"
                      className="text-ink-muted mt-1 block text-sm leading-relaxed"
                    >
                      Leave this off unless you have a shop or office you are happy for anyone to
                      turn up at. With it off — the default — your address stays private and you
                      appear at the centre of each area you serve, which is how most trades working
                      from home should have it. You can change your mind at any time; we erase the
                      map coordinates when you do.
                    </span>
                  </span>
                </label>
              </div>
            </div>
          </fieldset>
        </CardBody>
      </Card>

      {/* ------------------------------------------------------------------ */}
      <Card>
        <CardBody className="space-y-5 sm:p-8">
          <h2 className="text-xl">What you do, and where</h2>

          <fieldset>
            <legend className="text-ink-strong text-sm font-medium">Service categories</legend>
            <p className="text-ink-muted mt-1 text-sm">
              Only the work you actually take on. These decide which requests reach you.
            </p>
            {fieldErrors.categorySlugs ? (
              <p className="text-danger mt-1.5 text-sm">{fieldErrors.categorySlugs.join(". ")}</p>
            ) : null}
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {categories.map((category) => (
                <label key={category.slug} className="flex items-start gap-2.5 text-sm">
                  <input
                    type="checkbox"
                    name="categorySlugs"
                    value={category.slug}
                    defaultChecked={draft.categorySlugs.includes(category.slug)}
                    className="border-line-strong text-accent mt-0.5 size-5 shrink-0 rounded"
                  />
                  <span className="text-ink">{category.name}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset className="border-line border-t pt-5">
            <legend className="text-ink-strong text-sm font-medium">Areas you serve</legend>
            <p className="text-ink-muted mt-1 text-sm">
              Pick the metros you genuinely cover. Claiming an area you do not serve gets an
              application declined.
            </p>
            {fieldErrors.marketIds ? (
              <p className="text-danger mt-1.5 text-sm">{fieldErrors.marketIds.join(". ")}</p>
            ) : null}
            <div className="mt-3 space-y-4">
              {marketGroups.map((group) => (
                <div key={group.code}>
                  <p className="text-ink-strong text-sm font-medium">{group.name}</p>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    {group.markets.map((market) => (
                      <label key={market.id} className="flex items-start gap-2.5 text-sm">
                        <input
                          type="checkbox"
                          name="marketIds"
                          value={market.id}
                          defaultChecked={draft.marketIds.includes(market.id)}
                          className="border-line-strong text-accent mt-0.5 size-5 shrink-0 rounded"
                        />
                        <span className="text-ink">{market.name}</span>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </fieldset>
        </CardBody>
      </Card>

      {/* ------------------------------------------------------------------ */}
      <Card>
        <CardBody className="space-y-5 sm:p-8">
          <h2 className="text-xl">Availability and terms</h2>

          <label className="flex items-start gap-3">
            <input
              type="checkbox"
              name="emergencyAvailable"
              defaultChecked={draft.emergencyAvailable}
              className="border-line-strong text-accent mt-0.5 size-5 shrink-0 rounded"
            />
            <span className="text-ink text-sm">We take after-hours or emergency calls</span>
          </label>

          <label className="flex items-start gap-3">
            <input
              type="checkbox"
              name="financingAvailable"
              defaultChecked={draft.financingAvailable}
              className="border-line-strong text-accent mt-0.5 size-5 shrink-0 rounded"
            />
            <span className="text-ink text-sm">We offer financing</span>
          </label>

          <fieldset className="border-line border-t pt-5">
            <legend className="text-ink-strong text-sm font-medium">Payment methods</legend>
            <div className="mt-2 flex flex-wrap gap-3">
              {PAYMENT_METHOD_OPTIONS.map((method) => (
                <label key={method} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    name="paymentMethods"
                    value={method}
                    defaultChecked={draft.paymentMethods.includes(method)}
                    className="border-line-strong text-accent size-5 rounded"
                  />
                  <span className="text-ink">{method}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="border-line border-t pt-5">
            <label
              htmlFor="warrantyInformation"
              className="text-ink-strong block text-sm font-medium"
            >
              Warranty information
            </label>
            <textarea
              id="warrantyInformation"
              name="warrantyInformation"
              rows={3}
              maxLength={2000}
              defaultValue={draft.warrantyInformation}
              className="border-line-strong bg-surface text-ink rounded-control mt-1.5 w-full border px-3 py-2 text-base"
            />
          </div>
        </CardBody>
      </Card>

      {/* ------------------------------------------------------------------ */}
      <Card>
        <CardBody className="space-y-4 sm:p-8">
          <h2 className="text-xl">Before you submit</h2>
          <p className="text-ink-muted text-sm leading-relaxed">
            Licences, insurance and certifications are uploaded separately, on the credentials page,
            so you can add them as you find them. You do not need them to submit — but we can only
            publish a statement about a document we have actually seen.
          </p>

          <label className="flex items-start gap-3">
            <input
              type="checkbox"
              name="agreementAccepted"
              className="border-line-strong text-accent mt-0.5 size-5 shrink-0 rounded"
            />
            <span className="text-ink text-sm leading-relaxed">
              I have read and accept the{" "}
              <Link href="/provider-agreement" className="text-accent underline underline-offset-2">
                provider agreement
              </Link>
              , and I confirm this business genuinely serves the areas selected above.
            </span>
          </label>
          {fieldErrors.agreementAccepted ? (
            <p className="text-danger text-sm">{fieldErrors.agreementAccepted.join(". ")}</p>
          ) : null}
        </CardBody>
      </Card>

      <div className="flex flex-wrap items-center gap-3">
        <SaveButton />
        <SubmitButton label={isResubmission ? "Submit again" : "Submit for review"} />
        <p className="text-ink-muted text-sm">
          Saving keeps your place. Submitting sends it to our review team.
        </p>
      </div>
    </form>
  );
}
