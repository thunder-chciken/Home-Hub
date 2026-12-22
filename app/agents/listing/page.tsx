import type { Metadata } from "next";

import { ListingView } from "@/components/agents/listing-view";
import { Container } from "@/components/ui/container";

export const metadata: Metadata = {
  title: "Home for sale",
  // Listings come and go within weeks; the town pages are what should rank.
  robots: { index: false, follow: true },
};

export default async function ListingPage({ searchParams }: PageProps<"/agents/listing">) {
  const { id } = await searchParams;
  return (
    <Container width="wide" className="py-8 lg:py-12">
      <ListingView id={typeof id === "string" ? id : ""} />
    </Container>
  );
}
