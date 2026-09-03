import type { HTMLAttributes } from "react";

import { cn } from "@/lib/utils";

/** Surface container with restrained elevation and a subtle radius. */
export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("bg-surface border-line rounded-card shadow-card border", className)}
      {...props}
    />
  );
}

export function CardBody({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("p-5 sm:p-6", className)} {...props} />;
}
