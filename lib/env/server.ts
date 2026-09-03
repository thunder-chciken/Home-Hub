import "server-only";

import { z } from "zod";

import { clientEnv } from "./client";

/**
 * Server-only environment. Importing this module from a client component is a
 * build error (enforced by `server-only`).
 *
 * Every integration is optional so the app runs with no credentials at all.
 * Use `features` to branch on what is actually configured rather than reading
 * these values directly.
 */
const serverSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1).optional(),
  STRIPE_SECRET_KEY: z.string().min(1).optional(),
  STRIPE_WEBHOOK_SECRET: z.string().min(1).optional(),
  RESEND_API_KEY: z.string().min(1).optional(),
  EMAIL_FROM: z.string().min(1).optional(),
  MAP_PROVIDER: z.enum(["mapbox", "google", "none"]).default("none"),
  CRON_SECRET: z.string().min(16, "CRON_SECRET must be at least 16 characters").optional(),
});

function optional(value: string | undefined): string | undefined {
  return value === undefined || value.trim() === "" ? undefined : value;
}

const parsed = serverSchema.safeParse({
  NODE_ENV: optional(process.env.NODE_ENV),
  SUPABASE_SERVICE_ROLE_KEY: optional(process.env.SUPABASE_SERVICE_ROLE_KEY),
  STRIPE_SECRET_KEY: optional(process.env.STRIPE_SECRET_KEY),
  STRIPE_WEBHOOK_SECRET: optional(process.env.STRIPE_WEBHOOK_SECRET),
  RESEND_API_KEY: optional(process.env.RESEND_API_KEY),
  EMAIL_FROM: optional(process.env.EMAIL_FROM),
  MAP_PROVIDER: optional(process.env.MAP_PROVIDER),
  CRON_SECRET: optional(process.env.CRON_SECRET),
});

if (!parsed.success) {
  throw new Error(
    `Invalid server environment configuration:\n${z.prettifyError(parsed.error)}\n\nSee .env.example.`,
  );
}

export const serverEnv = parsed.data;

/**
 * Which integrations are wired up. Every feature has a documented fallback in
 * `docs/INTEGRATIONS.md`; nothing here should ever throw at render time.
 */
export const features = {
  /** Database + auth. Off: data-backed pages render a "not configured" state. */
  database: Boolean(clientEnv.NEXT_PUBLIC_SUPABASE_URL && clientEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY),
  /** Privileged server-side database access for admin/cron work. */
  databaseAdmin: Boolean(
    clientEnv.NEXT_PUBLIC_SUPABASE_URL && parsed.data.SUPABASE_SERVICE_ROLE_KEY,
  ),
  /** Stripe checkout. Off: plans are shown, checkout buttons are disabled. */
  payments: Boolean(parsed.data.STRIPE_SECRET_KEY && clientEnv.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY),
  /** Stripe webhook verification. Off: the webhook route rejects everything. */
  paymentWebhooks: Boolean(parsed.data.STRIPE_SECRET_KEY && parsed.data.STRIPE_WEBHOOK_SECRET),
  /** Outbound email. Off: messages are logged to the server console instead. */
  email: Boolean(parsed.data.RESEND_API_KEY && parsed.data.EMAIL_FROM),
  /** Interactive maps. Off: the accessible list view is the only view. */
  maps:
    parsed.data.MAP_PROVIDER === "mapbox"
      ? Boolean(clientEnv.NEXT_PUBLIC_MAPBOX_TOKEN)
      : parsed.data.MAP_PROVIDER === "google",
  /** Scheduled jobs. Off: `/api/cron/*` refuses every request. */
  scheduledJobs: Boolean(parsed.data.CRON_SECRET),
} as const;

export type ServerEnv = typeof serverEnv;
export type Features = typeof features;
