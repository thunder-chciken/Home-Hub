import { CircleCheck, Mail } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { features } from "@/lib/env/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Listing sent",
  robots: { index: false, follow: false },
};

export default async function GarageSalePostedPage(props: PageProps<"/garage-sales/posted">) {
  const params = await props.searchParams;
  const needsVerification = params.state !== "received";

  return (
    <Container width="prose" className="py-16 lg:py-24">
      <Card>
        <CardBody className="px-6 py-10 text-center sm:px-10">
          <div className="bg-green-tint text-green mx-auto flex size-14 items-center justify-center rounded-full">
            {needsVerification ? (
              <Mail aria-hidden="true" className="size-6" />
            ) : (
              <CircleCheck aria-hidden="true" className="size-6" />
            )}
          </div>

          <h1 className="mt-5 text-3xl">
            {needsVerification ? "Check your email" : "Your listing is with us"}
          </h1>

          {needsVerification ? (
            <>
              <p className="text-ink-muted mt-4 leading-relaxed">
                We have sent you a link to confirm your email address. Until you click it,{" "}
                <strong className="text-ink">nothing happens</strong> — your listing is not
                reviewed, it does not appear anywhere, and your address is not shown to anybody.
              </p>
              <p className="text-ink-muted mt-3 text-sm leading-relaxed">
                The link expires in 48 hours. If it does not arrive within a few minutes, check your
                spam folder.
              </p>
              {!features.email ? (
                <p className="border-highlight/40 bg-highlight-soft text-highlight-ink rounded-control mt-6 border p-3 text-left text-sm leading-relaxed">
                  <strong className="font-semibold">Development note:</strong> no email provider is
                  configured, so the message was written to the server console instead of being
                  sent. The confirmation link is in your terminal.
                </p>
              ) : null}
            </>
          ) : (
            <p className="text-ink-muted mt-4 leading-relaxed">
              Your email address is already confirmed, so the listing has gone straight into our
              review queue. A person reads every one before it appears, and we will email you when
              it goes live.
            </p>
          )}

          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/dashboard/homeowner/garage-sales" className={cn(buttonVariants())}>
              My garage sales
            </Link>
            <Link href="/garage-sales" className={cn(buttonVariants({ variant: "secondary" }))}>
              Browse garage sales
            </Link>
          </div>
        </CardBody>
      </Card>
    </Container>
  );
}
