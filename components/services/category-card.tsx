import { ArrowRight } from "lucide-react";
import Link from "next/link";

import { CategoryIcon } from "@/components/services/category-icon";
import { Card, CardBody } from "@/components/ui/card";
import type { ServiceCategory } from "@/lib/types";

export function CategoryCard({ category }: { category: ServiceCategory }) {
  return (
    <Card className="hover:border-line-strong relative h-full transition-colors">
      <CardBody className="flex h-full flex-col">
        <div className="bg-accent-soft text-accent-hover flex size-11 items-center justify-center rounded-full">
          <CategoryIcon iconKey={category.iconKey} />
        </div>
        <h3 className="mt-4 text-lg">
          {/* The whole card is the link target; the anchor spans it so the
              accessible name stays the category name alone. */}
          <Link href={`/services/${category.slug}`} className="after:absolute after:inset-0">
            {category.name}
          </Link>
        </h3>
        <p className="text-ink-muted mt-2 flex-1 leading-relaxed">{category.shortDescription}</p>
        <p className="text-accent mt-4 inline-flex items-center gap-1.5 text-sm font-medium">
          Plano providers
          <ArrowRight aria-hidden="true" className="size-4" />
        </p>
      </CardBody>
    </Card>
  );
}
