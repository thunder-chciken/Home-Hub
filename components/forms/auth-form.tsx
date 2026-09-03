"use client";

import { CircleAlert } from "lucide-react";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";

import { Field } from "@/components/forms/field";
import { Button } from "@/components/ui/button";
import { signIn, signUp, type AuthFormState } from "@/lib/auth/actions";

const initialState: AuthFormState = { error: null };

function SubmitButton({ label, pendingLabel }: { label: string; pendingLabel: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="lg" block disabled={pending}>
      {pending ? pendingLabel : label}
    </Button>
  );
}

/**
 * Sign-in and sign-up, sharing one shell.
 *
 * The form posts to a server action, so it works without JavaScript: the
 * `useActionState` progressive enhancement adds pending state and inline errors
 * on top of a form that already functions.
 */
export function AuthForm({ mode, next }: { mode: "sign-in" | "sign-up"; next?: string }) {
  const action = mode === "sign-in" ? signIn : signUp;
  const [state, formAction] = useActionState(action, initialState);

  return (
    <form action={formAction} className="space-y-5" noValidate>
      {next ? <input type="hidden" name="next" value={next} /> : null}

      {state.error ? (
        // Focusable and announced: an error the user never hears about is an
        // error they cannot act on.
        <div
          role="alert"
          tabIndex={-1}
          className="border-danger/30 bg-danger-tint rounded-control flex items-start gap-2.5 border p-3"
        >
          <CircleAlert aria-hidden="true" className="text-danger mt-0.5 size-5 shrink-0" />
          <p className="text-ink text-sm leading-relaxed">{state.error}</p>
        </div>
      ) : null}

      {mode === "sign-up" ? (
        <Field
          id="displayName"
          label="Your name"
          autoComplete="name"
          required
          errors={state.fieldErrors?.displayName}
        />
      ) : null}

      <Field
        id="email"
        label="Email address"
        type="email"
        inputMode="email"
        autoComplete="email"
        required
        errors={state.fieldErrors?.email}
      />

      <Field
        id="password"
        label="Password"
        type="password"
        autoComplete={mode === "sign-in" ? "current-password" : "new-password"}
        required
        hint={mode === "sign-up" ? "At least 12 characters. Longer beats complicated." : undefined}
        errors={state.fieldErrors?.password}
      />

      <SubmitButton
        label={mode === "sign-in" ? "Sign in" : "Create account"}
        pendingLabel={mode === "sign-in" ? "Signing in…" : "Creating account…"}
      />
    </form>
  );
}
