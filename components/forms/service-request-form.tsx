"use client";

import { ArrowLeft, ArrowRight, CircleAlert } from "lucide-react";
import { useActionState, useId, useRef, useState } from "react";
import { useFormStatus } from "react-dom";

import { Field } from "@/components/forms/field";
import { Button } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { COVERAGE_LABEL } from "@/lib/config/geography";
import { submitServiceRequest, type RequestFormState } from "@/lib/requests/actions";
import type { MarketGroup } from "@/components/forms/service-request-form-types";
import type { ServiceCategory } from "@/lib/types";
import {
  CONTACT_METHOD_OPTIONS,
  MARKETING_CONSENT_TEXT,
  SHARE_CONSENT_TEXT,
  TOTAL_STEPS,
  URGENCY_OPTIONS,
} from "@/lib/validation/service-request";
import { cn } from "@/lib/utils";

const initialState: RequestFormState = { error: null };

const selectClass =
  "border-line-strong bg-surface text-ink rounded-control mt-1.5 min-h-11 w-full border px-3 py-2 text-base";

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="lg" disabled={pending}>
      {pending ? "Sending…" : "Send my request"}
    </Button>
  );
}

/**
 * The homeowner service-request form (spec §9.1).
 *
 * One `<form>` across three steps rather than three forms: every field stays in
 * the DOM, so a step change never loses what was typed, the browser can
 * autofill across steps, and the whole thing still submits as a single POST if
 * JavaScript never arrives. Steps that are not current are hidden with the
 * `hidden` attribute, which also removes them from the accessibility tree.
 *
 * Step validation is deliberately shallow here — required-ness and obvious
 * shape only. The server re-validates everything with the same Zod schema, and
 * the database re-checks the ZIP with its own trigger.
 */
export function ServiceRequestForm({
  categories,
  marketGroups,
  initialCategorySlug,
  signedInEmail,
}: {
  categories: readonly ServiceCategory[];
  marketGroups: readonly MarketGroup[];
  initialCategorySlug?: string;
  signedInEmail?: string | null;
}) {
  const [state, formAction] = useActionState(submitServiceRequest, initialState);
  const [step, setStep] = useState(1);
  const [stepError, setStepError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const errorId = useId();

  // Server-side field errors belong to whichever step owns the field, so a
  // rejected submission returns the person to the step that needs attention.
  const fieldErrors = state.fieldErrors ?? {};

  function goTo(next: number) {
    setStep(next);
    setStepError(null);
    // Move focus to the new step heading. Without this, a keyboard or screen
    // reader user is left at the bottom of the page with no idea it changed.
    requestAnimationFrame(() => headingRef.current?.focus());
  }

  function handleNext() {
    const form = formRef.current;
    if (!form) return;

    // Native constraint validation for the visible step only.
    const fields = Array.from(
      form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(
        `[data-step="${step}"] input, [data-step="${step}"] textarea, [data-step="${step}"] select`,
      ),
    );

    for (const field of fields) {
      if (!field.checkValidity()) {
        field.reportValidity();
        setStepError("Fill in the highlighted field before continuing.");
        return;
      }
    }

    goTo(Math.min(step + 1, TOTAL_STEPS));
  }

  return (
    <form ref={formRef} action={formAction} className="space-y-6">
      <div>
        <p className="text-ink-muted text-sm font-medium" aria-live="polite">
          Step {step} of {TOTAL_STEPS}
        </p>
        <div
          role="progressbar"
          aria-valuenow={step}
          aria-valuemin={1}
          aria-valuemax={TOTAL_STEPS}
          aria-label="Request progress"
          className="bg-surface-sunken border-line mt-2 h-2 overflow-hidden rounded-full border"
        >
          <div
            className="bg-accent h-full transition-[width]"
            style={{ width: `${(step / TOTAL_STEPS) * 100}%` }}
          />
        </div>
      </div>

      {state.error || stepError ? (
        <div
          id={errorId}
          role="alert"
          className="border-danger/30 bg-danger-tint rounded-control flex items-start gap-2.5 border p-3"
        >
          <CircleAlert aria-hidden="true" className="text-danger mt-0.5 size-5 shrink-0" />
          <p className="text-ink text-sm leading-relaxed">{state.error ?? stepError}</p>
        </div>
      ) : null}

      {/* ---------------------------------------------------------------- */}
      <div data-step="1" hidden={step !== 1}>
        <Card>
          <CardBody className="space-y-5 sm:p-8">
            <h2
              ref={step === 1 ? headingRef : undefined}
              tabIndex={-1}
              className="text-xl outline-none"
            >
              What does your home need?
            </h2>

            <div>
              <label htmlFor="categorySlug" className="text-ink-strong block text-sm font-medium">
                Service
              </label>
              <select
                id="categorySlug"
                name="categorySlug"
                required
                defaultValue={initialCategorySlug ?? ""}
                className={selectClass}
                aria-describedby={fieldErrors.categorySlug ? "categorySlug-error" : undefined}
              >
                <option value="">Choose a service…</option>
                {categories.map((category) => (
                  <option key={category.slug} value={category.slug}>
                    {category.name}
                  </option>
                ))}
              </select>
              {fieldErrors.categorySlug ? (
                <p id="categorySlug-error" className="text-danger mt-1.5 text-sm">
                  {fieldErrors.categorySlug.join(". ")}
                </p>
              ) : null}
            </div>

            <Field
              id="title"
              label="Short title"
              required
              minLength={5}
              maxLength={120}
              placeholder="Upstairs AC not cooling"
              errors={fieldErrors.title}
            />

            <div>
              <label htmlFor="description" className="text-ink-strong block text-sm font-medium">
                Describe the job
              </label>
              <p id="description-hint" className="text-ink-muted mt-1 text-sm">
                What is happening, how long it has been going on, and anything a provider should
                know before quoting.
              </p>
              <textarea
                id="description"
                name="description"
                required
                minLength={20}
                maxLength={4000}
                rows={6}
                aria-describedby={
                  fieldErrors.description
                    ? "description-hint description-error"
                    : "description-hint"
                }
                aria-invalid={fieldErrors.description ? true : undefined}
                className={cn(
                  "bg-surface text-ink rounded-control mt-1.5 w-full border px-3 py-2 text-base",
                  fieldErrors.description ? "border-danger" : "border-line-strong",
                )}
              />
              {fieldErrors.description ? (
                <p id="description-error" className="text-danger mt-1.5 text-sm">
                  {fieldErrors.description.join(". ")}
                </p>
              ) : null}
            </div>
          </CardBody>
        </Card>
      </div>

      {/* ---------------------------------------------------------------- */}
      <div data-step="2" hidden={step !== 2}>
        <Card>
          <CardBody className="space-y-5 sm:p-8">
            <h2
              ref={step === 2 ? headingRef : undefined}
              tabIndex={-1}
              className="text-xl outline-none"
            >
              Where and when
            </h2>

            <div>
              <label htmlFor="marketId" className="text-ink-strong block text-sm font-medium">
                Which area are you in?
              </label>
              <select
                id="marketId"
                name="marketId"
                required
                className={selectClass}
                aria-describedby={fieldErrors.marketId ? "marketId-error" : "marketId-hint"}
              >
                <option value="">Choose your city or metro…</option>
                {/* Grouped by state, because that is how someone locates
                    themselves in a list of 37. */}
                {marketGroups.map((group) => (
                  <optgroup key={group.code} label={group.name}>
                    {group.markets.map((market) => (
                      <option key={market.id} value={market.id}>
                        {market.name}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
              {fieldErrors.marketId ? (
                <p id="marketId-error" className="text-danger mt-1.5 text-sm">
                  {fieldErrors.marketId.join(". ")}
                </p>
              ) : (
                <p id="marketId-hint" className="text-ink-muted mt-1.5 text-sm">
                  Not in one of the metros listed? Choose &ldquo;Elsewhere in&rdquo; your state — we
                  cover {COVERAGE_LABEL} in full.
                </p>
              )}
            </div>

            <Field
              id="zipCode"
              label="ZIP code"
              inputMode="numeric"
              autoComplete="postal-code"
              required
              maxLength={10}
              pattern="\d{5}(-\d{4})?"
              errors={fieldErrors.zipCode}
            />

            <Field
              id="addressLine1"
              label="Street address"
              autoComplete="street-address"
              maxLength={200}
              hint="Optional now, but providers will need it to quote accurately. It is never published."
              errors={fieldErrors.addressLine1}
            />

            <Field
              id="neighborhood"
              label="Neighbourhood or area"
              maxLength={120}
              hint="Optional. Helps a provider place the job before they call."
              errors={fieldErrors.neighborhood}
            />

            <fieldset>
              <legend className="text-ink-strong text-sm font-medium">How urgent is it?</legend>
              <div className="mt-2 space-y-2">
                {URGENCY_OPTIONS.map((option, index) => (
                  <label
                    key={option.value}
                    className="border-line-strong rounded-control flex cursor-pointer items-start gap-3 border p-3"
                  >
                    <input
                      type="radio"
                      name="urgency"
                      value={option.value}
                      defaultChecked={index === 0}
                      required
                      className="text-accent mt-0.5 size-5"
                    />
                    <span>
                      <span className="text-ink-strong block font-medium">{option.label}</span>
                      <span className="text-ink-muted block text-sm">{option.hint}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            <Field
              id="preferredDate"
              label="Preferred date"
              type="date"
              hint="Leave blank if you are flexible."
              errors={fieldErrors.preferredDate}
            />
          </CardBody>
        </Card>
      </div>

      {/* ---------------------------------------------------------------- */}
      <div data-step="3" hidden={step !== 3}>
        <Card>
          <CardBody className="space-y-5 sm:p-8">
            <h2
              ref={step === 3 ? headingRef : undefined}
              tabIndex={-1}
              className="text-xl outline-none"
            >
              How should providers reach you?
            </h2>

            <Field
              id="contactName"
              label="Your name"
              autoComplete="name"
              required
              maxLength={120}
              errors={fieldErrors.contactName}
            />

            <Field
              id="contactEmail"
              label="Email address"
              type="email"
              inputMode="email"
              autoComplete="email"
              required
              defaultValue={signedInEmail ?? undefined}
              hint={
                signedInEmail
                  ? "From your account. Change it here if you would rather be contacted elsewhere."
                  : "We send a confirmation link here before anything happens."
              }
              errors={fieldErrors.contactEmail}
            />

            <Field
              id="contactPhone"
              label="Phone number"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              maxLength={40}
              hint="Needed if you want to be called or texted."
              errors={fieldErrors.contactPhone}
            />

            <fieldset>
              <legend className="text-ink-strong text-sm font-medium">
                Preferred way to be contacted
              </legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {CONTACT_METHOD_OPTIONS.map((option, index) => (
                  <label
                    key={option.value}
                    className="border-line-strong rounded-control flex cursor-pointer items-center gap-2.5 border px-3 py-2.5"
                  >
                    <input
                      type="radio"
                      name="preferredContact"
                      value={option.value}
                      defaultChecked={index === 0}
                      required
                      className="text-accent size-5"
                    />
                    <span className="text-ink">{option.label}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            {/* Honeypot. Hidden from people and from assistive technology; only
                an automated submitter fills it in. */}
            <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
              <label htmlFor="website">Leave this field empty</label>
              <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" />
            </div>

            <div className="border-line space-y-4 border-t pt-5">
              <label className="flex cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  name="shareConsent"
                  required
                  className="border-line-strong text-accent mt-0.5 size-5 shrink-0 rounded"
                  aria-describedby={fieldErrors.shareConsent ? "shareConsent-error" : undefined}
                />
                <span className="text-ink text-sm leading-relaxed">{SHARE_CONSENT_TEXT}</span>
              </label>
              {fieldErrors.shareConsent ? (
                <p id="shareConsent-error" className="text-danger text-sm">
                  {fieldErrors.shareConsent.join(". ")}
                </p>
              ) : null}

              {/* Separate, and never pre-ticked. */}
              <label className="flex cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  name="marketingConsent"
                  className="border-line-strong text-accent mt-0.5 size-5 shrink-0 rounded"
                />
                <span className="text-ink-muted text-sm leading-relaxed">
                  {MARKETING_CONSENT_TEXT}
                </span>
              </label>
            </div>
          </CardBody>
        </Card>
      </div>

      {/* ---------------------------------------------------------------- */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          {step > 1 ? (
            <Button type="button" variant="secondary" size="lg" onClick={() => goTo(step - 1)}>
              <ArrowLeft aria-hidden="true" />
              Back
            </Button>
          ) : null}
        </div>

        <div>
          {step < TOTAL_STEPS ? (
            <Button type="button" size="lg" onClick={handleNext}>
              Continue
              <ArrowRight aria-hidden="true" />
            </Button>
          ) : (
            <SubmitButton />
          )}
        </div>
      </div>

      <p className="text-ink-muted text-sm leading-relaxed">
        Your request is never published. It goes to our review team and then, with your agreement,
        to no more than three relevant providers serving your area.
      </p>
    </form>
  );
}
