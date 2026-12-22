import type { Metadata } from "next";
import { connection } from "next/server";

import { ProDemo } from "@/components/pros/pro-demo";
import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";
import { demoBusinesses } from "@/lib/pros/demo-data";

export const metadata: Metadata = {
  title: "Sample Business Dashboards",
  robots: { index: false, follow: false },
};

/** The last `count` days, oldest first, as America/Chicago YYYY-MM-DD. */
function chicagoDays(count: number): string[] {
  const fmt = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago" });
  const now = Date.now();
  return Array.from({ length: count }, (_, i) =>
    fmt.format(new Date(now - (count - 1 - i) * 86_400_000)),
  );
}

export default async function ProDemoPage() {
  // Rendered per request so "today" is always today.
  await connection();
  const items = demoBusinesses(chicagoDays(181));

  return (
    <>
      <PageHeader
        title="Sample business dashboards"
        eyebrow="For home service pros"
        trail={[
          { href: "/advertise", label: "For Pros" },
          { href: "/pros/demo", label: "Samples" },
        ]}
      />
      <Container width="wide" className="py-8 lg:py-12">
        <ProDemo items={items} />
      </Container>
    </>
  );
}
