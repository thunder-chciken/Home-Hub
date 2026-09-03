import { cva, type VariantProps } from "class-variance-authority";
import type { HTMLAttributes } from "react";

import { cn } from "@/lib/utils";

/**
 * Status badge.
 *
 * Status is never communicated by colour alone — the badge always carries a
 * text label, and callers should pass wording that states exactly what is
 * true (spec sections 9.2 and 29).
 */
export const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium",
  {
    variants: {
      tone: {
        neutral: "border-line-strong bg-surface-sunken text-ink-muted",
        info: "border-accent/25 bg-accent-soft text-accent-hover",
        success: "border-green/25 bg-green-tint text-green",
        warning: "border-warning/25 bg-warning-tint text-warning",
        danger: "border-danger/25 bg-danger-tint text-danger",
        /** Paid placement. Must be visually distinct from organic content. */
        sponsored:
          "border-highlight-ink/30 bg-highlight-soft text-highlight-ink uppercase tracking-wide",
      },
    },
    defaultVariants: {
      tone: "neutral",
    },
  },
);

export type BadgeProps = HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>;

export function Badge({ className, tone, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}
