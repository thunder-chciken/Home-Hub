import "server-only";

import { siteConfig } from "@/lib/config/site";
import type { EmailMessage } from "@/lib/email/send";

/**
 * Transactional email templates.
 *
 * Deviation from spec §4, which suggests React Email: these are plain typed
 * functions returning subject/text/html. React Email is a sizeable dependency
 * whose value is component reuse across a large template library, and there are
 * currently a handful of short messages. The shapes here are self-contained, so
 * swapping the renderer later touches only this file.
 *
 * Every template ships a text part as well as HTML — some people read mail in
 * plain text, and the text part is also what gets logged locally when Resend is
 * not configured.
 */

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/** Shared shell: a readable, restrained layout that survives most mail clients. */
function layout(bodyHtml: string, footerNote?: string): string {
  return `<!doctype html>
<html lang="en"><body style="margin:0;padding:24px;background:#f7f4ec;font-family:-apple-system,'Segoe UI',sans-serif;color:#202a33;line-height:1.6">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto">
    <tr><td style="padding-bottom:16px">
      <span style="font-size:18px;font-weight:600;color:#0b2742">${escapeHtml(siteConfig.name)}</span>
    </td></tr>
    <tr><td style="background:#ffffff;border:1px solid #e0dcd2;border-radius:12px;padding:24px">
      ${bodyHtml}
    </td></tr>
    <tr><td style="padding-top:16px;font-size:13px;color:#5a6672">
      ${footerNote ? `<p style="margin:0 0 8px">${footerNote}</p>` : ""}
      <p style="margin:0">${escapeHtml(siteConfig.name)} — serving ${escapeHtml(siteConfig.coverage.label)}.
      We are a connection service; we do not perform the work or guarantee its outcome.</p>
    </td></tr>
  </table>
</body></html>`;
}

function button(href: string, label: string): string {
  return `<p style="margin:24px 0"><a href="${escapeHtml(href)}" style="display:inline-block;background:#2367a3;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:500">${escapeHtml(label)}</a></p>`;
}

/** Sent to an anonymous submitter. Nothing is shared until they click. */
export function verifyServiceRequestEmail(params: {
  to: string;
  name: string;
  title: string;
  verifyUrl: string;
  expiresInHours: number;
}): EmailMessage {
  const subject = `Confirm your ${siteConfig.name} request`;

  const text = `Hi ${params.name},

Please confirm this email address so we can start work on your request:

  ${params.title}

Confirm it here:
${params.verifyUrl}

The link expires in ${params.expiresInHours} hours.

Until you confirm, nothing happens: your request is not reviewed and it is not
shared with anybody. If you did not make this request, ignore this email and
nothing will be sent.

— ${siteConfig.name}`;

  const html = layout(
    `<p style="margin:0 0 12px">Hi ${escapeHtml(params.name)},</p>
     <p style="margin:0 0 12px">Please confirm this email address so we can start work on your request:</p>
     <p style="margin:0 0 12px;padding:12px;background:#faf8f3;border-radius:8px"><strong>${escapeHtml(params.title)}</strong></p>
     ${button(params.verifyUrl, "Confirm my request")}
     <p style="margin:0;font-size:14px;color:#5a6672">The link expires in ${params.expiresInHours} hours. Until you confirm, nothing happens — your request is not reviewed and it is not shared with anybody.</p>`,
    "If you did not make this request, ignore this email and nothing will be sent.",
  );

  return { to: params.to, subject, text, html, type: "service_request.verify" };
}

/** Sent once a request has been confirmed and has entered the review queue. */
export function requestReceivedEmail(params: {
  to: string;
  name: string;
  title: string;
  userId?: string | null;
}): EmailMessage {
  const subject = "We have your request";

  const text = `Hi ${params.name},

Thanks — your request is confirmed:

  ${params.title}

A person on our team reads every request before it goes anywhere. Once it is
reviewed we will share it with up to three local providers who work in that
category and serve your ZIP code. Never more than three, and only the ones we
think are actually relevant.

You will hear from us again when that happens. If we cannot match it yet, we
will tell you honestly rather than sending it to somebody unsuitable.

— ${siteConfig.name}`;

  const html = layout(
    `<p style="margin:0 0 12px">Hi ${escapeHtml(params.name)},</p>
     <p style="margin:0 0 12px">Thanks — your request is confirmed:</p>
     <p style="margin:0 0 16px;padding:12px;background:#faf8f3;border-radius:8px"><strong>${escapeHtml(params.title)}</strong></p>
     <p style="margin:0 0 12px">A person on our team reads every request before it goes anywhere. Once it is reviewed we will share it with up to three local providers who work in that category and serve your ZIP code.</p>
     <p style="margin:0;font-size:14px;color:#5a6672">If we cannot match it yet, we will tell you honestly rather than sending it to somebody unsuitable.</p>`,
  );

  return {
    to: params.to,
    subject,
    text,
    html,
    type: "service_request.received",
    userId: params.userId,
  };
}

/** Sent to a homeowner when their request has been shared with providers. */
export function requestMatchedEmail(params: {
  to: string;
  name: string;
  title: string;
  providerNames: readonly string[];
  userId?: string | null;
}): EmailMessage {
  const subject = "Your request has been shared with local providers";
  const list = params.providerNames.map((provider) => `  • ${provider}`).join("\n");

  const text = `Hi ${params.name},

Your request has been shared with ${params.providerNames.length} provider${params.providerNames.length === 1 ? "" : "s"}:

${list}

They can now see the details you gave us, including your address and contact
details, and they may contact you using the method you chose. Nobody else has
been given access.

You are under no obligation to any of them. Compare whoever responds, ask your
own questions, and hire the one you want — or nobody at all.

— ${siteConfig.name}`;

  const html = layout(
    `<p style="margin:0 0 12px">Hi ${escapeHtml(params.name)},</p>
     <p style="margin:0 0 12px">Your request <strong>${escapeHtml(params.title)}</strong> has been shared with ${params.providerNames.length} provider${params.providerNames.length === 1 ? "" : "s"}:</p>
     <ul style="margin:0 0 16px;padding-left:20px">${params.providerNames.map((p) => `<li>${escapeHtml(p)}</li>`).join("")}</ul>
     <p style="margin:0 0 12px">They can see the details you gave us and may contact you using the method you chose. Nobody else has been given access.</p>
     <p style="margin:0;font-size:14px;color:#5a6672">You are under no obligation to any of them.</p>`,
  );

  return {
    to: params.to,
    subject,
    text,
    html,
    type: "service_request.matched",
    userId: params.userId,
  };
}

/** Sent to a provider when an administrator assigns them a lead. */
export function leadAssignedEmail(params: {
  to: string;
  providerName: string;
  categoryName: string;
  marketName: string;
  zipCode: string;
  leadsUrl: string;
  userId?: string | null;
}): EmailMessage {
  const subject = `New ${params.categoryName} lead in ${params.marketName}`;

  const text = `${params.providerName},

You have been assigned a new lead:

  ${params.categoryName} — ${params.marketName} ${params.zipCode}

The homeowner's details are on your leads page:
${params.leadsUrl}

This request has been shared with no more than three providers, and the
homeowner consented to that. Please contact them using the method they chose,
and use their details only for this job.

— ${siteConfig.name}`;

  const html = layout(
    `<p style="margin:0 0 12px">${escapeHtml(params.providerName)},</p>
     <p style="margin:0 0 12px">You have been assigned a new lead:</p>
     <p style="margin:0 0 12px;padding:12px;background:#faf8f3;border-radius:8px"><strong>${escapeHtml(params.categoryName)}</strong> — ${escapeHtml(params.marketName)} ${escapeHtml(params.zipCode)}</p>
     ${button(params.leadsUrl, "View the lead")}
     <p style="margin:0;font-size:14px;color:#5a6672">This request has been shared with no more than three providers. Please contact the homeowner using the method they chose, and use their details only for this job.</p>`,
  );

  return { to: params.to, subject, text, html, type: "lead.assigned", userId: params.userId };
}

/** Sent to a homeowner when we could not match their request. */
export function requestRejectedEmail(params: {
  to: string;
  name: string;
  title: string;
  reason: string;
  userId?: string | null;
}): EmailMessage {
  const subject = `About your ${siteConfig.name} request`;

  const text = `Hi ${params.name},

We are not able to take your request forward:

  ${params.title}

Reason: ${params.reason}

We would rather tell you straight than pass it to somebody unsuitable. If you
think we have got this wrong, reply and tell us — a person reads these.

— ${siteConfig.name}`;

  const html = layout(
    `<p style="margin:0 0 12px">Hi ${escapeHtml(params.name)},</p>
     <p style="margin:0 0 12px">We are not able to take your request forward:</p>
     <p style="margin:0 0 12px;padding:12px;background:#faf8f3;border-radius:8px"><strong>${escapeHtml(params.title)}</strong></p>
     <p style="margin:0 0 12px"><strong>Reason:</strong> ${escapeHtml(params.reason)}</p>
     <p style="margin:0;font-size:14px;color:#5a6672">We would rather tell you straight than pass it to somebody unsuitable. If you think we have got this wrong, reply and tell us — a person reads these.</p>`,
  );

  return {
    to: params.to,
    subject,
    text,
    html,
    type: "service_request.rejected",
    userId: params.userId,
  };
}
