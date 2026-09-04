import { ArrowRight } from "lucide-react";
import Link from "next/link";

import { CategoryIcon } from "@/components/services/category-icon";
import { Card, CardBody } from "@/components/ui/card";
import type { ServiceCategory } from "@/lib/types";

export function CategoryCard({ category }: { category: ServiceCategory }) {
  return (
    <Card className="hover:border-line-strong relative h-full transition-colors">
      <CardBody className="flex h-full flex-col p-7 sm:p-8">
        {/* A bare hairline icon rather than a filled badge — the palette here
            is flat planes and thin strokes, and a coloured disc fights it. */}
        <CategoryIcon iconKey={category.iconKey} className="text-accent-text size-7 stroke-[1.2]" />
        <h3 className="mt-5 text-xl">
          {/* The whole card is the link target; the anchor spans it so the
              accessible name stays the category name alone. */}
          <Link href={`/services/${category.slug}`} className="after:absolute after:inset-0">
            {category.name}
          </Link>
        </h3>
        <p className="text-ink-muted mt-2.5 flex-1 text-sm leading-relaxed">
          {category.shortDescription}
        </p>
        <p className="text-accent-text mt-6 inline-flex items-center gap-1.5 text-[0.6875rem] font-medium tracking-[0.12em] uppercase">
          Find providers
          <ArrowRight aria-hidden="true" className="size-3.5" />
        </p>
      </CardBody>
    </Card>
  );
}
