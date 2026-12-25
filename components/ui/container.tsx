import type { ElementType, ComponentPropsWithoutRef } from "react";

import { cn } from "@/lib/utils";

type ContainerProps<T extends ElementType> = {
  as?: T;
  width?: "prose" | "default" | "wide" | "full";
} & Omit<ComponentPropsWithoutRef<T>, "as" | "width">;

const widths = {
  prose: "max-w-2xl",
  default: "max-w-6xl",
  wide: "max-w-7xl",
  /** The redesign's near edge-to-edge frame (header, footer, home). */
  full: "max-w-[1480px]",
} as const;

/** Horizontal page gutter. Generous spacing is a stated design goal. */
export function Container<T extends ElementType = "div">({
  as,
  width = "default",
  className,
  ...props
}: ContainerProps<T>) {
  const Component = (as ?? "div") as ElementType;
  return (
    <Component
      className={cn("mx-auto w-full px-4 sm:px-6 lg:px-8", widths[width], className)}
      {...props}
    />
  );
}
