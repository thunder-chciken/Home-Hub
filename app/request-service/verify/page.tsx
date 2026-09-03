import { CircleAlert, CircleCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { consumeVerificationToken } from "@/lib/auth/tokens";
import { createSupabaseAdminClient } from "@/lib/db/admin";
import { sendEmail } from "@/lib/email/send";
import { requestReceivedEmail } from "@/lib/email/templates";
import { features } from "@/lib/env/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Confirm your request",
  robots: { index: false, follow: false },
};

// Consuming a token is a state change and must never be served from a cache.
export const dynamic = "force-dynamic";

type Outcome =
  | { kind: "verified"; title: string }
  | { kind: "already"; title: string }
  | { kind: "expired" }
  | { kind: "unknown" }
  | { kind: "unavailable" };

/**
 * Verify a service request from an emailed link.
 *
 * A GET that changes state is not ideal, but a one-click link in an email is
 * the flow people expect and can actually complete, and the token is
 * single-use, time-limited and unguessable. The change it makes is narrow:
 * `pending_verification` → `pending_review`. Nothing is shared with anybody
 * here; that still requires an administrator.
 */
async function verify(token: string | undefined): Promise<Outcome> {
  if (!features.databaseAdmin) return { kind: "unavailable" };
  if (!token) return { kind: "unknown" };

  const result = await consumeVerificationToken(token, "service_request");

  if (!result.ok) {
    if (result.reason === "expired") return { kind: "expired" };
    if (result.reason === "already_used") {
      return { kind: "already", title: "" };
    }
    return { kind: "unknown" };
  }

  const admin = createSupabaseAdminClient();

  const { data: request } = await admin
    .from("service_requests")
    .select("id, title, status, contact_name, contact_email, homeowner_id")
    .eq("id", result.entityId)
    .maybeSingle();

  if (!request) return { kind: "unknown" };

  if (request.status !== "pending_verification") {
    return { kind: "already", title: request.title };
  }

  // If an account already exists for this address, link the request to it so
  // the person can see it in their dashboard. Matching on a verified email is
  // safe here precisely because they just proved they control the address.
  const { data: profile } = await admin
    .from("profiles")
    .select("id")
    .eq("email", request.contact_email)
    .maybeSingle();

  const { error } = await admin
    .from("service_requests")
    .update({
      status: "pending_review",
      verified_at: new Date().toISOString(),
      homeowner_id: request.homeowner_id ?? profile?.id ?? null,
    })
    .eq("id", request.id)
    .eq("status", "pending_verification");

  if (error) {
    console.error("Could not verify request", { message: error.message });
    return { kind: "unknown" };
  }

  await sendEmail(
    requestReceivedEmail({
      to: request.contact_email,
      name: request.contact_name,
      title: request.title,
      userId: profile?.id ?? null,
    }),
  );

  return { kind: "verified", title: request.title };
}

export default async function VerifyRequestPage(props: PageProps<"/request-service/verify">) {
  const params = await props.searchParams;
  const token = typeof params.token === "string" ? params.token : undefined;
  const outcome = await verify(token);

  const isGood = outcome.kind === "verified" || outcome.kind === "already";

  return (
    <Container width="prose" className="py-16 lg:py-24">
      <Card>
        <CardBody className="px-6 py-10 text-center sm:px-10">
          <div
            className={cn(
              "mx-auto flex size-14 items-center justify-center rounded-full",
              isGood ? "bg-green-tint text-green" : "bg-danger-tint text-danger",
            )}
          >
            {isGood ? (
              <CircleCheck aria-hidden="true" className="size-6" />
            ) : (
              <CircleAlert aria-hidden="true" className="size-6" />
            )}
          </div>

          {outcome.kind === "verified" ? (
            <>
              <h1 className="mt-5 text-3xl">Request confirmed</h1>
              <p className="text-ink-muted mt-4 leading-relaxed">
                Thank you — <strong className="text-ink">{outcome.title}</strong> is now in our
                review queue. A person reads every request before it goes anywhere, and we will
                share it with at most three relevant Plano providers.
              </p>
            </>
          ) : null}

          {outcome.kind === "already" ? (
            <>
              <h1 className="mt-5 text-3xl">Already confirmed</h1>
              <p className="text-ink-muted mt-4 leading-relaxed">
                This link has been used. Your request is already confirmed and moving through our
                queue — there is nothing more to do.
              </p>
            </>
          ) : null}

          {outcome.kind === "expired" ? (
            <>
              <h1 className="mt-5 text-3xl">That link has expired</h1>
              <p className="text-ink-muted mt-4 leading-relaxed">
                Confirmation links last 48 hours. Your request was never shared with anybody, so
                nothing has been lost — please send it again and we will get straight to it.
              </p>
            </>
          ) : null}

          {outcome.kind === "unknown" ? (
            <>
              <h1 className="mt-5 text-3xl">We could not confirm that</h1>
              <p className="text-ink-muted mt-4 leading-relaxed">
                The link is incomplete or no longer valid. Email links are sometimes broken across
                two lines — check you copied the whole thing, or just send the request again.
              </p>
            </>
          ) : null}

          {outcome.kind === "unavailable" ? (
            <>
              <h1 className="mt-5 text-3xl">Not available here</h1>
              <p className="text-ink-muted mt-4 leading-relaxed">
                This environment has no database configured, so there is nothing to confirm.
              </p>
            </>
          ) : null}

          <div className="mt-8 flex flex-wrap justify-center gap-3">
            {outcome.kind === "expired" || outcome.kind === "unknown" ? (
              <Link href="/request-service" className={cn(buttonVariants())}>
                Send it again
              </Link>
            ) : (
              <Link href="/dashboard/homeowner/requests" className={cn(buttonVariants())}>
                Track my requests
              </Link>
            )}
            <Link href="/" className={cn(buttonVariants({ variant: "secondary" }))}>
              Back to the homepage
            </Link>
          </div>
        </CardBody>
      </Card>
    </Container>
  );
}
