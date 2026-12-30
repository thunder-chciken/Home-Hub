import type { Metadata } from "next";
import Link from "next/link";

import { GarageSaleForm } from "@/components/forms/garage-sale-form";
import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";
import { PendingFeature } from "@/components/ui/pending-feature";
import { getCurrentUser } from "@/lib/auth/session";
import { garageSaleItemCategories } from "@/lib/config/garage-sale-categories";
import { listMarketsByState } from "@/lib/data/markets";
import { features } from "@/lib/env/server";

export const metadata: Metadata = {
  title: "Post a Garage Sale",
  description:
    "Post a garage sale for your neighbours, and choose when your exact address becomes visible.",
  alternates: { canonical: "/garage-sales/post" },
};

export default async function PostGarageSalePage() {
  const [marketGroups, user] = await Promise.all([listMarketsByState(), getCurrentUser()]);

  return (
    <>
      <PageHeader
        title="Post a garage sale"
        width="default"
        trail={[
          { href: "/garage-sales", label: "Garage sales" },
          { href: "/garage-sales/post", label: "Post a garage sale" },
        ]}
        description="Free, and you choose when your exact address becomes visible. Your sale can run up to 2 weeks. It comes off the site when it ends and is deleted a week later."
      />

      <Container width="default" className="py-10 lg:py-14">
        {features.databaseAdmin ? (
          <>
            <GarageSaleForm
              marketGroups={marketGroups}
              itemCategories={garageSaleItemCategories}
              signedInEmail={user?.email ?? null}
            />
            {!user ? (
              <p className="text-ink-muted border-line mt-8 border-t pt-6 text-sm leading-relaxed">
                You do not need an account — we will email you a link to confirm the listing.{" "}
                <Link href="/sign-up" className="text-accent underline underline-offset-2">
                  Creating one
                </Link>{" "}
                lets you change the reveal time or take the listing down afterwards.
              </p>
            ) : null}
          </>
        ) : (
          <PendingFeature title="Posting is not available here" milestone="Milestone 5">
            <p>
              This environment has no database configured, so there is nowhere to store a listing.
              Set the Supabase variables described in <code>.env.example</code>.
            </p>
          </PendingFeature>
        )}
      </Container>
    </>
  );
}
