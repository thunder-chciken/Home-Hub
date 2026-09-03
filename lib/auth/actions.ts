"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { safeRedirectPath } from "@/lib/auth/redirects";
import { createSupabaseServerClient } from "@/lib/db/server";
import { features } from "@/lib/env/server";

/**
 * Authentication server actions.
 *
 * Validation runs here as well as in the browser — the client copy is a
 * courtesy for the person typing, and this one is the one that counts.
 */

export type AuthFormState = {
  error: string | null;
  fieldErrors?: Record<string, string[]>;
};

const credentialsSchema = z.object({
  email: z.email("Enter a valid email address"),
  password: z.string().min(1, "Enter your password"),
});

const signUpSchema = z.object({
  email: z.email("Enter a valid email address"),
  // Length beats composition rules: NIST guidance, and it is what actually
  // resists guessing. No "must contain a symbol" theatre.
  password: z.string().min(12, "Use at least 12 characters"),
  displayName: z.string().trim().min(1, "Tell us what to call you").max(80),
});

/**
 * Deliberately identical for "no such account" and "wrong password".
 * Telling them apart is an account-enumeration oracle (spec §13).
 */
const GENERIC_CREDENTIAL_ERROR = "That email address and password do not match an account.";

export async function signIn(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  if (!features.database) {
    return { error: "Accounts are not available in this environment." };
  }

  const parsed = credentialsSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return {
      error: "Check the details below.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
    };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    // Rate limiting is worth surfacing accurately — it is not a hint about
    // whether the account exists, and a user who is locked out deserves to know.
    if (error.status === 429) {
      return { error: "Too many attempts. Wait a few minutes and try again." };
    }
    return { error: GENERIC_CREDENTIAL_ERROR };
  }

  const next = safeRedirectPath(formData.get("next")?.toString());
  revalidatePath("/", "layout");
  redirect(next);
}

export async function signUp(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  if (!features.database) {
    return { error: "Accounts are not available in this environment." };
  }

  const parsed = signUpSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    displayName: formData.get("displayName"),
  });

  if (!parsed.success) {
    return {
      error: "Check the details below.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
    };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      // Role is never taken from here. The database trigger that creates the
      // profile hard-codes 'homeowner'; becoming a provider member or an admin
      // is a separate privileged action.
      data: { display_name: parsed.data.displayName },
    },
  });

  if (error) {
    if (error.status === 429) {
      return { error: "Too many attempts. Wait a few minutes and try again." };
    }
    // Supabase does not reveal whether the address was already registered, and
    // neither do we.
    return { error: "We could not create that account. Try again in a moment." };
  }

  const next = safeRedirectPath(formData.get("next")?.toString());
  revalidatePath("/", "layout");
  redirect(next);
}

export async function signOut() {
  if (!features.database) redirect("/");

  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/");
}
