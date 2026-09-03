import { z } from "zod";

/**
 * Public environment. Safe to import from client components.
 *
 * `NEXT_PUBLIC_*` values must be read as literal `process.env.X` expressions so
 * that Next.js can inline them into the browser bundle at build time. Do not
 * refactor these into a dynamic lookup.
 */
const clientSchema = z.object({
  NEXT_PUBLIC_APP_URL: z
    .url("NEXT_PUBLIC_APP_URL must be an absolute URL, e.g. http://localhost:3000")
    .default("http://localhost:3000")
    .transform((value) => value.replace(/\/+$/, "")),
  NEXT_PUBLIC_APP_NAME: z.string().min(1).default("Plano Home Hub"),
  NEXT_PUBLIC_DEMO_MODE: z
    .enum(["true", "false"])
    .default("true")
    .transform((value) => value === "true"),
  NEXT_PUBLIC_SUPABASE_URL: z.url().optional(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1).optional(),
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: z.string().min(1).optional(),
  NEXT_PUBLIC_MAPBOX_TOKEN: z.string().min(1).optional(),
});

/** Treat empty strings in `.env` files as "not set". */
function optional(value: string | undefined): string | undefined {
  return value === undefined || value.trim() === "" ? undefined : value;
}

const parsed = clientSchema.safeParse({
  NEXT_PUBLIC_APP_URL: optional(process.env.NEXT_PUBLIC_APP_URL),
  NEXT_PUBLIC_APP_NAME: optional(process.env.NEXT_PUBLIC_APP_NAME),
  NEXT_PUBLIC_DEMO_MODE: optional(process.env.NEXT_PUBLIC_DEMO_MODE),
  NEXT_PUBLIC_SUPABASE_URL: optional(process.env.NEXT_PUBLIC_SUPABASE_URL),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: optional(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: optional(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY),
  NEXT_PUBLIC_MAPBOX_TOKEN: optional(process.env.NEXT_PUBLIC_MAPBOX_TOKEN),
});

if (!parsed.success) {
  throw new Error(
    `Invalid public environment configuration:\n${z.prettifyError(parsed.error)}\n\nSee .env.example.`,
  );
}

export const clientEnv = parsed.data;

export type ClientEnv = typeof clientEnv;
