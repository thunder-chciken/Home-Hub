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
<html lang="en"><body style="margin:0;padding:24px;background:#f7f4ee;font-family:-apple-system,'Segoe UI',sans-serif;color:#443f38;line-height:1.6">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto">
    <tr><td style="padding-bottom:16px">
      <span style="font-size:18px;font-weight:600;color:#2f2b26">${escapeHtml(siteConfig.name)}</span>
    </td></tr>
    <tr><td style="background:#ffffff;border:1px solid #e3ded4;border-radius:12px;padding:24px">
      ${bodyHtml}
    </td></tr>
    <tr><td style="padding-top:16px;font-size:13px;color:#6a655c">
      ${footerNote ? `<p style="margin:0 0 8px">${footerNote}</p>` : ""}
      <p style="margin:0">${escapeHtml(siteConfig.name)} — serving ${escapeHtml(siteConfig.coverage.label)}.
      We are a connection service; we do not perform the work or guarantee its outcome.</p>
    </td></tr>
  </table>
</body></html>`;
}

function button(href: string, label: string): string {
  return `<p style="margin:24px 0"><a href="${escapeHtml(href)}" style="display:inline-block;background:#5f7150;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:500">${escapeHtml(label)}</a></p>`;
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
     <p style="margin:0 0 12px;padding:12px;background:#efeae1;border-radius:8px"><strong>${escapeHtml(params.title)}</strong></p>
     ${button(params.verifyUrl, "Confirm my request")}
     <p style="margin:0;font-size:14px;color:#6a655c">The link expires in ${params.expiresInHours} hours. Until you confirm, nothing happens — your request is not reviewed and it is not shared with anybody.</p>`,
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
     <p style="margin:0 0 16px;padding:12px;background:#efeae1;border-radius:8px"><strong>${escapeHtml(params.title)}</strong></p>
     <p style="margin:0 0 12px">A person on our team reads every request before it goes anywhere. Once it is reviewed we will share it with up to three local providers who work in that category and serve your ZIP code.</p>
     <p style="margin:0;font-size:14px;color:#6a655c">If we cannot match it yet, we will tell you honestly rather than sending it to somebody unsuitable.</p>`,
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
     <p style="margin:0;font-size:14px;color:#6a655c">You are under no obligation to any of them.</p>`,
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
     <p style="margin:0 0 12px;padding:12px;background:#efeae1;border-radius:8px"><strong>${escapeHtml(params.categoryName)}</strong> — ${escapeHtml(params.marketName)} ${escapeHtml(params.zipCode)}</p>
     ${button(params.leadsUrl, "View the lead")}
     <p style="margin:0;font-size:14px;color:#6a655c">This request has been shared with no more than three providers. Please contact the homeowner using the method they chose, and use their details only for this job.</p>`,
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
     <p style="margin:0 0 12px;padding:12px;background:#efeae1;border-radius:8px"><strong>${escapeHtml(params.title)}</strong></p>
     <p style="margin:0 0 12px"><strong>Reason:</strong> ${escapeHtml(params.reason)}</p>
     <p style="margin:0;font-size:14px;color:#6a655c">We would rather tell you straight than pass it to somebody unsuitable. If you think we have got this wrong, reply and tell us — a person reads these.</p>`,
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

/** Sent when an application is approved. */
export function providerApprovedEmail(params: {
  to: string;
  businessName: string;
  published: boolean;
  userId?: string | null;
}): EmailMessage {
  const subject = `${params.businessName} has been approved`;

  const text = `Good news — ${params.businessName} has been approved.

${
  params.published
    ? "Your profile is live, and you can start receiving leads in the categories and areas you listed."
    : "Your profile is not published yet — we will let you know as soon as it goes live."
}

A reminder of what approval does and does not mean. It means a person reviewed
your business and the documents you gave us. It does not mean we have verified
your licence with the state, confirmed your insurance is currently in force, or
checked your work. What we publish about your credentials says exactly what we
looked at, and nothing more.

Please keep your licence and insurance details current. We will remind you
before anything on file expires.

— ${siteConfig.name}`;

  const html = layout(
    `<p style="margin:0 0 12px">Good news — <strong>${escapeHtml(params.businessName)}</strong> has been approved.</p>
     <p style="margin:0 0 12px">${
       params.published
         ? "Your profile is live, and you can start receiving leads in the categories and areas you listed."
         : "Your profile is not published yet — we will let you know as soon as it goes live."
     }</p>
     ${button(`${siteConfig.url}/dashboard/provider/profile`, "Open your dashboard")}
     <p style="margin:0;font-size:14px;color:#6a655c">Approval means a person reviewed your business and the documents you gave us. It does not mean we verified your licence with the state or confirmed your insurance is currently in force — what we publish says exactly what we looked at, and nothing more.</p>`,
  );

  return { to: params.to, subject, text, html, type: "provider.approved", userId: params.userId };
}

/** Sent when a reviewer needs something changed before they can approve. */
export function providerChangesRequestedEmail(params: {
  to: string;
  businessName: string;
  notes: string;
  userId?: string | null;
}): EmailMessage {
  const subject = `We need a little more for ${params.businessName}`;

  const text = `We have looked at the application for ${params.businessName} and need a
few things changed before we can approve it:

${params.notes}

Your application is saved exactly as you left it. Make the changes and submit
again — it comes straight back to us.

— ${siteConfig.name}`;

  const html = layout(
    `<p style="margin:0 0 12px">We have looked at the application for <strong>${escapeHtml(params.businessName)}</strong> and need a few things changed before we can approve it:</p>
     <p style="margin:0 0 16px;padding:12px;background:#efeae1;border-radius:8px;white-space:pre-wrap">${escapeHtml(params.notes)}</p>
     ${button(`${siteConfig.url}/dashboard/provider/profile`, "Update your application")}
     <p style="margin:0;font-size:14px;color:#6a655c">Your application is saved exactly as you left it.</p>`,
  );

  return {
    to: params.to,
    subject,
    text,
    html,
    type: "provider.changes_requested",
    userId: params.userId,
  };
}

/** Sent when an application will not be taken forward. */
export function providerRejectedEmail(params: {
  to: string;
  businessName: string;
  reason: string;
  userId?: string | null;
}): EmailMessage {
  const subject = `About the application for ${params.businessName}`;

  const text = `We are not able to list ${params.businessName} at the moment.

Reason: ${params.reason}

If you think we have got this wrong, or the situation changes, reply and tell
us — a person reads these.

— ${siteConfig.name}`;

  const html = layout(
    `<p style="margin:0 0 12px">We are not able to list <strong>${escapeHtml(params.businessName)}</strong> at the moment.</p>
     <p style="margin:0 0 12px"><strong>Reason:</strong> ${escapeHtml(params.reason)}</p>
     <p style="margin:0;font-size:14px;color:#6a655c">If you think we have got this wrong, or the situation changes, reply and tell us — a person reads these.</p>`,
  );

  return { to: params.to, subject, text, html, type: "provider.rejected", userId: params.userId };
}

/** Sent ahead of a credential expiring, and again once it has. */
export function credentialExpiringEmail(params: {
  to: string;
  businessName: string;
  credentialName: string;
  expiresAt: string;
  alreadyExpired: boolean;
  userId?: string | null;
}): EmailMessage {
  const subject = params.alreadyExpired
    ? `${params.credentialName} has expired`
    : `${params.credentialName} expires soon`;

  const text = `${params.businessName},

Your ${params.credentialName} ${params.alreadyExpired ? "expired on" : "expires on"} ${params.expiresAt}.

${
  params.alreadyExpired
    ? "We have removed the statement about it from your public profile, because it is no longer true. Upload the current document and we will review it."
    : "Upload the renewed document before then and we will review it, so nothing disappears from your profile."
}

— ${siteConfig.name}`;

  const html = layout(
    `<p style="margin:0 0 12px">${escapeHtml(params.businessName)},</p>
     <p style="margin:0 0 12px">Your <strong>${escapeHtml(params.credentialName)}</strong> ${params.alreadyExpired ? "expired on" : "expires on"} ${escapeHtml(params.expiresAt)}.</p>
     <p style="margin:0 0 12px">${
       params.alreadyExpired
         ? "We have removed the statement about it from your public profile, because it is no longer true. Upload the current document and we will review it."
         : "Upload the renewed document before then and we will review it, so nothing disappears from your profile."
     }</p>
     ${button(`${siteConfig.url}/dashboard/provider/credentials`, "Manage credentials")}`,
  );

  return {
    to: params.to,
    subject,
    text,
    html,
    type: "provider.credential_expiring",
    userId: params.userId,
  };
}

// -----------------------------------------------------------------------------
// Garage sales
//
// Every one of these says something about the address, because that is the part
// of posting a garage sale that has a consequence. A poster should never have to
// guess when their street address becomes visible.
// -----------------------------------------------------------------------------

/** Formats a reveal instant the way a person would say it. */
function whenInMarketTime(iso: string): string {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: siteConfig.coverage.timeZone,
  }).format(new Date(iso));
}

/** Sent to an anonymous poster. The listing does nothing until they click. */
export function verifyGarageSaleEmail(params: {
  to: string;
  name: string;
  title: string;
  verifyUrl: string;
  expiresInHours: number;
}): EmailMessage {
  const subject = `Confirm your garage sale listing`;

  const text = `Hi ${params.name},

Please confirm this email address so we can review your listing:

  ${params.title}

Confirm it here:
${params.verifyUrl}

The link expires in ${params.expiresInHours} hours.

Until you confirm, nothing happens: your listing is not reviewed, it does not
appear anywhere, and your address is not shown to anybody. If you did not post
this, ignore this email and the listing will quietly expire.

— ${siteConfig.name}`;

  const html = layout(
    `<p style="margin:0 0 12px">Hi ${escapeHtml(params.name)},</p>
     <p style="margin:0 0 12px">Please confirm this email address so we can review your listing:</p>
     <p style="margin:0 0 12px;padding:12px;background:#efeae1;border-radius:8px"><strong>${escapeHtml(params.title)}</strong></p>
     ${button(params.verifyUrl, "Confirm my listing")}
     <p style="margin:0;font-size:14px;color:#6a655c">The link expires in ${params.expiresInHours} hours. Until you confirm, your listing does not appear anywhere and your address is not shown to anybody.</p>`,
    "If you did not post this, ignore this email and the listing will quietly expire.",
  );

  return { to: params.to, subject, text, html, type: "garage_sale.verify" };
}

/** Sent once a listing has entered the review queue. */
export function garageSaleReceivedEmail(params: {
  to: string;
  name: string;
  title: string;
  userId?: string | null;
}): EmailMessage {
  const subject = "Your garage sale is with us";

  const text = `Hi ${params.name},

Thanks — your listing is in our review queue:

  ${params.title}

A person reads every listing before it appears. Until it is published, nothing
about it is public — including your address.

We will email you as soon as it goes live, and remind you then when your exact
address becomes visible.

— ${siteConfig.name}`;

  const html = layout(
    `<p style="margin:0 0 12px">Hi ${escapeHtml(params.name)},</p>
     <p style="margin:0 0 12px">Thanks — your listing is in our review queue:</p>
     <p style="margin:0 0 16px;padding:12px;background:#efeae1;border-radius:8px"><strong>${escapeHtml(params.title)}</strong></p>
     <p style="margin:0 0 12px">A person reads every listing before it appears. Until it is published, nothing about it is public — including your address.</p>
     <p style="margin:0;font-size:14px;color:#6a655c">We will email you as soon as it goes live.</p>`,
  );

  return {
    to: params.to,
    subject,
    text,
    html,
    type: "garage_sale.received",
    userId: params.userId,
  };
}

/** Sent when a listing goes live. States the reveal time plainly. */
export function garageSalePublishedEmail(params: {
  to: string;
  name: string;
  title: string;
  url: string;
  revealAt: string;
  userId?: string | null;
}): EmailMessage {
  const subject = "Your garage sale is live";
  const fullUrl = `${siteConfig.url}${params.url}`;
  const reveal = whenInMarketTime(params.revealAt);

  const text = `Hi ${params.name},

Your listing is live:

  ${params.title}
  ${fullUrl}

Until ${reveal}, the map shows only the rough area — about a kilometre across.
Your exact street address becomes visible at ${reveal}, which is what you chose
when you posted.

You can change that time, or take the listing down entirely, from your
dashboard: ${siteConfig.url}/dashboard/homeowner/garage-sales

The listing removes itself when the sale ends, and the address goes with it.

— ${siteConfig.name}`;

  const html = layout(
    `<p style="margin:0 0 12px">Hi ${escapeHtml(params.name)},</p>
     <p style="margin:0 0 12px">Your listing is live:</p>
     <p style="margin:0 0 16px;padding:12px;background:#efeae1;border-radius:8px"><strong>${escapeHtml(params.title)}</strong></p>
     <p style="margin:0 0 12px">Until <strong>${escapeHtml(reveal)}</strong> the map shows only the rough area, about a kilometre across. Your exact street address becomes visible at that time, which is what you chose when you posted.</p>
     ${button(fullUrl, "View the listing")}
     <p style="margin:0;font-size:14px;color:#6a655c">You can change the reveal time or take the listing down from your dashboard. The listing removes itself when the sale ends, and the address goes with it.</p>`,
  );

  return {
    to: params.to,
    subject,
    text,
    html,
    type: "garage_sale.published",
    userId: params.userId,
  };
}

/** Sent when a listing is refused. Always carries the reason. */
export function garageSaleRejectedEmail(params: {
  to: string;
  name: string;
  title: string;
  reason: string;
  userId?: string | null;
}): EmailMessage {
  const subject = "About your garage sale listing";

  const text = `Hi ${params.name},

We are not able to publish this listing:

  ${params.title}

Why: ${params.reason}

We have deleted the address you gave us. You are welcome to post again with that
sorted out — ${siteConfig.url}/garage-sales/post

— ${siteConfig.name}`;

  const html = layout(
    `<p style="margin:0 0 12px">Hi ${escapeHtml(params.name)},</p>
     <p style="margin:0 0 12px">We are not able to publish this listing:</p>
     <p style="margin:0 0 16px;padding:12px;background:#efeae1;border-radius:8px"><strong>${escapeHtml(params.title)}</strong></p>
     <p style="margin:0 0 12px"><strong>Why:</strong> ${escapeHtml(params.reason)}</p>
     <p style="margin:0 0 12px">We have deleted the address you gave us.</p>
     ${button(`${siteConfig.url}/garage-sales/post`, "Post another sale")}`,
  );

  return {
    to: params.to,
    subject,
    text,
    html,
    type: "garage_sale.rejected",
    userId: params.userId,
  };
}

// -----------------------------------------------------------------------------
// Agent listings
// -----------------------------------------------------------------------------

/** Sent once, 14 days before a listing's six months are up. */
export function listingExpiringEmail(params: {
  to: string;
  agentName: string;
  address: string;
  endsOn: string;
  daysLeft: number;
  userId?: string | null;
}): EmailMessage {
  const subject = `${params.address} comes down in ${params.daysLeft} ${params.daysLeft === 1 ? "day" : "days"}`;
  const link = `${siteConfig.url}/agents/panel`;

  const text = `Hi ${params.agentName},

Your listing at ${params.address} has been up for almost six months. It will be taken down and deleted on ${params.endsOn}.

Still for sale? Open your dashboard and tap "Keep it up 6 more months":
${link}

If it sold or you no longer have the listing, you don't need to do anything.

— ${siteConfig.name}`;

  const html = layout(
    `<p style="margin:0 0 12px">Hi ${escapeHtml(params.agentName)},</p>
     <p style="margin:0 0 12px">Your listing at <strong>${escapeHtml(params.address)}</strong> has been up for almost six months. It will be taken down and deleted on <strong>${escapeHtml(params.endsOn)}</strong>.</p>
     <p style="margin:0 0 12px">Still for sale? Tap <strong>Keep it up 6 more months</strong> in your dashboard.</p>
     ${button(link, "Open my dashboard")}
     <p style="margin:0">If it sold or you no longer have the listing, you don't need to do anything.</p>`,
  );

  return { to: params.to, subject, text, html, type: "agent.listing_expiring", userId: params.userId };
}
