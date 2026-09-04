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
  cn(
    "inline-flex items-center gap-1.5 rounded-[2px] border px-2 py-0.5",
    "text-[0.6875rem] font-medium tracking-[0.08em] uppercase",
  ),
  {
    variants: {
      tone: {
        neutral: "border-line-strong bg-surface-sunken text-ink-muted",
        info: "border-accent/30 bg-accent-soft text-accent-text",
        success: "border-green/25 bg-green-tint text-green",
        warning: "border-warning/25 bg-warning-tint text-warning",
        danger: "border-danger/25 bg-danger-tint text-danger",
        /** Paid placement. Must be visually distinct from organic content. */
        sponsored: "border-highlight-ink/30 bg-highlight-soft text-highlight-ink",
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
