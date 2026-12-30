import { Inbox, Lock, MapPin, TriangleAlert } from "lucide-react";

import { ActionForm } from "@/components/dashboards/action-form";
import { DashboardPage } from "@/components/dashboards/dashboard-page";
import { GarageSaleStatusBadge } from "@/components/dashboards/status-badge";
import { Card, CardBody } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { requireRole } from "@/lib/auth/session";
import {
  approveGarageSale,
  rejectGarageSale,
  unpublishGarageSale,
} from "@/lib/garage-sales/admin-actions";
import { salePhotoUrls } from "@/lib/garage-sales/photos";
import { listGarageSaleQueue, type QueuedGarageSale } from "@/lib/garage-sales/queries";
import { formatInMarketTimezone } from "@/lib/utils";

export default async function AdminGarageSalesPage() {
  await requireRole(["admin"], "/dashboard/admin/garage-sales");

  const queue = await listGarageSaleQueue(["pending_review", "published"]);
  const waiting = queue.filter((sale) => sale.status === "pending_review");
  const live = queue.filter((sale) => sale.status === "published");
  // Pending photos too: they go live with the listing, so check them here.
  const photos = await salePhotoUrls(
    waiting.map((sale) => sale.id),
    { approvedOnly: false },
  );

  return (
    <DashboardPage
      title="Garage-sale moderation"
      description="Read every listing before it appears. Publishing is what eventually puts a home address in public, so it is worth the minute."
    >
      <section aria-labelledby="waiting-heading">
        <h2 id="waiting-heading" className="text-lg">
          Waiting for review ({waiting.length})
        </h2>

        {waiting.length === 0 ? (
          <div className="mt-4">
            <EmptyState icon={Inbox} title="Nothing waiting">
              Confirmed listings appear here as they arrive. Unconfirmed ones never do — an
              anonymous listing stays a draft until the poster clicks their emailed link.
            </EmptyState>
          </div>
        ) : (
          <ul className="mt-4 space-y-6">
            {waiting.map((sale) => (
              <li key={sale.id}>
                <QueueCard sale={sale} photos={photos.get(sale.id) ?? []} />
              </li>
            ))}
          </ul>
        )}
      </section>

      {live.length > 0 ? (
        <section aria-labelledby="live-heading" className="border-line mt-12 border-t pt-8">
          <h2 id="live-heading" className="text-lg">
            Live now ({live.length})
          </h2>
          <p className="text-ink-muted mt-1 text-sm leading-relaxed">
            These retire themselves when the sale ends, and the address is erased with them. Take
            one down early if it is reported or turns out not to be a garage sale.
          </p>
          <ul className="mt-4 space-y-4">
            {live.map((sale) => (
              <li key={sale.id}>
                <Card>
                  <CardBody className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <h3 className="text-base">{sale.title}</h3>
                      <p className="text-ink-muted mt-1 text-sm">
                        {sale.marketName} · {sale.zipCode} ·{" "}
                        <time dateTime={sale.startAt}>
                          {formatInMarketTimezone(sale.startAt, {
                            dateStyle: "medium",
                            timeStyle: "short",
                          })}
                        </time>{" "}
                        · address visible from{" "}
                        <time dateTime={sale.addressRevealAt}>
                          {formatInMarketTimezone(sale.addressRevealAt, {
                            dateStyle: "medium",
                            timeStyle: "short",
                          })}
                        </time>
                        {sale.hasCoordinates ? "" : " · no map pin"}
                      </p>
                    </div>
                    <ActionForm
                      action={unpublishGarageSale}
                      label="Take down"
                      pendingLabel="Taking down…"
                      variant="secondary"
                      className="basis-72"
                    >
                      <input type="hidden" name="saleId" value={sale.id} />
                      <label htmlFor={`down-${sale.id}`} className="sr-only">
                        Reason for taking this listing down
                      </label>
                      <input
                        id={`down-${sale.id}`}
                        name="reason"
                        type="text"
                        maxLength={1000}
                        placeholder="Reason (internal)"
                        className="border-line-strong bg-surface text-ink rounded-control mb-2 min-h-11 w-full border px-3 py-2 text-sm"
                      />
                    </ActionForm>
                  </CardBody>
                </Card>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </DashboardPage>
  );
}

function QueueCard({ sale, photos }: { sale: QueuedGarageSale; photos: string[] }) {
  return (
    <Card>
      <CardBody>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-lg">{sale.title}</h3>
            <p className="text-ink-muted mt-1 text-sm">
              {sale.marketName}, {sale.stateCode} · {sale.zipCode}
              {sale.neighborhood ? ` · ${sale.neighborhood}` : ""} ·{" "}
              <time dateTime={sale.startAt}>
                {formatInMarketTimezone(sale.startAt, { dateStyle: "medium", timeStyle: "short" })}
              </time>{" "}
              to{" "}
              <time dateTime={sale.endAt}>
                {formatInMarketTimezone(sale.endAt, { timeStyle: "short" })}
              </time>
              {sale.rainDate ? ` · rain date ${sale.rainDate}` : ""}
            </p>
          </div>
          <GarageSaleStatusBadge status={sale.status} />
        </div>

        <p className="text-ink-muted mt-3 leading-relaxed">{sale.description}</p>

        {photos.length ? (
          <div className="mt-3">
            <p className="text-ink-strong text-sm font-medium">
              {photos.length} {photos.length === 1 ? "photo" : "photos"}: check for house numbers,
              street signs, faces or anything that isn&rsquo;t for sale.
            </p>
            <ul className="mt-2 grid grid-cols-4 gap-2 sm:grid-cols-6">
              {photos.map((url, i) => (
                <li key={url}>
                  <a href={url} target="_blank" rel="noopener noreferrer">
                    {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL */}
                    <img
                      src={url}
                      alt={`Photo ${i + 1}`}
                      className="rounded-control border-line aspect-square w-full border object-cover"
                    />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {sale.itemCategories.length > 0 ? (
          <p className="text-ink-muted mt-2 text-sm">{sale.itemCategories.join(" · ")}</p>
        ) : null}

        <div className="border-line bg-surface-sunken rounded-card mt-4 border p-4">
          <h4 className="text-ink-strong flex items-center gap-1.5 text-sm font-semibold">
            <Lock aria-hidden="true" className="size-4" />
            Private — not published before the reveal time
          </h4>
          <dl className="mt-2 space-y-1.5 text-sm">
            <div className="flex items-start gap-2">
              <dt className="sr-only">Address</dt>
              <MapPin aria-hidden="true" className="text-ink-muted mt-0.5 size-4 shrink-0" />
              <dd className="text-ink">
                {sale.addressLine1}
                {sale.addressLine2 ? `, ${sale.addressLine2}` : ""}, {sale.marketName},{" "}
                {sale.stateCode} {sale.zipCode}
              </dd>
            </div>
            <div>
              <dt className="sr-only">Poster</dt>
              <dd className="text-ink">
                {sale.contactName ?? "Unknown"}
                {sale.contactEmail ? ` — ${sale.contactEmail}` : ""}
              </dd>
            </div>
          </dl>
          <p className="text-ink-muted border-line mt-3 border-t pt-3 text-sm leading-relaxed">
            The exact address becomes public at{" "}
            <strong className="text-ink">
              <time dateTime={sale.addressRevealAt}>
                {formatInMarketTimezone(sale.addressRevealAt, {
                  dateStyle: "medium",
                  timeStyle: "short",
                })}
              </time>
            </strong>
            , which is what the poster chose. Until then the map shows a point rounded to about a
            kilometre.
          </p>
        </div>

        {sale.publicContact || sale.accessNotes || sale.paymentMethods.length > 0 ? (
          <dl className="mt-4 space-y-1.5 text-sm">
            {sale.paymentMethods.length > 0 ? (
              <div className="flex gap-2">
                <dt className="text-ink-strong font-medium">Payment</dt>
                <dd className="text-ink-muted">{sale.paymentMethods.join(", ")}</dd>
              </div>
            ) : null}
            {sale.accessNotes ? (
              <div className="flex gap-2">
                <dt className="text-ink-strong font-medium">Access</dt>
                <dd className="text-ink-muted">{sale.accessNotes}</dd>
              </div>
            ) : null}
            {sale.publicContact ? (
              <div className="flex gap-2">
                <dt className="text-ink-strong font-medium">Public contact</dt>
                <dd className="text-ink-muted">{sale.publicContact}</dd>
              </div>
            ) : null}
          </dl>
        ) : null}

        {/* A reviewer's actual job, spelled out. */}
        <p className="text-ink-muted mt-4 flex items-start gap-1.5 text-sm leading-relaxed">
          <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          Check it reads like a household sale rather than a business or a scrape, that the address
          and the ZIP agree, and that nothing in the public text gives away the address early.
        </p>

        <div className="border-line mt-5 flex flex-wrap items-start gap-3 border-t pt-5">
          <ActionForm action={approveGarageSale} label="Publish" pendingLabel="Publishing…">
            <input type="hidden" name="saleId" value={sale.id} />
          </ActionForm>

          <ActionForm
            action={rejectGarageSale}
            label="Reject"
            pendingLabel="Rejecting…"
            variant="secondary"
            className="flex-1 basis-72"
          >
            <input type="hidden" name="saleId" value={sale.id} />
            <label htmlFor={`reason-${sale.id}`} className="sr-only">
              Reason for rejecting, sent to the poster
            </label>
            <input
              id={`reason-${sale.id}`}
              name="reason"
              type="text"
              maxLength={1000}
              placeholder="Reason — this is emailed to the poster"
              className="border-line-strong bg-surface text-ink rounded-control mb-2 min-h-11 w-full border px-3 py-2 text-sm"
            />
          </ActionForm>
        </div>
      </CardBody>
    </Card>
  );
}
