import { BadgeCheck, Clock, CreditCard, MapPin } from "lucide-react";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Card, CardBody } from "@/components/ui/card";
import type { ProviderSummary } from "@/lib/types";

/**
 * Directory card for a provider.
 *
 * `sponsored` changes the presentation only. A sponsored card must never be
 * mistakable for an organic result (spec §9.5), so it carries a visible
 * "Sponsored" badge, a distinct border, and a note in its accessible name.
 */
export function ProviderCard({
  provider,
  sponsored = false,
}: {
  provider: ProviderSummary;
  sponsored?: boolean;
}) {
  return (
    <Card
      className={
        sponsored
          ? "border-highlight-ink/30 bg-highlight-soft/40 group relative flex h-full flex-col overflow-hidden border-2"
          : "hover:border-line-strong group relative flex h-full flex-col overflow-hidden transition-colors"
      }
    >
      {provider.photo ? (
        <div className="bg-surface-sunken relative aspect-video overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element -- small static card photo */}
          <img
            src={provider.photo}
            alt=""
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
          />
        </div>
      ) : null}
      <CardBody className="flex flex-1 flex-col">
        <div className="flex flex-wrap items-center gap-2">
          {sponsored ? <Badge tone="sponsored">Sponsored</Badge> : null}
          {provider.isDemo ? <Badge tone="warning">Demo listing</Badge> : null}
        </div>

        <h3 className={sponsored || provider.isDemo ? "mt-3 text-lg" : "text-lg"}>
          <Link href={`/providers/${provider.slug}`} className="after:absolute after:inset-0">
            {provider.publicName}
          </Link>
          {sponsored ? <span className="sr-only"> (sponsored placement)</span> : null}
        </h3>

        <p className="text-ink-muted mt-2 flex-1 leading-relaxed">{provider.tagline}</p>

        <dl className="text-ink-muted mt-4 space-y-1.5 text-sm">
          <div className="flex items-center gap-2">
            <dt className="sr-only">Areas served</dt>
            <MapPin aria-hidden="true" className="size-4 shrink-0" />
            <dd>
              {provider.markets.length === 0
                ? "Service area not stated"
                : provider.markets.length <= 2
                  ? `Serves ${provider.markets.map((market) => market.name).join(" and ")}`
                  : `Serves ${provider.markets[0]!.name} and ${provider.markets.length - 1} other areas`}
            </dd>
          </div>
          <div className="flex items-center gap-2">
            <dt className="sr-only">Years in business</dt>
            <Clock aria-hidden="true" className="size-4 shrink-0" />
            <dd>
              {provider.yearsInBusiness} year{provider.yearsInBusiness === 1 ? "" : "s"} in business
              {provider.emergencyAvailable ? " · after-hours available" : ""}
            </dd>
          </div>
          {provider.financingAvailable ? (
            <div className="flex items-center gap-2">
              <dt className="sr-only">Financing</dt>
              <CreditCard aria-hidden="true" className="size-4 shrink-0" />
              <dd>Financing available</dd>
            </div>
          ) : null}
        </dl>

        {provider.credentials.length > 0 ? (
          <ul className="mt-4 space-y-1.5">
            {provider.credentials.map((credential) => (
              <li
                key={credential.label}
                className="text-ink flex items-start gap-2 text-sm leading-snug"
              >
                <BadgeCheck aria-hidden="true" className="text-green mt-0.5 size-4 shrink-0" />
                {/* Exact wording only — see the note in `CredentialSummary`. */}
                <span>{credential.label}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-ink-muted mt-4 text-sm">No credential documents on file yet.</p>
        )}
      </CardBody>
    </Card>
  );
}
