/**
 * Safe redirect handling.
 *
 * A `?next=` parameter that is echoed back into a redirect without validation
 * is an open redirect: an attacker sends `/sign-in?next=https://evil.example`,
 * the victim signs in on the genuine site, and lands on a convincing fake.
 *
 * The allowlist here is structural rather than a blocklist of bad prefixes:
 * only a path starting with a single `/` is ever accepted, so no absolute URL,
 * protocol-relative URL (`//evil.example`) or backslash variant can survive.
 */

/** Where each role lands when no explicit destination was requested. */
export const DEFAULT_REDIRECT = "/dashboard";

export function safeRedirectPath(
  candidate: string | null | undefined,
  fallback = DEFAULT_REDIRECT,
): string {
  if (!candidate) return fallback;

  const value = candidate.trim();

  // Must be a site-relative path...
  if (!value.startsWith("/")) return fallback;
  // ...and not a protocol-relative URL, which also starts with a slash.
  if (value.startsWith("//")) return fallback;
  // Backslashes are normalised to slashes by some clients: `/\evil.example`.
  if (value.startsWith("/\\")) return fallback;
  // Control characters have no business in a path.
  if (/[\u0000-\u001f\u007f]/.test(value)) return fallback;

  return value;
}
