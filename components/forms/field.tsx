import type { InputHTMLAttributes, ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * Labelled text input with accessible error wiring.
 *
 * The error is tied to the input with `aria-describedby` and `aria-invalid`, so
 * a screen reader announces it on focus rather than leaving the user to guess
 * why the form was rejected. Errors are never colour-only — they carry text.
 */
export function Field({
  id,
  label,
  errors,
  hint,
  className,
  ...props
}: {
  id: string;
  label: string;
  errors?: string[];
  hint?: ReactNode;
} & InputHTMLAttributes<HTMLInputElement>) {
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const hasError = Boolean(errors?.length);

  return (
    <div className={className}>
      <label htmlFor={id} className="text-ink-strong block text-sm font-medium">
        {label}
      </label>
      {hint ? (
        <p id={hintId} className="text-ink-muted mt-1 text-sm">
          {hint}
        </p>
      ) : null}
      <input
        id={id}
        name={props.name ?? id}
        aria-invalid={hasError || undefined}
        aria-describedby={cn(hint && hintId, hasError && errorId) || undefined}
        className={cn(
          "bg-surface text-ink rounded-control mt-1.5 min-h-11 w-full border px-3 py-2 text-base",
          hasError ? "border-danger" : "border-line-strong",
        )}
        {...props}
      />
      {hasError ? (
        <p id={errorId} className="text-danger mt-1.5 text-sm">
          {errors!.join(". ")}
        </p>
      ) : null}
    </div>
  );
}
