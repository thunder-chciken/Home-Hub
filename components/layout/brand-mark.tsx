import { cn } from "@/lib/utils";

/**
 * Wordmark. A simple house outline over the product name — deliberately not a
 * cowboy/Texas cliché, per the design direction.
 */
export function BrandMark({
  className,
  inverse = false,
}: {
  className?: string;
  inverse?: boolean;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <svg
        viewBox="0 0 32 32"
        aria-hidden="true"
        className={cn("size-8 shrink-0", inverse ? "text-highlight" : "text-accent")}
      >
        <path
          d="M4 15.2 16 5l12 10.2"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M7 14.5V26a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1V14.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M13 27v-7h6v7"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
      </svg>
      <span
        className={cn(
          "font-display text-lg leading-tight font-semibold tracking-tight",
          inverse ? "text-ink-inverse" : "text-ink-strong",
        )}
      >
        Plano Home Hub
      </span>
    </span>
  );
}
