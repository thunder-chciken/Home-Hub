import { cva, type VariantProps } from "class-variance-authority";
import type { ButtonHTMLAttributes } from "react";

import { cn } from "@/lib/utils";

/**
 * Shared button styling. Exported separately so `next/link` anchors can adopt
 * the same visual treatment without nesting an <a> inside a <button>.
 *
 * Every variant meets WCAG AA contrast against its own background, and every
 * interactive target is at least 44px tall at the default size.
 */
export const buttonVariants = cva(
  cn(
    "inline-flex items-center justify-center gap-2 rounded-control",
    // Small, tracked-out and uppercase — the label reads as a piece of the
    // typography rather than as a chunk of UI sitting on top of it.
    "font-medium tracking-[0.12em] uppercase whitespace-nowrap transition-colors",
    "disabled:pointer-events-none disabled:opacity-55",
    "aria-disabled:pointer-events-none aria-disabled:opacity-55",
    "[&_svg]:pointer-events-none [&_svg]:size-[1.125em] [&_svg]:shrink-0",
    // Uppercase kills the descenders that normally separate glyphs, so the
    // icon needs its own breathing room.
    "[&_svg]:-mr-0.5",
  ),
  {
    variants: {
      variant: {
        primary: "bg-accent text-accent-ink hover:bg-accent-hover",
        secondary: "bg-surface text-ink-strong border border-line-strong hover:bg-surface-sunken",
        ghost: "text-accent-text hover:bg-accent-soft",
        highlight: "bg-highlight text-ink-strong hover:brightness-95",
        danger: "bg-danger text-white hover:brightness-110",
      },
      size: {
        sm: "min-h-9 px-3.5 text-[0.6875rem]",
        md: "min-h-11 px-5 text-xs",
        lg: "min-h-12 px-7 text-xs sm:text-[0.8125rem]",
      },
      block: {
        true: "w-full",
        false: "",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
      block: false,
    },
  },
);

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof buttonVariants>;

export function Button({ className, variant, size, block, type, ...props }: ButtonProps) {
  return (
    <button
      type={type ?? "button"}
      className={cn(buttonVariants({ variant, size, block }), className)}
      {...props}
    />
  );
}
