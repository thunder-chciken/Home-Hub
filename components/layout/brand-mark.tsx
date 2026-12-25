import { siteConfig } from "@/lib/config/site";
import { cn } from "@/lib/utils";

/**
 * Logo: a roofline with a chimney beside the name and a full stop
 * ("Home Hub."). The roof redraws itself when the logo is hovered.
 *
 * The name is read from configuration rather than written here, so a rename is
 * an environment change rather than a code change.
 */
export function BrandMark({
  className,
  inverse = false,
  accentRoof = false,
}: {
  className?: string;
  inverse?: boolean;
  accentRoof?: boolean;
}) {
  return (
    <span
      className={cn(
        "hh-brand inline-flex items-center gap-2 text-2xl leading-none font-extrabold tracking-[-0.04em] whitespace-nowrap",
        inverse ? "text-ink-inverse" : "text-ink-strong",
        className,
      )}
    >
      <svg
        viewBox="0 0 44 20"
        aria-hidden="true"
        className={cn("h-[0.8em] w-auto shrink-0", accentRoof && "text-accent")}
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="4"
      >
        <path pathLength={1} d="M2.5 17.5 21 3.5l20.5 14" />
        <path pathLength={1} d="M32 3v6.5" />
      </svg>
      {siteConfig.name}.
    </span>
  );
}
