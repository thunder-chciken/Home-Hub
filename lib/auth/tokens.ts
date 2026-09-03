import "server-only";

import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

import { createSupabaseAdminClient } from "@/lib/db/admin";

/**
 * Time-limited verification tokens (spec §13).
 *
 * Only the SHA-256 hash is stored. The plaintext exists in exactly one place —
 * the link in the email — so a database leak hands an attacker hashes rather
 * than working verification links.
 *
 * Tokens are single-use: consuming one stamps `consumed_at`, and a second
 * attempt finds it already consumed. Expired and consumed rows are cleaned up
 * by `purge_expired_verification_tokens()` on a schedule.
 */

export const VERIFICATION_TOKEN_TTL_HOURS = 48;

export type VerificationPurpose = "service_request" | "garage_sale" | "email_change";

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/**
 * Issue a token. Returns the plaintext, which the caller must put in a link and
 * then forget — it is not recoverable afterwards.
 */
export async function issueVerificationToken(params: {
  purpose: VerificationPurpose;
  email: string;
  entityId: string;
  ttlHours?: number;
}): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date();
  expiresAt.setHours(expiresAt.getHours() + (params.ttlHours ?? VERIFICATION_TOKEN_TTL_HOURS));

  const admin = createSupabaseAdminClient();
  const { error } = await admin.from("verification_tokens").insert({
    token_hash: hashToken(token),
    purpose: params.purpose,
    email: params.email,
    entity_id: params.entityId,
    expires_at: expiresAt.toISOString(),
  });

  if (error) throw new Error(`Could not issue verification token: ${error.message}`);

  return token;
}

export type ConsumeResult =
  | { ok: true; entityId: string; email: string }
  | { ok: false; reason: "unknown" | "expired" | "already_used" };

/**
 * Consume a token exactly once.
 *
 * The lookup is by hash, so an attacker holding the table still needs the
 * plaintext. The comparison of the stored hash uses `timingSafeEqual` — the
 * lookup itself is already constant in the useful sense, but the explicit
 * comparison keeps the intent obvious to the next reader.
 */
export async function consumeVerificationToken(
  token: string,
  purpose: VerificationPurpose,
): Promise<ConsumeResult> {
  const hash = hashToken(token);
  const admin = createSupabaseAdminClient();

  const { data: row } = await admin
    .from("verification_tokens")
    .select("id, token_hash, entity_id, email, expires_at, consumed_at")
    .eq("token_hash", hash)
    .eq("purpose", purpose)
    .maybeSingle();

  if (!row) return { ok: false, reason: "unknown" };

  const stored = Buffer.from(row.token_hash, "utf8");
  const provided = Buffer.from(hash, "utf8");
  if (stored.length !== provided.length || !timingSafeEqual(stored, provided)) {
    return { ok: false, reason: "unknown" };
  }

  if (row.consumed_at) return { ok: false, reason: "already_used" };
  if (new Date(row.expires_at) <= new Date()) return { ok: false, reason: "expired" };

  // Conditional update: the `is` filter means two simultaneous clicks cannot
  // both consume the same token — the second matches no row.
  const { data: claimed } = await admin
    .from("verification_tokens")
    .update({ consumed_at: new Date().toISOString() })
    .eq("id", row.id)
    .is("consumed_at", null)
    .select("id")
    .maybeSingle();

  if (!claimed) return { ok: false, reason: "already_used" };

  return { ok: true, entityId: row.entity_id as string, email: row.email as string };
}
