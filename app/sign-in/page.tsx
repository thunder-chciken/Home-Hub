import type { Metadata } from "next";
import Link from "next/link";

import { AuthForm } from "@/components/forms/auth-form";
import { Card, CardBody } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { PendingFeature } from "@/components/ui/pending-feature";
import { safeRedirectPath } from "@/lib/auth/redirects";
import { features } from "@/lib/env/server";

export const metadata: Metadata = {
  title: "Sign In",
  description:
    "Sign in to manage your requests, your business profile or your garage-sale listings.",
  alternates: { canonical: "/sign-in" },
  robots: { index: false, follow: true },
};

export default async function SignInPage(props: PageProps<"/sign-in">) {
  const params = await props.searchParams;
  const raw = typeof params.next === "string" ? params.next : undefined;
  // Validated here as well as in the action: this value reaches a hidden field,
  // and an unvalidated `next` is an open redirect waiting to happen.
  const next = raw ? safeRedirectPath(raw) : undefined;

  return (
    <Container width="prose" className="py-12 lg:py-20">
      <h1 className="text-3xl">Sign in</h1>
      <p className="text-ink-muted mt-3 leading-relaxed">
        Manage your service requests, your garage-sale listings, or your business profile.
      </p>

      <div className="mt-8">
        {features.database ? (
          <>
            <Card>
              <CardBody className="sm:p-8">
                <AuthForm mode="sign-in" next={next} />
              </CardBody>
            </Card>
            <p className="text-ink-muted mt-5 text-sm">
              No account yet?{" "}
              <Link
                href={next ? `/sign-up?next=${encodeURIComponent(next)}` : "/sign-up"}
                className="text-accent underline underline-offset-2"
              >
                Create one
              </Link>
              . It is free, and you do not need one to browse.
            </p>
          </>
        ) : (
          <PendingFeature title="Accounts are not available here" milestone="Milestone 2">
            <p>
              This environment has no database configured, so there is nothing to sign in to. Set
              the Supabase variables described in <code>.env.example</code> to enable accounts.
            </p>
          </PendingFeature>
        )}
      </div>
    </Container>
  );
}
