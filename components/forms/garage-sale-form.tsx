"use client";

import { ArrowLeft, ArrowRight, CircleAlert, Lock } from "lucide-react";
import { useActionState, useId, useRef, useState } from "react";
import { useFormStatus } from "react-dom";

import { Field } from "@/components/forms/field";
import { SalePhotoPicker, type SalePhoto } from "@/components/garage-sales/sale-photo-picker";
import type { MarketGroup } from "@/components/forms/service-request-form-types";
import { Button } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { COVERAGE_LABEL } from "@/lib/config/geography";
import { submitGarageSale, type GarageSaleFormState } from "@/lib/garage-sales/actions";
import { REVEAL_OPTIONS } from "@/lib/validation/garage-sale";
import { cn } from "@/lib/utils";

const initialState: GarageSaleFormState = { error: null };
const TOTAL_STEPS = 3;

const selectClass =
  "border-line-strong bg-surface text-ink rounded-control mt-1.5 min-h-11 w-full border px-3 py-2 text-base";

const PAYMENT_METHODS = ["Cash", "Venmo", "Cash App", "Zelle", "PayPal", "Card"] as const;

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="lg" disabled={pending}>
      {pending ? "Posting…" : "Post my sale"}
    </Button>
  );
}

/**
 * The garage-sale posting form (spec §9.4).
 *
 * Same single-form, three-step structure as the service-request form: every
 * field stays in the DOM so a step change never loses what was typed, and the
 * whole thing still submits as one POST without JavaScript.
 *
 * The difference is step 2, which exists to make one decision deliberate. The
 * address is collected on the same screen as the control over when it becomes
 * visible, because those two facts belong together — asking for an address on
 * one screen and burying the visibility setting elsewhere is how people end up
 * publishing something they did not mean to.
 */
export function GarageSaleForm({
  marketGroups,
  itemCategories,
  signedInEmail,
}: {
  marketGroups: readonly MarketGroup[];
  itemCategories: readonly string[];
  signedInEmail?: string | null;
}) {
  const [state, formAction] = useActionState(submitGarageSale, initialState);
  const [step, setStep] = useState(1);
  const [photos, setPhotos] = useState<SalePhoto[]>([]);
  const [stepError, setStepError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const errorId = useId();

  const fieldErrors = state.fieldErrors ?? {};

  function goTo(next: number) {
    setStep(next);
    setStepError(null);
    requestAnimationFrame(() => headingRef.current?.focus());
  }

  function handleNext() {
    const form = formRef.current;
    if (!form) return;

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
    <form
      ref={formRef}
      action={(formData) => {
        // The shrunk photos ride along with the rest of the form.
        photos.forEach((photo, i) => formData.append("photos", photo.blob, `photo-${i + 1}.webp`));
        formAction(formData);
      }}
      className="space-y-6"
    >
      <div>
        <p className="text-ink-muted text-sm font-medium" aria-live="polite">
          Step {step} of {TOTAL_STEPS}
        </p>
        <div
          role="progressbar"
          aria-valuenow={step}
          aria-valuemin={1}
          aria-valuemax={TOTAL_STEPS}
          aria-label="Listing progress"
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

      {/* ------------------------------------------------------------------ */}
      <div data-step="1" hidden={step !== 1}>
        <Card>
          <CardBody className="space-y-5 sm:p-8">
            <h2
              ref={step === 1 ? headingRef : undefined}
              tabIndex={-1}
              className="text-xl outline-none"
            >
              What are you selling?
            </h2>

            <Field
              id="title"
              label="Title"
              required
              minLength={5}
              maxLength={120}
              placeholder="Multi-family sale — furniture, tools, kids' clothes"
              errors={fieldErrors.title}
            />

            <div>
              <label htmlFor="description" className="text-ink-strong block text-sm font-medium">
                Description
              </label>
              <p id="description-hint" className="text-ink-muted mt-1 text-sm">
                What you have, roughly what things cost, and anything worth knowing before someone
                drives over.
              </p>
              <textarea
                id="description"
                name="description"
                required
                minLength={20}
                maxLength={3000}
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

            <fieldset>
              <legend className="text-ink-strong text-sm font-medium">
                What kinds of things? <span className="text-ink-muted">(optional)</span>
              </legend>
              <p className="text-ink-muted mt-1 text-sm">These are the filters people browse by.</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {itemCategories.map((category) => (
                  <label
                    key={category}
                    className="border-line-strong rounded-control flex cursor-pointer items-center gap-2.5 border px-3 py-2.5"
                  >
                    <input
                      type="checkbox"
                      name="itemCategories"
                      value={category}
                      className="border-line-strong text-accent size-5 rounded"
                    />
                    <span className="text-ink text-sm">{category}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <SalePhotoPicker photos={photos} onChange={setPhotos} />
          </CardBody>
        </Card>
      </div>

      {/* ------------------------------------------------------------------ */}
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
                  We cover {COVERAGE_LABEL}. Not in a listed metro? Choose &ldquo;Elsewhere
                  in&rdquo; your state.
                </p>
              )}
            </div>

            <Field
              id="addressLine1"
              label="Street address"
              autoComplete="street-address"
              required
              maxLength={200}
              hint={
                <span className="flex items-start gap-1.5">
                  <Lock aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
                  Private until the time you choose below. Before then the map shows an area about a
                  kilometre across, never the house.
                </span>
              }
              errors={fieldErrors.addressLine1}
            />

            <Field
              id="addressLine2"
              label="Apartment, unit or building"
              maxLength={120}
              hint="Optional. Shown at the same time as the street address."
              errors={fieldErrors.addressLine2}
            />

            <div className="grid gap-5 sm:grid-cols-2">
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
                id="neighborhood"
                label="Neighbourhood"
                maxLength={120}
                hint="Optional, and public. &ldquo;Willow Bend&rdquo;, &ldquo;near the high school&rdquo;."
                errors={fieldErrors.neighborhood}
              />
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <Field
                id="startDate"
                label="First day"
                type="date"
                hint="The day your sale opens."
                required
                errors={fieldErrors.startDate}
              />
              <Field
                id="endDate"
                label="Last day"
                type="date"
                hint="Leave blank for a one-day sale. Up to 2 weeks, same hours each day."
                errors={fieldErrors.endDate}
              />
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field
                id="startTime"
                label="Starts"
                type="time"
                required
                defaultValue="08:00"
                errors={fieldErrors.startTime}
              />
              <Field
                id="endTime"
                label="Ends"
                type="time"
                required
                defaultValue="14:00"
                errors={fieldErrors.endTime}
              />
            </div>

            <Field
              id="rainDate"
              label="Rain date"
              type="date"
              hint="Optional. Shown on the listing so people know your backup day."
              errors={fieldErrors.rainDate}
            />
            <p className="text-ink-muted text-sm">
              Your listing comes off the site as soon as the sale ends, and we delete it a week
              after that.
            </p>

            {/* ------------------------------------------------------------ */}
            <fieldset className="border-line border-t pt-5">
              <legend className="text-ink-strong text-sm font-medium">
                When should your exact address become visible?
              </legend>
              <p className="text-ink-muted mt-1 text-sm leading-relaxed">
                You can change this later, or take the listing down entirely. Either way the whole
                listing comes off the site when the sale ends, and we delete it, address included,
                a week later.
              </p>
              <div className="mt-3 space-y-2">
                {REVEAL_OPTIONS.map((option, index) => (
                  <label
                    key={option.value}
                    className="border-line-strong rounded-control flex cursor-pointer items-start gap-3 border p-3"
                  >
                    <input
                      type="radio"
                      name="revealOption"
                      value={option.value}
                      defaultChecked={index === 0}
                      required
                      className="text-accent mt-0.5 size-5"
                    />
                    <span>
                      <span className="text-ink-strong block font-medium">{option.label}</span>
                      <span className="text-ink-muted block text-sm leading-relaxed">
                        {option.hint}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
              {fieldErrors.revealOption ? (
                <p className="text-danger mt-1.5 text-sm">{fieldErrors.revealOption.join(". ")}</p>
              ) : null}
            </fieldset>
          </CardBody>
        </Card>
      </div>

      {/* ------------------------------------------------------------------ */}
      <div data-step="3" hidden={step !== 3}>
        <Card>
          <CardBody className="space-y-5 sm:p-8">
            <h2
              ref={step === 3 ? headingRef : undefined}
              tabIndex={-1}
              className="text-xl outline-none"
            >
              Details and contact
            </h2>

            <fieldset>
              <legend className="text-ink-strong text-sm font-medium">
                Payment you will take <span className="text-ink-muted">(optional)</span>
              </legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {PAYMENT_METHODS.map((method) => (
                  <label
                    key={method}
                    className="border-line-strong rounded-control flex cursor-pointer items-center gap-2.5 border px-3 py-2.5"
                  >
                    <input
                      type="checkbox"
                      name="paymentMethods"
                      value={method}
                      defaultChecked={method === "Cash"}
                      className="border-line-strong text-accent size-5 rounded"
                    />
                    <span className="text-ink text-sm">{method}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div>
              <label htmlFor="accessNotes" className="text-ink-strong block text-sm font-medium">
                Parking and access
              </label>
              <p id="accessNotes-hint" className="text-ink-muted mt-1 text-sm">
                Optional, and public from the moment the listing goes live — so keep it general
                until your address is out. &ldquo;Park on the street, not the drive.&rdquo;
              </p>
              <textarea
                id="accessNotes"
                name="accessNotes"
                maxLength={500}
                rows={3}
                aria-describedby="accessNotes-hint"
                className="border-line-strong bg-surface text-ink rounded-control mt-1.5 w-full border px-3 py-2 text-base"
              />
            </div>

            <Field
              id="publicContact"
              label="Public contact"
              maxLength={120}
              hint="Optional, and printed on the listing for anyone to see. Leave it blank unless you want to be contacted before the day."
              errors={fieldErrors.publicContact}
            />

            <div className="border-line space-y-5 border-t pt-5">
              <Field
                id="contactName"
                label="Your name"
                autoComplete="name"
                required
                maxLength={120}
                hint="For us, not for the listing."
                errors={fieldErrors.contactName}
              />

              <Field
                id="contactEmail"
                label="Your email"
                type="email"
                inputMode="email"
                autoComplete="email"
                required
                defaultValue={signedInEmail ?? undefined}
                hint={
                  signedInEmail
                    ? "From your account. We use it to tell you when the listing is published."
                    : "We send a confirmation link here. It is never published."
                }
                errors={fieldErrors.contactEmail}
              />
            </div>

            {/* Honeypot. Hidden from people and from assistive technology. */}
            <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
              <label htmlFor="website">Leave this field empty</label>
              <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" />
            </div>

            <div className="border-line border-t pt-5">
              <label className="flex cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  name="rulesAccepted"
                  required
                  className="border-line-strong text-accent mt-0.5 size-5 shrink-0 rounded"
                  aria-describedby={fieldErrors.rulesAccepted ? "rules-error" : undefined}
                />
                <span className="text-ink text-sm leading-relaxed">
                  This is a real garage sale at an address I control, and I understand that when the
                  reveal time arrives the street address is shown publicly.
                </span>
              </label>
              {fieldErrors.rulesAccepted ? (
                <p id="rules-error" className="text-danger mt-1.5 text-sm">
                  {fieldErrors.rulesAccepted.join(". ")}
                </p>
              ) : null}
            </div>
          </CardBody>
        </Card>
      </div>

      {/* ------------------------------------------------------------------ */}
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
        A person reads every listing before it appears. Nothing about your sale — including the area
        it is in — is public until then.
      </p>
    </form>
  );
}
