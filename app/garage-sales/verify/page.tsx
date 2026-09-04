import { CircleAlert, CircleCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { consumeVerificationToken } from "@/lib/auth/tokens";
import { createSupabaseAdminClient } from "@/lib/db/admin";
import { sendEmail } from "@/lib/email/send";
import { garageSaleReceivedEmail } from "@/lib/email/templates";
import { features } from "@/lib/env/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Confirm your garage sale",
  robots: { index: false, follow: false },
};

// Consuming a token is a state change and must never be served from a cache.
export const dynamic = "force-dynamic";

type Outcome =
  | { kind: "verified"; title: string }
  | { kind: "already" }
  | { kind: "expired" }
  | { kind: "unknown" }
  | { kind: "unavailable" };

/**
 * Confirm an anonymous garage-sale listing from an emailed link.
 *
 * The change is narrow: `draft` → `pending_review`. It puts the listing in
 * front of a reviewer and does nothing else. Publication, and therefore any
 * exposure of the address, still needs an administrator.
 */
async function verify(token: string | undefined): Promise<Outcome> {
  if (!features.databaseAdmin) return { kind: "unavailable" };
  if (!token) return { kind: "unknown" };

  const result = await consumeVerificationToken(token, "garage_sale");

  if (!result.ok) {
    if (result.reason === "expired") return { kind: "expired" };
    if (result.reason === "already_used") return { kind: "already" };
    return { kind: "unknown" };
  }

  const admin = createSupabaseAdminClient();
  const { data: sale } = await admin
    .from("garage_sales")
    .select("id, title, status, contact_name, contact_email, owner_id")
    .eq("id", result.entityId)
    .maybeSingle();

  if (!sale) return { kind: "unknown" };
  if (sale.status !== "draft") return { kind: "already" };

  // If an account already exists for this address, attach the listing to it, so
  // the poster can change the reveal time or take it down later. Matching on the
  // email is safe here precisely because they just proved they control it.
  const { data: profile } = await admin
    .from("profiles")
    .select("id")
    .eq("email", sale.contact_email as string)
    .maybeSingle();

  const { error } = await admin
    .from("garage_sales")
    .update({
      status: "pending_review",
      owner_id: sale.owner_id ?? profile?.id ?? null,
    })
    .eq("id", sale.id)
    .eq("status", "draft");

  if (error) {
    console.error("Could not verify garage sale", { message: error.message });
    return { kind: "unknown" };
  }

  await sendEmail(
    garageSaleReceivedEmail({
      to: sale.contact_email as string,
      name: (sale.contact_name as string | null) ?? "there",
      title: sale.title as string,
      userId: profile?.id ?? null,
    }),
  );

  return { kind: "verified", title: sale.title as string };
}

export default async function VerifyGarageSalePage(props: PageProps<"/garage-sales/verify">) {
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
              <h1 className="mt-5 text-3xl">Listing confirmed</h1>
              <p className="text-ink-muted mt-4 leading-relaxed">
                Thank you — <strong className="text-ink">{outcome.title}</strong> is now with a
                reviewer. We will email you when it goes live, and remind you then when your exact
                address becomes visible.
              </p>
            </>
          ) : null}

          {outcome.kind === "already" ? (
            <>
              <h1 className="mt-5 text-3xl">Already confirmed</h1>
              <p className="text-ink-muted mt-4 leading-relaxed">
                This link has been used. Your listing is already in the queue — there is nothing
                more to do.
              </p>
            </>
          ) : null}

          {outcome.kind === "expired" ? (
            <>
              <h1 className="mt-5 text-3xl">That link has expired</h1>
              <p className="text-ink-muted mt-4 leading-relaxed">
                Confirmation links last 48 hours. The listing was never published and your address
                was never shown to anybody — please post it again and we will get straight to it.
              </p>
            </>
          ) : null}

          {outcome.kind === "unknown" ? (
            <>
              <h1 className="mt-5 text-3xl">We could not confirm that</h1>
              <p className="text-ink-muted mt-4 leading-relaxed">
                The link is incomplete or no longer valid. Email links are sometimes broken across
                two lines — check you copied the whole thing, or just post the sale again.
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
              <Link href="/garage-sales/post" className={cn(buttonVariants())}>
                Post it again
              </Link>
            ) : (
              <Link href="/dashboard/homeowner/garage-sales" className={cn(buttonVariants())}>
                My garage sales
              </Link>
            )}
            <Link href="/garage-sales" className={cn(buttonVariants({ variant: "secondary" }))}>
              Browse garage sales
            </Link>
          </div>
        </CardBody>
      </Card>
    </Container>
  );
}
