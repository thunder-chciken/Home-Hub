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
    "inline-flex items-center justify-center gap-2 rounded-full",
    // Pills with bold sentence-case labels.
    "font-bold tracking-[-0.01em] whitespace-nowrap transition-[color,background-color,transform] duration-200 active:scale-[0.97]",
    "disabled:pointer-events-none disabled:opacity-55",
    "aria-disabled:pointer-events-none aria-disabled:opacity-55",
    "[&_svg]:pointer-events-none [&_svg]:size-[1.125em] [&_svg]:shrink-0",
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
        sm: "min-h-9 px-4 text-[0.8125rem]",
        md: "min-h-11 px-5 text-sm",
        lg: "min-h-12 px-7 text-[0.9375rem]",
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
