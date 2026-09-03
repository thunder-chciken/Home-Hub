"use client";

import { CircleAlert, CircleCheck } from "lucide-react";
import { useActionState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";

import { Button, type ButtonProps } from "@/components/ui/button";
import type { AdminActionState } from "@/lib/requests/admin-actions";

const initialState: AdminActionState = { error: null };

function Submit({
  label,
  pendingLabel,
  variant,
  size,
}: {
  label: string;
  pendingLabel: string;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
}) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant={variant} size={size ?? "sm"} disabled={pending}>
      {pending ? pendingLabel : label}
    </Button>
  );
}

/**
 * A server action wrapped in a form with its own inline result.
 *
 * Each instance owns its own state, so approving one request does not paint a
 * success message onto every other row in the queue.
 */
export function ActionForm({
  action,
  label,
  pendingLabel,
  variant,
  size,
  children,
  className,
}: {
  action: (state: AdminActionState, formData: FormData) => Promise<AdminActionState>;
  label: string;
  pendingLabel: string;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
  children?: ReactNode;
  className?: string;
}) {
  const [state, formAction] = useActionState(action, initialState);

  return (
    <form action={formAction} className={className}>
      {children}
      <Submit label={label} pendingLabel={pendingLabel} variant={variant} size={size} />

      {state.error ? (
        <p role="alert" className="text-danger mt-2 flex items-start gap-1.5 text-sm">
          <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {state.error}
        </p>
      ) : null}
      {state.success ? (
        <p role="status" className="text-green mt-2 flex items-start gap-1.5 text-sm">
          <CircleCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {state.success}
        </p>
      ) : null}
    </form>
  );
}
