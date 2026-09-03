import "server-only";

import { createSupabaseAdminClient } from "@/lib/db/admin";
import { features, serverEnv } from "@/lib/env/server";

/**
 * Transactional email.
 *
 * Behind an adapter with a deliberate local fallback: when Resend is not
 * configured the message is written to the server log — verification link and
 * all — so a developer can complete the whole flow end to end without an email
 * account. That is the difference between a workflow you can actually test and
 * one you can only read about.
 *
 * Every send is also recorded in `notifications`, so the admin dashboard can
 * show what was sent and when, and a failed send leaves evidence rather than
 * disappearing.
 */

export type EmailMessage = {
  to: string;
  subject: string;
  text: string;
  html: string;
  /** Stable identifier for the template, e.g. `service_request.verify`. */
  type: string;
  /** Set when the recipient has an account, so it appears in their notifications. */
  userId?: string | null;
};

export type SendResult = { delivered: boolean; loggedOnly: boolean; error?: string };

function redact(email: string): string {
  const [name, domain] = email.split("@");
  if (!name || !domain) return "<redacted>";
  const head = name.slice(0, 2);
  return `${head}${"*".repeat(Math.max(name.length - 2, 1))}@${domain}`;
}

async function record(message: EmailMessage, status: string, error?: string) {
  if (!features.databaseAdmin) return;
  try {
    const admin = createSupabaseAdminClient();
    await admin.from("notifications").insert({
      user_id: message.userId ?? null,
      to_email: message.to,
      type: message.type,
      subject: message.subject,
      body: message.text,
      channel: "email",
      status,
      sent_at: status === "sent" ? new Date().toISOString() : null,
      error: error ?? null,
    });
  } catch (cause) {
    // A notification we failed to record must not break the flow that sent it.
    console.error("Could not record notification", {
      type: message.type,
      cause: cause instanceof Error ? cause.message : String(cause),
    });
  }
}

export async function sendEmail(message: EmailMessage): Promise<SendResult> {
  if (!features.email) {
    // Local development. The full body — including any verification link — goes
    // to the server console on purpose, so the flow is completable offline.
    console.info(
      [
        "",
        "─".repeat(72),
        `EMAIL (not sent — Resend is not configured)`,
        `To:      ${message.to}`,
        `Subject: ${message.subject}`,
        "─".repeat(72),
        message.text,
        "─".repeat(72),
        "",
      ].join("\n"),
    );
    await record(message, "sent");
    return { delivered: false, loggedOnly: true };
  }

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${serverEnv.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: serverEnv.EMAIL_FROM,
        to: [message.to],
        subject: message.subject,
        text: message.text,
        html: message.html,
      }),
    });

    if (!response.ok) {
      const detail = await response.text();
      // Recipient addresses are redacted from production logs (spec §13).
      console.error("Email send failed", {
        type: message.type,
        to: redact(message.to),
        status: response.status,
        detail: detail.slice(0, 300),
      });
      await record(message, "failed", `HTTP ${response.status}`);
      return { delivered: false, loggedOnly: false, error: "send_failed" };
    }

    await record(message, "sent");
    return { delivered: true, loggedOnly: false };
  } catch (cause) {
    const error = cause instanceof Error ? cause.message : String(cause);
    console.error("Email send threw", { type: message.type, to: redact(message.to), error });
    await record(message, "failed", error);
    return { delivered: false, loggedOnly: false, error };
  }
}
