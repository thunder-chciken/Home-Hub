import { siteConfig } from "@/lib/config/site";
import { cn } from "@/lib/utils";

/**
 * Wordmark, in the Broken Arrow page's style: heavy, tight, deep green, with
 * the last word in the brighter green and a full stop ("Home Hub.").
 *
 * The name is read from configuration rather than written here, so a rename is
 * an environment change rather than a code change.
 */
export function BrandMark({
  className,
  inverse = false,
}: {
  className?: string;
  inverse?: boolean;
}) {
  const words = siteConfig.name.trim().split(/\s+/);
  const last = words.pop() ?? "";
  const lead = words.join(" ");

  return (
    <span
      className={cn(
        "inline-flex items-baseline text-2xl leading-none font-extrabold tracking-[-0.035em] whitespace-nowrap",
        inverse ? "text-ink-inverse" : "text-ink-strong",
        className,
      )}
    >
      {lead ? <>{lead}&nbsp;</> : null}
      <span className={inverse ? "text-[#9fd3b4]" : "text-accent"}>{last}.</span>
    </span>
  );
}
