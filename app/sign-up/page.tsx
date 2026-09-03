import type { Metadata } from "next";
import Link from "next/link";

import { AuthForm } from "@/components/forms/auth-form";
import { Card, CardBody } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { PendingFeature } from "@/components/ui/pending-feature";
import { safeRedirectPath } from "@/lib/auth/redirects";
import { features } from "@/lib/env/server";

export const metadata: Metadata = {
  title: "Create an Account",
  description: "Create a Plano Home Hub account to manage requests and listings.",
  alternates: { canonical: "/sign-up" },
  robots: { index: false, follow: true },
};

export default async function SignUpPage(props: PageProps<"/sign-up">) {
  const params = await props.searchParams;
  const raw = typeof params.next === "string" ? params.next : undefined;
  const next = raw ? safeRedirectPath(raw) : undefined;

  return (
    <Container width="prose" className="py-12 lg:py-20">
      <h1 className="text-3xl">Create an account</h1>
      <p className="text-ink-muted mt-3 leading-relaxed">
        You do not need an account to browse, or to submit a service request. One lets you track
        what you have sent, manage garage-sale listings, and save providers.
      </p>

      <div className="mt-8">
        {features.database ? (
          <>
            <Card>
              <CardBody className="sm:p-8">
                <AuthForm mode="sign-up" next={next} />
              </CardBody>
            </Card>
            <p className="text-ink-muted mt-5 text-sm leading-relaxed">
              Creating an account means you accept our{" "}
              <Link href="/terms" className="text-accent underline underline-offset-2">
                terms
              </Link>{" "}
              and{" "}
              <Link href="/privacy" className="text-accent underline underline-offset-2">
                privacy policy
              </Link>
              , both of which are unreviewed drafts during development. We will not send you
              marketing email — that needs its own separate opt-in.
            </p>
            <p className="text-ink-muted mt-4 text-sm">
              Already have an account?{" "}
              <Link href="/sign-in" className="text-accent underline underline-offset-2">
                Sign in
              </Link>
              .
            </p>
          </>
        ) : (
          <PendingFeature title="Accounts are not available here" milestone="Milestone 2">
            <p>
              This environment has no database configured. Set the Supabase variables described in{" "}
              <code>.env.example</code> to enable accounts.
            </p>
          </PendingFeature>
        )}
      </div>
    </Container>
  );
}
