import { siteConfig } from "@/lib/config/site";
import { cn } from "@/lib/utils";

/**
 * Wordmark. A fine house outline beside the product name.
 *
 * The name is read from configuration rather than written here, so a rename is
 * an environment change rather than a code change — which is exactly what the
 * move from one city to two states needed.
 *
 * Set in the display serif and tracked wide. At this tracking the wordmark
 * reads as a mark rather than as a word in a sentence, which is the whole job
 * of a logotype; the hairline stroke on the house keeps it from competing.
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
        className={cn("size-7 shrink-0", inverse ? "text-ink-inverse" : "text-accent-text")}
      >
        <path
          d="M4 15.2 16 5l12 10.2"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.35"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M7 14.5V26a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1V14.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.35"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M13 27v-7h6v7"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.35"
          strokeLinejoin="round"
        />
      </svg>
      <span
        className={cn(
          "font-display text-xl leading-none tracking-[0.16em] uppercase",
          inverse ? "text-ink-inverse" : "text-ink-strong",
        )}
      >
        {siteConfig.name}
      </span>
    </span>
  );
}
